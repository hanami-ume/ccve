# <product> <module> <漏洞类型>

> 占位符：`<product>` 产品名，`<module>` 模块，`<env>` 环境标签（如 `lnmp`、`bookworm`），`<port>` 服务端口，`<hostport>` 宿主上 127.0.0.1 暴露的端口。

<一段话：产品 + 受影响版本 + 缺陷类型 + 攻击者拿到什么。>

## Reproduce（本地环境）

```sh
sh poc-<env>/run.sh
```

RCE 类可用 `CMD` 替换目标容器内执行的命令：

```sh
CMD='id' sh poc-<env>/run.sh
```

> 本仓库只在本地复现环境里跑。公网案例见 `cases.md`，均为被动测绘所得，未对其做任何攻击动作。

## Contents

| 路径 | 内容 |
| --- | --- |
| `docs/report.md` | CNVD 报送正文：基本信息、漏洞概述、复现环境、复现步骤、影响评估、修复建议 |
| `docs/report-en.md` | 英文版（可选，若同时走 CVE/GHSA） |
| `cases.md` | ≥10 例受影响 URL（影响面证明） |
| `poc-<env>/` | 本地复现环境镜像与 PoC 脚本 |
| `img/` | 三图：源码图、触发命令图、响应结果图 |
