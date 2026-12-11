#!/usr/bin/env node
// PreToolUse hook: block edits that would put an API key into the repo. The repo is public
// and served by GitHub Pages; keys belong only in the user's browser (store.get("sgoKey"),
// store.get("key")). Checks only the text being written, so existing code never trips it.
const fs = require("fs");

let input = {};
try {
	input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
} catch {}

const t = input.tool_input || {};
const texts = [t.content, t.new_string, ...(Array.isArray(t.edits) ? t.edits.map((e) => e && e.new_string) : [])].filter(
	(x) => typeof x === "string",
);
if (texts.length === 0) process.exit(0);
const text = texts.join("\n");

const LIT = `["'\`]([A-Za-z0-9_\\-]{20,})["'\`]`;
const patterns = [
	// "x-api-key": "abc..."  (SportsGameOdds header with a literal value)
	[new RegExp(`x-api-key["'\`]?\\s*:\\s*${LIT}`, "i"), "an x-api-key header with a literal value"],
	// ?apiKey=0123abcd... (The Odds API key pasted into a URL)
	[/[?&]api_?key=([a-f0-9]{24,})/i, "an apiKey query parameter with a literal key"],
	// apiKey = "...", sgoKey: "...", store.set("key", "...")
	[new RegExp(`(?:api_?key|sgo_?key|odds_?key|secret|token)["'\`]?\\s*[:=,]\\s*${LIT}`, "i"), "a key-like literal assigned to a key variable"],
	[new RegExp(`store\\.set\\(\\s*["'\`](?:sgoKey|key)["'\`]\\s*,\\s*${LIT}`, "i"), "a literal key saved with store.set"],
];

for (const [re, what] of patterns) {
	const m = text.match(re);
	if (m) {
		console.log(
			JSON.stringify({
				hookSpecificOutput: {
					hookEventName: "PreToolUse",
					permissionDecision: "deny",
					permissionDecisionReason:
						`Blocked: this edit adds ${what}. The repo is public, so API keys must never be in the code. ` +
						`Read keys at runtime with store.get("sgoKey") / store.get("key"), which the user enters in the app's settings.`,
				},
			}),
		);
		break;
	}
}
process.exit(0);
