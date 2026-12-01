# 选型库 —— 开源目标（CNVD 友好 + 冲高危）

规则见 `rules.md`。选型按四个维度排序，前两个是这一版的目标导向核心：

1. **CNVD 收录友好度**：国产开源 > 国内广泛部署的开源 > 纯国外开源。国产项目厂商在境内，CNVD 能通知复核，收录最快最稳。
2. **能判高危**：优先 CVSS>7 的方向（内存破坏 / unauth RCE / 认证绕过 / 注入 / SSRF 到内网）。高危 9 分，低危 1.5 分，别浪费时间在低危。
3. **可审 + 上游肯合并**：开源可拿源码、能本地跑；上游活跃、合并安全 PR（决定修复分）。
4. **撞车低**：避开被审烂的顶流核心，挑活跃但非顶流、刚过门槛的组件。

## 一、门槛核验

```sh
# star+fork+watch ≥ 500
gh api repos/<owner>/<repo> \
  --jq '.stargazers_count + .forks_count + .subscribers_count'
```

Gitee/GitCode 无统一 API，用页面 Star/Fork/Watch 相加。核上游合并意愿：近 90 天 PR 合并频率、有无 `SECURITY.md`、历史安全 PR 是否被接受。

## 二、国产开源候选（已核 star+fork，均 ≥500、活跃）

**A. Web 应用 / 框架（收录快，越权/SQLi/上传/RCE，易搭建、修复易合并）**

| 仓库 | star+fork | 语言 | 高危方向 | 撞车 |
| --- | --- | --- | --- | --- |
| gongfuxiang/shopxo | ~4.3k | PHP | 商城:SQLi、文件上传、越权、模板注入 | 中 |
| halo-dev/halo | ~51k | Java | SSRF、附件/主题 RCE、存储XSS | 中 |
| YunaiV/ruoyi-vue-pro | ~49k | Java | 数据权限 SQLi、越权、文件、SSRF | 中高 |
| elunez/eladmin | ~29k | Java | 越权、自定义 SQL 注入 | 中高 |
| go-admin-team/go-admin | ~15k | Go | 越权、SQLi | 中 |
| jqhph/dcat-admin | ~4.8k | PHP | 越权、文件 | 中 |

> 避开 `macrozheng/mall`、`linlinjava/litemall`（教学/demo，作者未必合安全补丁、CNVD 未必收 demo 洞）；`jeecgboot/JeecgBoot`（撞车极高，只挖新变体才值）。

**B. 原生代码 / 中间件（高危 = 9 分，撞车低，审计重，国产明星 CNVD 友好）**

| 仓库 | star+fork | 语言 | 高危方向 |
| --- | --- | --- | --- |
| Tencent/libpag | ~6.4k | C++ | `.pag` 媒体文件解析 → 堆/越界（文件投递） |
| taosdata/TDengine | ~30k | C | taosd 网络协议 + SQL 解析 → 内存破坏 |
| apache/brpc | ~22k | C++ | 多协议解析（baidu_std/redis/http）→ 内存 |
| alibaba/tengine | ~16k | C | 淘宝自加的 ngx 模块（非 nginx 核心） |
| alibaba/nacos | ~47k | Java | 未授权、SSRF、反序列化（历史高危多，撞车高） |

## 三、按危害级别选方向（通用）

| 方向 | 常见高危 | 备注 |
| --- | --- | --- |
| 协议栈 / 协议解析器 | 栈/堆溢出、越界、类型混淆 → RCE | 网络可达，定级高 |
| 文件 / 媒体 / 文档解析器 | 内存破坏 → RCE | 有文件投递路径 |
| 原生 C/C++ 基础库 | UAF、整数溢出、OOB | 被大量依赖 |
| 网络服务 / 守护进程 | 认证绕过、命令注入、反序列化 | unauth 则高危 |

## 四、选型 SOP

1. 从候选表或已挖目标的相邻组件起手。
2. `gh api` 核 star+fork+watch ≥ 500；核上游合并意愿；判 CNVD 友好度（国产优先）。
3. 撞车检查：CNVD/CNNVD/CVE/GHSA + 上游 issue·PR·commit（口径见 brief）。
4. 估审计面：优先**面小而汇聚点密**（单一解析入口、单一 native 库），出高危概率大、验证成本低。
5. 评"挖+修"可行性：能判高危、补丁能被上游接受 → 优先。

## 五、排除项

- 非开源 / 拿不到可审源码；star+fork+watch < 500。
- 同代码路径已有 CNVD/CNNVD/CVE 记录。
- 上游停更或从不合并外部 PR（修复分拿不到）。
- 只能靠关保护才"可利用"的伪洞；只能判低危（CVSS<4）的洞。
- 顶流项目核心模块（撞车率极高）；教学/demo 项目（修复难合、CNVD 未必收）。

> **AI/MCP 生态**：你们过往强项（国外 AI agent / MCP 逻辑洞）多为中低危 + 国外厂商，CNVD 不友好。只有碰到**国产 + 开源 + 可判高危**的 AI 项目才机会性投；否则用通用审计能力打上面 A/B 的国产目标。
> **FOFA/测绘**：本赛道以 GitHub social count 衡量影响力，一般用不上 `recon`。
