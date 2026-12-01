import type { CustomToolFactory } from "@oh-my-pi/pi-coding-agent";

// Passive network-space asset mapping for CNVD impact-range estimation.
//
// This tool ONLY talks to the mapping engine's own API (FOFA by default). It never
// sends a single packet to any discovered target. Its results are used for two things:
//   1. selection-time sizing (how many in-service instances a product has), and
//   2. assembling the >=10 affected-URL cases a CNVD generic-type report needs.
// The hosts it returns are a COUNT, not a target list. Attacking any third-party host
// here is out of scope and likely illegal. Do reproduction only in local / self-hosted
// / explicitly-authorized environments. See extensions/ccnvd/brief.md section 1.

const DEFAULT_FIELDS = "host,ip,port,title,server,product,version,icp,country_name";
const STATS_FIELDS = "product,version,server,title,country_name,icp";
const MAX_SIZE = 1000;
const DEFAULT_SIZE = 100;

type FofaResp = {
	error?: boolean;
	errmsg?: string;
	size?: number;
	page?: number;
	query?: string;
	results?: unknown[];
	// stats endpoint returns an `aggs` object keyed by field name
	aggs?: Record<string, Array<{ name?: string; count?: number }>>;
	distinct?: Record<string, number>;
};

const b64 = (s: string): string => Buffer.from(s, "utf8").toString("base64");

const factory: CustomToolFactory = (pi) => {
	const base = (process.env.FOFA_BASE || "https://fofa.info").replace(/\/+$/, "");
	const key = process.env.FOFA_KEY || "";
	const email = process.env.FOFA_EMAIL || "";

	const call = async (
		endpoint: string,
		query: string,
		fields: string,
		size: number,
		signal?: AbortSignal,
	): Promise<FofaResp> => {
		if (!key) {
			throw new Error("FOFA_KEY is not set. Export FOFA_KEY (and FOFA_EMAIL if your account needs it).");
		}
		const u = new URL(`${base}/api/v1/search/${endpoint}`);
		if (email) u.searchParams.set("email", email);
		u.searchParams.set("key", key);
		u.searchParams.set("qbase64", b64(query));
		u.searchParams.set("fields", fields);
		u.searchParams.set("size", String(Math.min(size, MAX_SIZE)));
		const res = await fetch(u, { signal });
		if (!res.ok) throw new Error(`FOFA HTTP ${res.status} ${res.statusText}`);
		const data = (await res.json()) as FofaResp;
		if (data.error) throw new Error(`FOFA error: ${data.errmsg ?? "unknown"}`);
		return data;
	};

	return {
		name: "recon",
		label: "Recon",
		description:
			"Passive network-space asset mapping (FOFA) for CNVD impact-range sizing and >=10-case evidence. " +
			"op=query returns deduplicated hosts for a product fingerprint; op=stats returns aggregated counts " +
			"(version/server/product distribution) for estimating install base. " +
			"It queries ONLY the mapping engine's API — it never touches the discovered targets. " +
			"Treat returned hosts as a count/case list, never a target list; reproduce only locally or on authorized assets.",
		loadMode: "essential",
		approval: "exec",
		parameters: pi.zod.object({
			op: pi.zod.enum(["query", "stats"]),
			query: pi.zod
				.string()
				.describe('FOFA query, e.g. app="SomeCMS" && country="CN"'),
			fields: pi.zod
				.string()
				.optional()
				.describe(`Comma-separated fields. Default query=${DEFAULT_FIELDS}, stats=${STATS_FIELDS}`),
			size: pi.zod.number().optional().describe(`Max rows. Default ${DEFAULT_SIZE}, cap ${MAX_SIZE}`),
		}),

		async execute(_toolCallId, params, _onUpdate, _ctx, signal) {
			const query = params.query.trim();
			if (!query) throw new Error("query is required");
			const size = params.size ?? DEFAULT_SIZE;

			if (params.op === "stats") {
				const fields = params.fields?.trim() || STATS_FIELDS;
				const data = await call("stats", query, fields, size, signal);
				const lines: string[] = [`total matched (approx): ${data.size ?? "?"}`];
				for (const [field, buckets] of Object.entries(data.aggs ?? {})) {
					lines.push(`\n[${field}]`);
					for (const b of buckets.slice(0, 20)) {
						lines.push(`  ${String(b.count ?? 0).padStart(7)}  ${b.name ?? ""}`);
					}
				}
				if (data.distinct) {
					lines.push("\n[distinct]");
					for (const [f, n] of Object.entries(data.distinct)) lines.push(`  ${f}: ${n}`);
				}
				return { content: [{ type: "text", text: lines.join("\n") }] };
			}

			// op === "query"
			const fields = params.fields?.trim() || DEFAULT_FIELDS;
			const data = await call("all", query, fields, size, signal);
			const cols = fields.split(",").map((s) => s.trim());
			const hostIdx = cols.indexOf("host");
			const rows = (data.results ?? []) as string[][];

			// deduplicate by host when that column is present
			const seen = new Set<string>();
			const kept: string[][] = [];
			for (const r of rows) {
				const h = hostIdx >= 0 ? r[hostIdx] : JSON.stringify(r);
				if (seen.has(h)) continue;
				seen.add(h);
				kept.push(r);
			}

			const header = cols.join("\t");
			const body = kept.map((r) => r.join("\t")).join("\n");
			const text = [
				`query: ${query}`,
				`total matched (approx): ${data.size ?? "?"}  |  returned: ${rows.length}  |  unique hosts: ${kept.length}`,
				"",
				header,
				body,
			].join("\n");
			return { content: [{ type: "text", text }] };
		},
	};
};

export default factory;
