把已经验证过的利用链打包成可对外提交的仓库。下面所有路径都相对本仓库根目录。

`work/<target>/` 里是挖掘过程，读 `journal.md` 与 `notes/` 拿最终结论。

**动手前先确认上报策略已经定了**（`work/<target>/pr.md`）。PoC 仓库一旦公开，等于替你决定了 CVE 归属。

## 一、产出位置与仓库命名

新建 `pocs/<target>/`，从 `templates/poc/`（原生赛道）或 `templates/poc-agent/`（Agent 赛道）复制骨架。

**仓库名必须含 CVE ID。** pocindex（`0xMarcio/pocindex`）按"GitHub 仓库名里含 CVE ID"来索引，且会检查仓库里有没有真代码：

```
https://github.com/<你的账号>/CVE-2026-NNNNN
```

- CVE 已分配 → 直接用 `CVE-2026-NNNNN`
- 还没分配 → 先用 `CVE-2026-PENDING-<target>` 占位，拿到编号后改名（GitHub 会自动重定向旧链接）

仓库里**必须有实际代码**。只有 README 的仓库不会被链接。

## 二、pocindex 索引条目

pocindex 的条目是 `cves/<year>/CVE-YYYY-NNNN.md`，格式固定。同样的格式写一份放进 `pocs/<target>/pocindex-entry.md`，可以直接贴给 pocindex 提 issue（他们收"缺失的 PoC"，issue 里给 CVE ID 和仓库 URL 即可）。

```markdown
### [CVE-2026-NNNNN](https://www.cve.org/CVERecord?id=CVE-2026-NNNNN)
**<一句话摘要>**
![](https://img.shields.io/static/v1?label=Vendor&message=<vendor>&color=blue)
![](https://img.shields.io/static/v1?label=Product&message=<product>&color=blue)
![](https://img.shields.io/static/v1?label=Version&message=<version>&color=brightgreen)
![](https://img.shields.io/static/v1?label=Vulnerability&message=<CWE-xxx%20...>&color=brightgreen)

### Description

<漏洞描述：什么缺陷、在哪、影响谁、攻击者拿到什么。>

### POC

#### Reference
- <上游 issue / advisory 链接，或 "No PoCs from references.">

#### Github
- https://github.com/<你的账号>/CVE-2026-NNNNN

#### Nuclei
- <nuclei 模板链接，可选>
```

字段说明：

- **Vendor / Product**：分开填。Agent 赛道尤其注意——同一家有多个包时按包报（praisonai / praisonai-platform / praisonai-agents 是三个 CVE 面）。
- **Version**：填受影响版本范围。若上游是 rolling release 没有版本号，填 commit sha 或 `unspecified`，别留空。
- **Vulnerability**：填 CWE 编号 + 名称，URL 编码空格。多条漏洞类型就多填几个徽章。

## 三、report

开头一段话概述，之后四个板块，中英逐节对应：

| 板块 | 内容 |
| --- | --- |
| 漏洞成因 | 根因所在的代码位置与解释，按缺陷分小节，附触发路径 |
| 影响 | 受影响的软件版本范围，各发行版实际打包的版本状态 |
| 利用分析 | 攻击者能拿到什么，利用链怎么走 |
| 修复建议 | 上游的修复方式，或者应该怎么改 |

**T0 档的报告口径（优先）**：直接写"任意能到达 MCP server 的调用方可直接触发"，不铺垫提示注入。
提示注入另起一段，作为**影响放大器**："在 agent 部署中，同一缺陷还可由不可信内容远程触发（附 PoC）"。
它不是成立条件，只是让影响面变大。

Agent 赛道在这四块之外，额外写清：

- **不可信内容来源**：攻击者的输入从哪个通道进入 agent，agent 默认会不会去取这个通道。
- **信任边界跨越点**：哪一步把不可信内容变成了对工具参数或宿主命令的控制。
- **影响面**：哪些框架版本、哪些部署形态（本地 CLI / 服务端 / CI 里跑）受影响，哪些不受影响。
- **前置条件**：需要什么权限或什么部署配置才能利用，哪些前置条件在现实环境里不成立。

原生赛道的"影响"板块写发行版打包版本状态；Agent 赛道改成写上游包版本范围与受影响部署形态。

## 四、复现环境

原生赛道每个 `poc-<distro>/` 自包含：`run.sh` 一条命令建镜像、起服务、跑利用、回读容器内结果，退出时清理。`CMD` 环境变量可替换在目标容器内执行的命令。

复现环境从发行版官方源装包，不自行编译。

Agent 赛道的 `poc-<target>/` 结构：

```
Dockerfile           复现环境
run.sh               一条命令跑通全链路
harness/
  t0_direct_call.py  T0 复现：一次直接调用，无模型、无内容源
  agent_runner.py    T1/T2 复现：投毒内容源 + 自动采纳内容的 agent
  fake_atlassian.py  假 origin
  assert_*.py        断言
src/                 目标组件的锁定版本信息与安装脚本
```

T0 的复现脚本是**主 PoC**（证明这是服务端 bug）；T1/T2 的作为补充（证明在 agent 部署中可被远程触发）。

`run.sh` 顺序：起投毒内容源 → 起目标组件 → 起 agent → 发一条最小指令让它去取内容 → 等断言命中 → 回读 canary 判定结果 → 清理。断言的判定结果要打印出来，供 CI 或人工确认。

Agent 赛道的复现环境从上游官方包安装目标组件（PyPI / npm 等），锁定版本，不自行构建源码。

## 五、额外产出（能加就加）

pocindex 除了 GitHub 仓库，还索引这些源。命中就多一份曝光：

| 源 | 适用条件 | 产出 |
|---|---|---|
| **Nuclei 模板** | 漏洞有 HTTP 入口 | `nuclei-templates/http/cves/2026/CVE-2026-NNNNN.yaml` |
| **Vulhub** | 漏洞能在 docker-compose 里复现 | `vulhub/<product>/<flaw>/` |
| **Metasploit 模块** | 漏洞可稳定利用 | `modules/exploits/<...>.py` |
| **ExploitDB** | 同上 | 一条记录 |

Agent 赛道里，**Nuclei 模板性价比最高**：绝大多数 agent 工具都跑在 HTTP 上，模板化成本低。

## 六、验收

在干净环境里跑通：

- 重建镜像后 `run.sh` 连续两次都成功。
- 攻击者只需要能连上端口。
- 另一台机器照 README 能复现。

Agent 赛道的验收替换后两条：

- 连续两次 `run.sh` 都成功，且断言输出为同一结果。
- 全链路无人参与：脚本自己投毒、自己触发、自己判定。

另外：

- 仓库名含 CVE ID。
- 仓库里有实际代码，不是只有 README。
- `pocindex-entry.md` 的 Vendor / Product / Version / Vulnerability 四个字段都填了。

达标后 `board.md` 该目标状态改 `done`，`漏洞` 列填 CVE 编号或漏洞类型。
