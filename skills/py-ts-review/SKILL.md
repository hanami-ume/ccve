---
name: py-ts-review
description: Performs security review of Python and TypeScript source in agent systems - command injection, path traversal, deserialization, expression evaluation, SSRF, missing authz, and tool-boundary defects. Use when auditing an MCP server, an agent framework, a coding-agent harness, an LLM gateway, or any Python/TypeScript codebase that exposes tools to a model or reads model-controlled data.
allowed-tools: Task Read Grep Glob Bash WebSearch
---

# Python / TypeScript Security Review (Agent Track)

对暴露给模型的工具、以及读取模型可控数据的代码做审计。产出一份带 `file:line`、数据流和可利用性判断的报告。

**用于：** MCP server、agent 框架、编码 agent harness、LLM 网关、agent 平台，以及任何 Python / TypeScript 代码里"模型能调的工具"或"模型能读的数据"。

**不用于：** 原生 C/C++ 内存安全（用 `c-review`）；纯 web 前端；已确认是误报的单个怀疑点（用 `fp-check`）。

本 skill 自包含，不依赖插件目录、不需要 `Workflow` 工具。并行审计用 `task` 子代理。

## Phase 0 — 参数

从调用文本里推，推不出来的问一次（用 `AskUserQuestion`），不要静默取默认值。

| 参数 | 取值 | 从调用文本推断 |
|---|---|---|
| `scope` | 仓库内子路径，可选 | "只审 src/" "X 目录" → 对应子路径；否则 `.` |
| `focus` | 若干漏洞类别，可选 | 提到 shell/路径 → `injection`；提到 auth → `authz`；否则全部类别 |
| `workers` | 并行子代理数 | 默认 6，上限 12 |
| `entrypoint` | 可选，指定重点目录/文件 | "从 tools/ 开始" → 对应路径 |

两个范围全程分开：

- **`finding_scope_root`** = `scope`（默认 `.`）——发现必须落在它里面，单元列表也从它生成。
- **`context_roots`** = `.` —— 自由读取以建立调用方、配置与可达性。除非用户明说，否则不要收窄到 `finding_scope_root`，收窄要在报告里写明可达性置信度下降。

## Phase 1 — 先画攻击面，再审代码

Agent 系统的洞不在业务逻辑里，在**边界**上。审计顺序固定：先把边界找出来，再逐个边界看。

### 1.1 找工具注册表

工具是模型唯一能直接触达的执行面。定位它们的注册处：

```bash
# Python: MCP / agent 框架的装饰器与注册表
grep -rnE '@(mcp\.tool|server\.tool|tool|tool_call|register_tool|langchain\.tools|llama_index\.tools)' --include='*.py' .
grep -rniE 'Tool\(|FunctionTool|BaseTool|StructuredTool' --include='*.py' .

# TypeScript
grep -rnE 'server\.(tool|registerTool)|@Tool|McpServer|registerTool|tool\(' --include='*.ts' --include='*.tsx' .
grep -rniE 'z\.object\(|schema:' --include='*.ts' .
```

拿到工具清单后，对每个工具记三件事：**名字、参数 schema、函数体在哪**。参数 schema 就是攻击者的输入面。

### 1.2 找模型可控数据的入口

```bash
# Python
grep -rnE 'llm\.(invoke|predict|complete|chat)|agent\.(run|invoke|step)|_call\(' --include='*.py' .
grep -rnE 'os\.environ\[|getenv\(' --include='*.py' .

# TypeScript
grep -rnE 'await (llm|model|chat|completion)\.|\.generateText|\.invoke\(' --include='*.ts' .
grep -rnE 'process\.env\.' --include='*.ts' .
```

### 1.3 找工具的 stdout/stderr 回流

模型读到的工具输出会再次进入上下文，工具输出里的内容就是下一轮的输入。工具实现里把外部数据拼进返回字符串的地方，是**二阶注入面**。

### 1.4 画链路图

对每个候选工具，写出：

```
不可信来源 → (取回) → 上下文 → (模型决定) → 工具参数 → 危险汇聚点
```

`brief.md` 第 2.3 节的闸门就卡在第一段：**不可信内容必须自动到达 agent**。链路图里缺"取回"这一步的候选，直接降级。

## Phase 2 — 并行审计

用 `task` 子代理并行，每个子代理拿一份明确的类别清单。`task` 的参数是 `{i, context}`：`i` 写意图，`context` 写完整任务说明（含目标、范围、输出格式、必须返回的证据）。

**分片方式：按类别分，不按目录分。** 目录分片会让每个代理都去看每个类的表象，类别分片才能保证每个类被审到底。

建议分片（按 `workers` 合并相邻的）：

| 分片 | Python | TypeScript |
|---|---|---|
| A 命令执行 | `subprocess.*(shell=True)`、`os.system`、`os.popen`、`commands.getoutput`、`shlex` 缺失 | `child_process.exec/execSync/spawn` 且 `shell:true` 或字符串拼接、`execSync` |
| B 表达式求值 | `eval`、`exec`、`compile`、`literal_eval` 误用、`ast.literal_eval` 绕过 | `eval`、`new Function`、`vm.runInContext`、模板引擎 |
| C 反序列化 | `pickle.loads`、`yaml.load` 非 safe、`marshal`、`jsonpickle`、`dill` | `node-serialize`、`yaml.load` 非 safe、`JSON.parse` 之后的原型污染 |
| D 路径 | `open()`、`os.path.join` 用户输入、`shutil`、`zipfile.extractall`（zip slip）、`tarfile.extractall`、`pathlib` | `fs.*` + `path.join` 用户输入、`tar`/`unzip` 解包、`path.resolve` 缺失 |
| E 网络出口 | `requests`/`httpx`/`urllib` URL 无白名单、云元数据地址 | `fetch`/`axios`/`http.request` URL 无白名单 |
| F 注入 | 字符串拼接 SQL、`cursor.execute(f"...")`、`Jinja2 from_string`、`str.format` 进 SQL | SQL 字符串拼接、模板拼接、`eval` 进 SQL |
| G 鉴权 | FastAPI 路由缺 `Depends(get_current_active_user)`、装饰器顺序、调试端点未关 | Express 中间件挂载顺序、路由未挂鉴权、调试开关 |
| H 原型与配置 | `setattr` 任意属性、`__dict__` 写、`globals()` 注入 | `Object.assign` / `lodash.merge` / `__proto__` 污染、`constructor` 绕过 |
| I 正则与资源 | ReDoS、无上限的 `read()`、zip bomb | ReDoS、大 JSON 全量载入 |
| J 秘密泄漏 | 凭据写日志、错误回显含 token、`repr` 泄露 | 同左，`console.log` 泄露、`Error` 堆栈回显 |

每个子代理的 `context` 必须写明：

1. **目标**：一句话说明要找什么类的洞
2. **范围**：`finding_scope_root` 绝对路径；`context_roots` 用于查调用方
3. **必须返回的字段**：组件 + `file:line` + 函数名；数据流（从哪个入口到哪个汇聚点，逐跳带 `file:line`）；缺陷类别；前置条件（认证？会话状态？默认配置？）；可达性判断；置信度
4. **禁止**：只贴可疑代码不做数据流；把"看起来没校验"当结论
5. **不确定就说不确定**：可达性不明写"不明"，不要猜

主代理自己**不要**重复读子代理已经覆盖的文件，只在汇总时回查被标为"高置信"的条目。

## Phase 3 — 汇总与裁决

对每条发现逐个过：

1. **数据流是否闭合** —— 从入口到汇聚点每一跳都能在代码里指出来。指不出来的降级为"待确认"。
2. **参数是否真的模型可控** —— 工具参数 schema 里有没有约束、有没有在实现里被覆盖成常量。有校验就降级。
3. **默认配置下能否触发** —— 需要特殊开关、需要管理员先关掉某保护、需要用户额外操作的，按 `brief.md` 2.3 降级或排除。
4. **是否与已知 CVE 同路径** —— 同路径换目标；相邻路径保留并写清区别。

产出报告，按严重度排序，每条包含：

```
[严重度] 组件 — 类别
  位置      file:line (函数)
  数据流    来源 → … → 汇聚点（每跳带 file:line）
  缺陷      一句话根因
  前置条件  认证 / 会话 / 默认配置
  影响      攻击者拿到什么
  置信度    高 / 中 / 低 + 理由
```

**明确写出哪些没审到**：哪些类别被规则排除、哪些目录没读到、哪些工具没找到实现。零发现不是"安全"，是"没审到"。

## 类别之外的 Agent 专项

Phase 1 的攻击面里还有两类不属于传统代码扫描，必须单独看：

**工具 schema 形同虚设** —— 参数 schema 写得很严，但实现里没用 schema 校验，或者用了 `additionalProperties` / 任意对象，实际接受任意字符串。模型能传什么，取决于实现而不是声明。

**配置与启动器的信任边界** —— agent 读工作区里的配置文件、hook、插件清单、MCP stdio 启动命令并执行。沙箱内的 agent 能写出一个被宿主以更高权限加载的文件，就是沙箱逃逸。

这两类在 Phase 2 的分片里容易被漏掉，主代理要单独过一遍。

## 拒绝的理由

- **"扫到可疑代码就算漏洞。"** 不可疑的代码必须有闭合的数据流才成立。`subprocess.run(cmd)` 里 cmd 来自白名单枚举，就不是洞。
- **"有 `eval` 就有 RCE。"** `eval` 的输入如果只来自开发者写死的常量，不是洞。
- **"报了再说。"** 误报会消耗上游的信任额度，而且会让真洞更难报。先做裁决。
- **"子代理说高置信就是高置信。"** 子代理的严重度是它自己的判断。高置信条目主代理必须回查数据流。
- **"没发现就是没问题。"** 没审到的类别要单独列出。
