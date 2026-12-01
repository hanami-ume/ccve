import * as fs from "node:fs";
import * as path from "node:path";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

const read = (name: string) => fs.readFileSync(path.join(import.meta.dir, name), "utf8");

/**
 * Repair of the arguments the model sends to the `todo` tool.
 *
 * Three things go wrong with MiniMax-M3 in practice:
 *
 *   1. the array of phases is named `phases` instead of `list`
 *   2. arrays come out wrapped as `{"item": X}` instead of `[X]`
 *   3. the whole argument string gets truncated mid-value, so it is not
 *      valid JSON at all and the tool call fails at the parse stage
 *
 * (3) is why the failure surfaces as "Tool call arguments are not valid
 * JSON" rather than a schema complaint, and why loosening the schema on its
 * own would not help. The raw text survives on the input as `__rawJson`, so
 * the arguments can be rebuilt here and handed back before the tool runs.
 */

/** Close an open string and any open containers at the end of `raw`. */
function closeOpen(raw: string): string {
	const stack: string[] = [];
	let inString = false;
	let escaped = false;

	for (const ch of raw) {
		if (inString) {
			if (escaped) escaped = false;
			else if (ch === "\\") escaped = true;
			else if (ch === '"') inString = false;
			continue;
		}
		if (ch === '"') inString = true;
		else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
		else if (ch === "}" || ch === "]") stack.pop();
	}

	let out = raw;
	if (inString) out += '"';
	for (let i = stack.length - 1; i >= 0; i--) out += stack[i];
	return out;
}

/** Parse `raw`, repairing a truncated tail if it does not parse as-is. */
export function parseLoose(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {}

	// Preferred repair: close the string and the containers that were still
	// open at the end of the string.
	try {
		return JSON.parse(closeOpen(raw));
	} catch {}

	// Fallback: drop the incomplete tail and close whatever that leaves open.
	const floor = Math.max(0, raw.length - 400);
	for (let cut = raw.length - 1; cut >= floor; cut--) {
		const ch = raw[cut];
		// Only cut at a boundary that cannot be inside a string literal.
		if (ch === "," || ch === ":" || ch === "{" || ch === "[") continue;
		try {
			const parsed = JSON.parse(closeOpen(raw.slice(0, cut + 1)));
			if (parsed && typeof parsed === "object") return parsed;
		} catch {}
	}
	return undefined;
}

/** Unwrap the `{"item": X}` shape back into `[X]`, recursively. */
export function normalize(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(normalize);
	if (!value || typeof value !== "object") return value;

	const entries = Object.entries(value as Record<string, unknown>);
	if (entries.length === 1 && entries[0][0] === "item") {
		return [normalize(entries[0][1])];
	}

	const out: Record<string, unknown> = {};
	for (const [key, val] of entries) out[key] = normalize(val);
	return out;
}

/** Rebuild a schema-valid `todo` payload, or undefined when there is nothing to fix. */
export function repairTodo(input: unknown): unknown {
	if (!input || typeof input !== "object") return undefined;
	const raw = input as Record<string, unknown>;

	let payload: any = raw;
	if (typeof raw.__rawJson === "string") {
		const parsed = parseLoose(raw.__rawJson);
		if (parsed === undefined) return undefined;
		payload = normalize(parsed);
	} else {
		// Already parsed: only act when the payload does not match the schema.
		if (Array.isArray(raw.list)) return undefined;
		payload = normalize(raw);
	}

	if (!payload || typeof payload !== "object") return undefined;

	// `phases` is what the model reaches for; the tool wants `list`.
	if (!Array.isArray(payload.list) && Array.isArray(payload.phases)) {
		payload = { ...payload, list: payload.phases };
	}
	delete payload.phases;
	delete payload.i;

	if (!Array.isArray(payload.list) || payload.list.length === 0) return undefined;

	// Each phase is {phase, items}; make sure items really is an array of strings.
	payload.list = payload.list
		.map((entry: any) => {
			if (!entry || typeof entry !== "object") return entry;
			const phase = typeof entry.phase === "string" ? entry.phase : String(entry.phase ?? "");
			const rawItems = Array.isArray(entry.items) ? entry.items : [entry.items];
			const items = rawItems
				.flatMap((item: any) => (item && typeof item === "object" && "content" in item ? [item.content] : [item]))
				.filter((item: any) => typeof item === "string" && item.length > 0);
			return { ...entry, phase, items };
		})
		// A phase truncated before its first item carries no information; keep
		// it only if some other phase survived.
		.filter((entry: any) => Array.isArray(entry.items) && entry.items.length > 0);

	if (payload.list.length === 0) return undefined;

	if (typeof payload.op !== "string") payload.op = "init";
	return payload;
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async () => {
		if (!pi.getActiveTools().includes("goal")) {
			await pi.setActiveTools([...pi.getActiveTools(), "goal"]);
		}
	});

	pi.on("tool_call", async (event: any) => {
		if (event?.toolName !== "todo") return;
		const fixed = repairTodo(event.input);
		if (fixed) return { input: fixed };
	});

	pi.registerCommand("ccve", {
		description: "Start CVE hunting on a self-chosen target",

		handler: async () => {
			pi.sendUserMessage(
				[
					"先建 goal，再开始工作。第一步只做一件事：调用 `goal` 工具，`op` 为 `create`，`objective` 填下面的《任务要求》全文。其余的选目标、建目录都在 goal 建好之后做。",
					"",
					"# 任务要求",
					"",
					read("brief.md"),
				].join("\n"),
			);
		},
	});

	pi.registerCommand("ppoc", {
		description: "Package a verified exploit chain into the poc repo",

		handler: async () => {
			pi.sendUserMessage(
				[
					"把已经验证过的利用链打包。目标从当前会话的 work/ 目录取，先读 journal.md 与 notes/ 确认结论。",
					"",
					"# 打包要求",
					"",
					read("pack.md"),
				].join("\n"),
			);
		},
	});
}
