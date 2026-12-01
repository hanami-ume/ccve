import { repairTodo } from "./index.ts";

type Case = {
	name: string;
	input: any;
	// what the repair must produce
	expect: "repaired" | "untouched" | "declined";
	items?: string[];
};

// The exact raw arguments MiniMax-M3 produced in the live hunt.
const CASES: Case[] = [
	{
		name: "truncated before any item text",
		input: { __parseError: "x", __rawJson: '{"i":"Setting up task plan","op":"init","phases":{"item":{"phase":"Recon","items":' },
		expect: "declined",
	},
	{
		name: "truncated right after the phase name",
		input: { __parseError: "x", __rawJson: '{"i":"Setting up task plan","op":"init","phases":{"item":{"phase":"Recon"' },
		expect: "declined",
	},
	{
		name: "truncated mid item text",
		input: { __parseError: "x", __rawJson: '{"i":"Setting up task plan","op":"init","phases":{"item":{"phase":"Recon","items":{"item":"Read board.md, pick candidate target"' },
		expect: "repaired",
		items: ["Read board.md, pick candidate target"],
	},
	{
		name: "truncated right after the item key",
		input: { __parseError: "x", __rawJson: '{"i":"Initializing task plan","op":"init","phases":{"item":{"phase":"Recon","items":{"item":' },
		expect: "declined",
	},
	{
		name: "parsed but array named phases",
		input: { op: "init", phases: [{ phase: "Recon", items: ["a", "b"] }] },
		expect: "repaired",
		items: ["a", "b"],
	},
	{
		name: "parsed but array wrapped in {item: ...}",
		input: { op: "init", list: { item: { phase: "Recon", items: { item: "a" } } } },
		expect: "repaired",
		items: ["a"],
	},
	{
		name: "already valid",
		input: { op: "init", list: [{ phase: "Recon", items: ["x"] }] },
		expect: "untouched",
	},
];

let pass = 0;
for (const c of CASES) {
	const fixed = repairTodo(c.input) as any;
	let ok: boolean;
	let detail = "";

	if (c.expect === "untouched") {
		ok = fixed === undefined;
		detail = String(fixed);
	} else if (c.expect === "declined") {
		ok = fixed === undefined;
		detail = String(fixed);
	} else {
		const items = fixed?.list?.[0]?.items;
		ok =
			!!fixed &&
			typeof fixed.op === "string" &&
			Array.isArray(fixed.list) &&
			fixed.list.length > 0 &&
			fixed.list.every((e: any) => typeof e.phase === "string" && Array.isArray(e.items)) &&
			JSON.stringify(items) === JSON.stringify(c.items);
		detail = JSON.stringify(fixed);
	}

	console.log(`${ok ? "PASS" : "FAIL"}  ${c.name.padEnd(38)} -> ${detail}`);
	if (ok) pass++;
}

console.log(`\n${pass}/${CASES.length} ok`);
if (pass !== CASES.length) process.exit(1);
