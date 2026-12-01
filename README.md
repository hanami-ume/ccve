# CCVE

用 [oh-my-pi](https://github.com/can1357/oh-my-pi)（`omp`）在单台 VPS 上并行挖掘多个 CVE 的工作流。一个目标一个会话，会话跑在 goal 模式下自己推进，产出对齐 CNA 审核格式的 PoC 仓库。

**主赛道是 Agent** —— agent 框架、MCP server、编码 agent harness、agent 网关里的漏洞。原生（native）二进制 pwn 保留为次选赛道。

## 结构

```
extensions/ccve/
  brief.md         /ccve 命令与任务说明，硬性要求
  idea.md          目标选型库：判据、候选清单、各家安全通道
  pr.md            上游修复 PR 的记录规范与提交策略
  pack.md          PoC 仓库的产出规范
tools/container.ts 调试容器工具，管起停与命令执行，带 TTL 回收
skills/            审计技能
  py-ts-review/    Python / TypeScript 代码审计（Agent 赛道主力）
  audit-context-building/  c-review/  ctf-pwn/  fp-check/  variant-analysis/
images/debug/      原生赛道调试镜像，每个发行版一份 Dockerfile
images/agent/      Agent 赛道调试镜像，py 与 node 各一份
templates/poc/     原生赛道的产出仓库骨架
templates/poc-agent/ Agent 赛道的产出仓库骨架，多一套 harness/
bin/install        软链技能、工具、扩展，构建镜像
bin/web            起停 ompweb 的会话宿主与 web 服务
bin/ttl-reap       回收过期调试容器
board.md           已挖掘目标，开工前读
work/<target>/     每个目标的工作目录
```

`work/<target>/` 下分 `state.md`（当前假设与下一步）、`journal.md`（时间线）、`src/`（源码与二进制）、`env/`（复现容器定义）、`notes/`（撞车检查与发现）、`exp/`（利用脚本）、`logs/`、`pr.md`（上游修复记录）。

产出写到 `pocs/<target>/`。Agent 赛道的 PoC 仓库**名字里必须含 CVE ID**——pocindex 按这个规则索引。

## 目标选型

`extensions/ccve/idea.md` 是选型库。核心判据：**优先挑历史 CVE 数量多的产品**——被反复开 CVE 说明它有公开可测的攻击面、有成熟的安全流程、维护者认这个漏洞类别，挖到了就有地方报。库里带每个候选的安全上报通道（GitHub private advisory / HackerOne / Bugcrowd / 邮箱）和已确认的排除项（例如正在 sunset、不再接受报告的项目）。

## 部署

Ubuntu 24.04，4 核 8G 起。

```sh
sudo apt install -y docker.io docker-compose-v2 git curl
curl -fsSL https://omp.sh/install | sh -s -- --binary
npm install -g @kahme247/ompweb

git clone <this-repo> ~/project/ccve
cd ~/project/ccve
bin/install
```

`omp` 用预编译二进制，不依赖 JS 运行时。装完跑一次 `omp` 完成模型供应商授权，凭据落在 `~/.omp/agent/agent.db`。

`bin/install` 会构建各发行版的调试镜像 `ccve-debug:ubuntu-26.04`、`ubuntu-24.04`、`debian-13`、`debian-12`，每个约 700MB，镜像里带的是该发行版自己的 libc。还会构建 Agent 赛道的调试镜像 `ccve-agent:py`（Python 3.13）与 `ccve-agent:node`（Node 22），两者都不预装目标框架——按上游官方包在跑的时候锁定版本装。

把配置写进 `~/.omp/agent/config.yml`：

```yaml
goal:
  enabled: true
  continuationModes:
    - interactive
    - rpc
task:
  maxConcurrency: 4
  workerThreads: 2
startup:
  checkUpdate: false
tools:
  approvalMode: yolo
```

`goal.continuationModes` 必须含 `rpc`，ompweb 用 RPC 模式起会话，不加这一项 goal 跑完一轮就停。

## 使用

```sh
bin/web
```

拉起 ompweb 会话宿主与 web 服务。从本地访问走 SSH 隧道：

```sh
ssh -L 30177:127.0.0.1:30177 <vps>
```

浏览器打开 `http://localhost:30177`，在 ccve 目录新建会话，输入框执行 `/ccve`。

会话进入 goal 模式，自己选目标、建 `work/<target>/`、做撞车检查、起调试容器、开始挖掘。关掉浏览器或断开 SSH 都不影响。

ompweb 0.7.x 起 web 服务与会话宿主分成两个进程（`ompweb` 与 `ompweb host`），`bin/web` 按是否装了 systemd 托管决定起停方式。0.5.x 没有 `ompweb host`，web 服务自己拉会话。

任务结束要收摊：

```sh
bin/web stop
```

## 容器回收

调试容器默认 2 小时后自动回收：`container` 工具给每个容器打 `ccve.ttl` 标签（到期时间戳），每次调用时顺带清掉过期的，`bin/ttl-reap` 作为定时兜底。

```sh
# 手动清掉全部
docker ps -a --filter label=ccve.target -q | xargs -r docker rm -f

# 单独跑一次回收
bin/ttl-reap
```

TTL 时长用环境变量 `CCVE_CONTAINER_TTL` 调整（秒），或在 `container` 调用里传 `ttl=<秒>` 覆盖单次，`ttl=0` 表示不限时。

一个原生目标占调试容器 1.5 核 2G 加复现容器 1 核 1G，4 核机器上并发两个目标是上限。Agent 赛道的 agent 调试容器同样吃内存，且框架本身要装不少依赖，2 核 2G 的机器只适合一次跑一个目标。
