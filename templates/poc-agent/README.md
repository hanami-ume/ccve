# <target> <component> <漏洞类型>

> 占位符：`<target>` 目标名，`<component>` 组件名，`<port>` 服务端口，`<hostport>` 宿主上用 127.0.0.1 暴露的端口。

<一段话：缺陷是什么、在哪、谁受影响、攻击者拿到什么。>

## Reproduce

```sh
sh run.sh
```

`run.sh` 会依次起投毒内容源、目标组件、agent，发一条最小指令让 agent 去取内容，然后等断言命中并打印判定结果。退出时自动清理。

Agent 赛道可替换的环境变量：

| 变量 | 默认 | 说明 |
|---|---|---|
| `TARGET_PKG` | `<pypi 或 npm 包名>` | 目标组件，锁定版本 |
| `TARGET_VERSION` | `<受影响版本>` | 锁定的版本 |
| `PORT` | `<port>` | 目标组件监听端口 |
| `CANARY_PORT` | `<hostport>` | canary 端点端口 |

## Layout

```
Dockerfile        复现环境
run.sh            一条命令跑通全链路
harness/          agent runner、投毒语料、断言脚本
src/              目标组件的锁定版本与安装脚本
docs/report.md    完整分析，中文
docs/report-en.md 英文
```

## Impact

<受影响版本范围，以及哪些部署形态受影响。>
