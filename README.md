# CCNVD

面向 **2025 开源安全奖励计划 · 开源漏洞挖掘赛道**的工作流：用 [oh-my-pi](https://github.com/can1357/oh-my-pi)（`omp`）在单台 VPS 上，自主挖掘开源软件漏洞 → 提交 CNVD 收录 → 提交上游修复。一个目标一个会话，goal 模式自己推进。

> 由 CVE 挖掘工作流迭代而来。审计内核（skills + 调试容器 + 撞车/负向对照纪律）复用，改的是目标门槛、级别计量与"挖掘+修复"双交付。

## 赛道规则（决定一切）

- 目标必须**开源**，且 **STAR + FORK + WATCH ≥ 500**，被其他软件引用依赖。
- 漏洞**真实可利用**，不靠关 ASLR/PIE 等做本地特化；**数量与级别以 CNVD 收录为准**。
- **挖掘**：高危 6 / 中危 4 / 低危 1 分。**修复**（上游合并）：高危 3 / 中危 2 / 低危 0.5 分。
- `总分 = 挖掘 + 修复`。一个高危洞自挖自修 = 9 分。**每个洞都要走到"既收录又修复"。**
- 计分截止 **2026-05-31**；CNVD 通用型收录常需 1 个月以上，尽早报。

## 结构

```
extensions/ccnvd/        /ccnvd 挖掘 · /ppoc 报送 · /pfix 修复
  rules.md               规则速查：计分、CNVD 级别、原创认定、收录友好度
  brief.md               赛道门槛、选型、挖掘、定级、修复设计、验收
  idea.md                开源选型库：国产开源优先 + 冲高危 + star+fork+watch 核验
  pack.md                CNVD 报送材料规范（收录为计量基准）
  fix.md                 上游修复 PR 规范（不引入回归、披露合规）
tools/container.ts       复现容器工具（web/debug 两类镜像）
tools/recon.ts           被动测绘工具（FOFA），本赛道一般用不上，可选
skills/                  审计方法论（审计上下文/变体/误报/C审计/pwn）
images/debug/            原生/网络服务/中间件调试镜像
images/web/lnmp          开源 PHP/Web 应用本地环境
templates/poc/           CNVD 报送产出骨架
bin/install              软链技能/工具/扩展，构建镜像
bin/web                  起停 ompweb 会话宿主与 web 服务
board.md                 已挖目标，开工前读
work/<target>/           每个目标的工作目录
pocs/<target>/           报送产出（仓库名含 CNVD 编号）
```

## 挖掘与修复双交付

每个洞两条并行得分线：

- **挖掘线**（`/ppoc`）：验证 → 报 CNVD → 收录（计挖掘分）。
- **修复线**（`/pfix`）：最小根因补丁 → 跑通上游测试 + 回归测试 → 提 PR → 合并（计修复分）。

披露纪律：拿到 CNVD 编号 / 走完上游安全流程前，不公开利用细节、不在 PR 里写成可利用 0day。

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

`bin/install` 构建镜像：`ccnvd-web:lnmp`、`ccnvd-debug:{ubuntu-26.04,ubuntu-24.04,debian-13,debian-12}`。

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

`goal.continuationModes` 必须含 `rpc`。GitHub 访问（核 star+fork+watch、提修复 PR）需配好 `gh` 凭据。

> `recon`（FOFA）本赛道一般不需要；如要用，`recon` 读环境变量 `FOFA_KEY`（账号需要邮箱时加 `FOFA_EMAIL`），别硬编码进会提交的文件。

## 使用

```sh
bin/web
```

拉起 `ompweb host` 与 web 服务（`127.0.0.1:30177`）。本地走 SSH 隧道：

```sh
ssh -L 30177:127.0.0.1:30177 <vps>
```

浏览器打开 `http://localhost:30177`，在 ccnvd 目录新建会话，执行 `/ccnvd`。会话自己读 `board.md`/`idea.md` 选开源目标、核 star+fork+watch、建 `work/<target>/`、撞车检查、起环境、挖掘并验证。之后 `/ppoc` 出报送材料、`/pfix` 出修复 PR。

收摊：

```sh
bin/web stop
```

复现容器按需清理：

```sh
docker ps -a --filter label=ccnvd.target -q | xargs -r docker rm -f
```

一个目标占复现容器 1.5 核 2G，4 核机器并发两个目标为上限。
