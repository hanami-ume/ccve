Agent 赛道的目标选型库。开工前读这份，再按 `brief.md` 的硬性要求筛。

本文件是**候选库与判据**，不是结论。每个候选在真正投入前仍要做撞车检查。

## 一、选型判据

Agent 生态的目标多到挑不过来，判据按优先级排：

| # | 判据 | 为什么 | 怎么验 |
|---|---|---|---|
| 1 | **历史 CVE 数量多** | 一个产品被反复开 CVE，说明它①有公开可测的攻击面②**有成熟的 CNA / 安全流程**③维护者认这个漏洞类别。挖到就有地方报，大概率能拿到编号 | pocindex `cves/<year>/CVE-*.md` 按 Product 徽章计数 |
| 2 | **有 SECURITY.md 且通道明确** | 没有通道就拿不到 CVE。通道分四类：GitHub private advisory / HackerOne / Bugcrowd / 邮箱 | 读仓库 SECURITY.md |
| 3 | **仍在维护** | 半年内有 commit 或 release；已 sunset 的不接受报告 | `pushed_at` + releases |
| 4 | **可从上游包复现** | 能 `pip install` / `npm install` 锁版本复现，而不是自己构建源码 | 上游包管理器 |
| 5 | **攻击面形态对得上** | 命中 `brief.md` 第 3.2 节的六类形态 | 读工具注册表与工具实现 |

第 1 条是关键代理指标：**CVE 多的系统 = 安全流程成熟的系统**。这比"挑一个没人看过的组件"更有价值——前者有地方报、能拿到编号、修复会被接受。

**一条更前置的判据：仓库是否还活着。** 查 `archived` 标志和最后 push 时间。
归档项目（`archived: true`）的 SECURITY.md 常常还写着漂亮的 SLA，但**没人接邮件、没人出补丁**。

本轮实测到的横向数据（`GET /repos/{owner}/{repo}/security-advisories` 翻页去重，统计 `cve_id` 非空比例）：

| 目标 | advisory | 有CVE | 比例 | archived | 最后 push | 判定 |
|---|---|---|---|---|---|---|
| Roo-Code | 11 | 11 | 100% | **是** | 2026-05-15 | **排除**：通道在、人没了，无修复路径 |
| Flowise | 28 | — | — | 否（sunset 声明） | — | **排除**：明示不再接受报告 |
| **PraisonAI** | 100+ | 89 | **89%** | 否 | 2026-11-17 | **优先** |
| litellm | 19 | 14 | 74% | 否 | 2026-11-17 | 备选（HackerOne 通道） |
| dify | 22 | 16 | 73% | 否 | 2026-11-17 | 备选 |
| fastmcp | 24 | 6 | 25% | 否 | 2026-11-17 | 通道在但编号率低 |
| n8n | 100 | 17 | 17% | 否 | 2026-11-17 | 编号率低（只批过两次） |
| hermes-agent | 0 | 0 | — | 否 | 2026-11-17 | 通道未知 |

**CVE 分配健康度要看两件事**：① 仓库活着吗（`archived` / 最后 push）；
② 历史 advisory 里多少比例真拿到了 CVE 编号（不是只有 GHSA）。
②低的说明上游不主动申请编号 —— **我们得在报告里明确要求分配**，或者自己以 CNA 提交方身份走 VulDB / CNA-LR。

**一条更前置的判据（依赖档位）**：优先挑**暴露了可被直接构造的危险汇聚点**的产品。
工具参数里出现 filesystem 路径、URL、查询串、跨租户标识这类东西，且产品有 allowlist / filter / scope 机制
——作者在意授权边界，那里最容易出 bug，而且**绕过它属于 T0 档，不依赖模型行为**。
HTTP / SSE 传输优先：更多调用方能直接命中工具参数。

反过来排除：只有纯本地 stdio、只有文件操作、无跨主机或跨租户边界的产品。
这类产品的缺陷多半只能靠"模型读了什么"才成立，报告口径弱、复现也脆。

**审计入口随之改变**：不是"找 agent 会读什么内容"，而是**逐个工具参数追到汇聚点** ——
枚举「工具 × 参数」，对每个参数问：服务端拿它做了什么？校验在哪一层？
不变量：**工具只应触达它声明的端点 / 文件 / 主体。**

## 二、数据

pocindex 全量扫描（`cves/2025` + `cves/2026`，30529 条），命中 agent 关键词（mcp / model context protocol / langchain / crewai / autogen / llama-index / semantic-kernel / dify / fastmcp / prompt injection / agent）的：

**1845 条 CVE，分布在 980 个产品上。** 平均每个产品不到 2 条，说明长尾极长，但头部集中度很高。

按产品 CVE 数 Top（2025+2026 累计）：

| CVE 数 | 产品 | vendor |
|---|---|---|
| 91 | PraisonAI | MervinPraison |
| 37 | hermes-agent | NousResearch |
| 28 | Flowise | FlowiseAI |
| 21 | langflow | langflow-ai |
| 20 | dify | langgenius |
| 20 | mcp-atlassian | modelcontextprotocol |
| 14 | MetaGPT | FoundationAgents |
| 13 | praisonai-platform | MervinPraison |
| 12 | CowAgent | sooperset |
| 10 | Roo-Code | RooCodeInc |
| 9 | langroid | — |
| 9 | n8n | — |
| 8 | claude-code, litellm, AutoGPT, Mercury-Agent | 多家 |
| 7 | mlflow, OpenClaw | 多家 |
| 6 | llama_index, fastmcp | 多家 |

## 三、候选清单

已核实：SECURITY.md 通道、最后 push 时间、star 数。

### 3.1 一级候选（漏洞密度高 + 通道明确 + 活跃）

| 产品 | CVE | SECURITY.md 通道 | 最后 push | 备注 |
|---|---|---|---|---|
| **PraisonAI** | 91 | GitHub private advisory | 2026-11-17 | 多包仓库（`praisonai` / `praisonai-platform` / `praisonai-agents`），策略要求**按具体包报**，平台问题与 SDK 问题要分清。密度全场最高，Python，多 agent 编排 + 工具调用 + 代码执行 agent，形态面宽 |
| **mcp-atlassian** | 20 | GitHub private vulnerability reporting（72h 确认） | 2026-11-16 | 纯 MCP server，**已从 TypeScript 改写为 Python**（pyproject + uv.lock，HEAD a423ea5），FastMCP，98 个工具（confluence 35 + jira 63）。工具直连 Confluence/Jira → 文件读写与路径参数是主战场（对应 CVE-2026-73498 那类）。调试镜像用 `ccve-agent:py` |
| **langflow** | 21 | HackerOne（IBM 项目，7 个工作日） | 2026-11-17 | Python，agent 可视化编排 + 自定义组件，组件代码执行面宽 |
| **dify** | 20 | GitHub private advisory | 2026-11-17 | Python + TS，插件体系、自定义工具、DSL 导入，社区插件是典型信任边界 |
| **MetaGPT** | 14 | 邮箱 `alexanderwu@deepwisedom.ai` | 2026-01-21 | Python，角色 agent 框架，工具与角色代码执行 |
| **Roo-Code** | 10 | `security@roocode.com`（48h 确认，30 天出修复） | 2026-05-15 | TypeScript，编码 agent，配置/hook/沙箱边界形态 |
| **n8n** | 9 | VDP（notion 表单） | 2026-11-17 | TypeScript，工作流自动化 + 凭据存储 + 表达式求值 |
| **litellm** | 8 | HackerOne（仅 P0/P1 有赏，P2 也收） | 2026-11-17 | Python，LLM 网关，鉴权/路由/回调面宽 |
| **fastmcp** | 6 | GitHub private advisory | 2026-11-17 | Python，MCP server 框架。SECURITY.md 里**明确划了范围**：只有"绕过了已启用的鉴权/授权检查"才在范围内；直接调用 app 可见的工具、或触发一个被明确关闭的保护，**不算**绕过——这条正好是 brief 2.3 的判定标准 |
| **llama_index** | 6 | — | 2026-11-17 | Python，工具/retriever/代码执行器 |

### 3.2 二级候选（形态明确但密度低）

| 产品 | 备注 |
|---|---|
| claude-code (8) | 编码 agent，配置型沙箱逃逸形态的原型（CVE-2026-25725 一类） |
| AutoGPT (7) | Python，agent 循环 + 工具 + 代码执行 |
| OpenClaw (7) | 需先确认仓库与维护状态 |
| mlflow (7) | 非 agent 主体，但有模型服务面 |
| langroid (9) | Python，多 agent 框架 |
| CowAgent (12) | vendor 字段为 sooperset，与 mcp-atlassian 同源，值得并线看 |

### 3.3 明确排除

| 产品 | 排除理由 |
|---|---|
| **Flowise**（28） | **SECURITY.md 明示：项目正在 sunset，不再接受新的安全漏洞报告。** CVE 数排第三，但报了没人接——踩坑高发项，选型时必查 sunset 状态 |
| linux / GitLab / Adobe Commerce / jshERP 等 | 命中关键词是因为描述里提到 agent 相关字样，本身不是 agent 目标产品 |
| langchain 本体 | 无 SECURITY.md（仅 GitHub private reporting 可用），安全流程不如上面那些明确 |

## 四、切入形态建议

拿到候选后，按 `brief.md` 第 3.2 节的六类形态定位，优先顺序：

1. **工具参数拼 shell / 拼路径** —— MCP server 与 agent 工具的首要形态。Python 看 `subprocess.*(..., shell=True)`、`os.system`、`eval`、`pickle.loads`、`yaml.load`；TypeScript 看 `exec`/`execSync`/`spawn` 的 `shell: true`、`child_process` 拼串、`eval`/`new Function`。
2. **凭据与租户隔离** —— agent 网关/平台类（dify、n8n、litellm）里，跨租户读到别人的凭据或会话，是高价值且少人查的面。
3. **插件与组件加载** —— langflow 自定义组件、dify 插件、langchain 工具加载，都是"加载不可信代码"的面。
4. **表达式求值** —— n8n 表达式、litellm 路由过滤、langchain filter 的字符串表达式求值（对应 CVE-2026-26030 那类）。
5. **stdio 配置到命令** —— MCP server 的 stdio 启动配置本身就是命令构造面。

## 五、开工前检查清单

对每个候选逐条过：

- [ ] **仓库没有 archived**（`GET /repos/{owner}/{repo}` 的 `archived` 为 false）
- [ ] SECURITY.md 存在，通道明确（GHSA / HackerOne / Bugcrowd / 邮箱），且**不是 sunset 状态**
- [ ] 最近 6 个月有 commit 或 release
- [ ] 抽查该产品历史 advisory 的 **CVE 分配率**（翻页去重后统计 `cve_id` 非空的比例）。
      低于 ~40% 说明上游不主动申请编号，报告里要明确要求分配，并准备自己走 CNA-LR
- [ ] 能从 PyPI / npm 锁定版本装起来复现
- [ ] pocindex 撞车检查：该产品近 6 个月的 CVE 逐条看过，命中的代码路径不算
- [ ] GHSA 撞车检查：上游 `security/advisories` 列表
- [ ] 上游 issue / PR / commit message 撞车检查
- [ ] 披露潮排查：同一批披露覆盖的其他包也要避开
- [ ] 该产品 CVE 数量确实够多（低于个位数说明关注度低，价值可疑）
