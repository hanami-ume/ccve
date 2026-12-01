# CCNVD

用 [oh-my-pi](https://github.com/can1357/oh-my-pi)（`omp`）在单台 VPS 上挖掘国产软件/设备的 **CNVD 通用型漏洞** 的工作流。一个目标一个会话，会话跑在 goal 模式下自己推进：选产品 → 本地搭环境审洞 → 本地验通 → 被动测绘坐实影响范围与 10 例案例 → 产出可向 CNVD 报送的材料。

> 由 CVE 挖掘工作流（CVE/CNA 赛道）迭代而来。审计内核（skills + 调试容器 + 撞车/负向对照纪律）复用，改的是选型、测绘、验证形态与提交归档口径。

## 和 CVE 赛道的区别

| | CVE/CNA | CNVD |
| --- | --- | --- |
| 收录偏好 | 开源国际项目 | **国产软件/设备** |
| 价值锚点 | RCE > OOB > 泄露，只报 T0 | **通用型**，按录用率排缺陷类 |
| 发证门槛 | advisory/CNA 表单 | CVSS2.0>4.0 + 厂商资本≥5000万(或重点单位) + **10 例案例** |
| 测绘 | 不需要 | **装机量是影响面变量**（FOFA 等被动测绘） |
| 复现 | 官方源装包、容器内真二进制 | **本地/自建环境复现为主**，公网仅被动计数 |

## 结构

```
extensions/ccnvd/        /ccnvd 命令 + 任务说明
  brief.md               硬门槛、授权边界、通用型门槛、选型、挖掘、验收
  idea.md                国产选型库：候选分层、录用率星级、爱企查×FOFA 选型
  pack.md                CNVD 报送材料规范（三图、10 例案例、Word 附件）
tools/container.ts       复现容器工具（web/debug 两类镜像）
tools/recon.ts           被动测绘工具（FOFA），只查引擎 API、不碰目标
skills/                  审计方法论（审计上下文/变体/误报/C审计/pwn）
images/web/lnmp          国产 PHP 应用本地环境（nginx+php+mysql）
images/debug/            二进制/固件/中间件调试镜像
templates/poc/           CNVD 报送产出骨架
bin/install              软链技能/工具/扩展，构建镜像
bin/web                  起停 ompweb 会话宿主与 web 服务
board.md                 已挖目标，开工前读
work/<target>/           每个目标的工作目录
pocs/<target>/           报送产出（仓库名含 CNVD 编号）
```

## 授权与法律边界

CNVD 报送是合法的协同披露，但「为取证去打别人的生产系统」会从合规研究变成犯罪（刑法第 285 条）。本工作流把边界做成硬门槛（见 `brief.md` 第一节）：

- **攻击动作只在本地/自建/授权环境做**；PoC 只在这里跑通。
- **公网只允许**：① 测绘引擎 API 被动计数估影响面；② 自建/授权实例上的最小化只读核对。
- 测绘命中的第三方站点**只进案例计数，绝不作为攻击对象**。
- 厂商修复并拿到编号前不披露、不出售。

## 部署

Ubuntu 24.04，4 核 8G 起。

```sh
sudo apt install -y docker.io docker-compose-v2 git curl
curl -fsSL https://omp.sh/install | sh -s -- --binary
npm install -g @kahme247/ompweb

git clone <this-repo> ~/project/ccnvd
cd ~/project/ccnvd
bin/install
```

`omp` 用预编译二进制。装完跑一次 `omp` 完成模型供应商授权，凭据落在 `~/.omp/agent/agent.db`。

`bin/install` 会构建镜像：`ccnvd-web:lnmp`（本地 PHP 环境）、`ccnvd-debug:{ubuntu-26.04,ubuntu-24.04,debian-13,debian-12}`（调试）。

把配置写进 `~/.omp/agent/config.yml`：

```yaml
goal:
  enabled: true
  continuationModes:
    - interactive
    - rpc
task:
  maxConcurrency: 2
  workerThreads: 2
startup:
  checkUpdate: false
tools:
  approvalMode: yolo
```

`goal.continuationModes` 必须含 `rpc`，ompweb 用 RPC 模式起会话，不加这一项 goal 跑完一轮就停。

**测绘 key**：`recon` 工具读环境变量 `FOFA_KEY`（账号需要邮箱时再加 `FOFA_EMAIL`）。写进起 ompweb/omp 的环境里，**不要硬编码进任何会提交的文件**。

```sh
export FOFA_KEY=... FOFA_EMAIL=...
```

## 使用

```sh
bin/web
```

拉起 `ompweb host` 与 web 服务，后者监听 `127.0.0.1:30177`。从本地访问走 SSH 隧道：

```sh
ssh -L 30177:127.0.0.1:30177 <vps>
```

浏览器打开 `http://localhost:30177`，在 ccnvd 目录新建会话，输入框执行 `/ccnvd`。

会话进入 goal 模式，自己读 `board.md`/`idea.md` 选目标、建 `work/<target>/`、做撞车检查、起本地环境、开始挖掘。验证完成后用 `/ppoc` 打包报送材料。关掉浏览器或断 SSH 都不影响，`ompweb host` 持有会话进程。

任务结束收摊：

```sh
bin/web stop
```

它停掉 `ompweb host` 与 web 服务（所有 omp 进程的父进程）。复现容器独立于 omp，按需清理：

```sh
docker ps -a --filter label=ccnvd.target -q | xargs -r docker rm -f
```

一个目标占复现容器 1.5 核 2G，4 核机器上并发两个目标是上限。
