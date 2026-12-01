import * as fs from "node:fs";
import * as path from "node:path";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

const read = (name: string) => fs.readFileSync(path.join(import.meta.dir, name), "utf8");

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async () => {
		if (!pi.getActiveTools().includes("goal")) {
			await pi.setActiveTools([...pi.getActiveTools(), "goal"]);
		}
	});

	pi.registerCommand("ccnvd", {
		description: "Start CNVD hunting on a self-chosen domestic target",

		handler: async () => {
			pi.sendUserMessage(
				[
					"先建 goal，再开始工作。第一步只做一件事：调用 `goal` 工具，`op` 为 `create`，`objective` 填下面的《任务要求》全文。其余的选目标、建目录都在 goal 建好之后做。",
					"",
					"规则速查在 `extensions/ccnvd/rules.md`（计分、级别、原创认定、收录友好度），选型库在 `idea.md`（国产开源优先 + 冲高危 + star+fork+watch≥500），开工前先读 `board.md`。挖到并验证后，报送走 `/ppoc`、修复走 `/pfix`。",
					"",
					"# 任务要求",
					"",
					read("brief.md"),
				].join("\n"),
			);
		},
	});

	pi.registerCommand("ppoc", {
		description: "Package a verified vulnerability into a CNVD-ready poc repo",

		handler: async () => {
			pi.sendUserMessage(
				[
					"把已经验证过的漏洞打包成可向 CNVD 报送的材料。目标从当前会话的 work/ 目录取，先读 journal.md 与 notes/ 确认结论。",
					"",
					"# 打包要求",
					"",
					read("pack.md"),
				].join("\n"),
			);
		},
	});

	pi.registerCommand("pfix", {
		description: "Turn a verified vulnerability into an upstream fix PR",

		handler: async () => {
			pi.sendUserMessage(
				[
					"把已验证的漏洞做成可被上游合并的修复 PR。目标从当前会话的 work/ 目录取，先读 notes/{finding,chain,fix}.md 确认漏洞与修复方案。",
					"",
					"# 修复要求",
					"",
					read("fix.md"),
				].join("\n"),
			);
		},
	});
}
