#!/usr/bin/env node
// PostToolUse hook: after an edit to index.html or a .js file, compile every inline <script>
// (and the JS file itself) without running it, so a typo that would blank the whole app is
// caught before it ships. Reports the line number in the edited file.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let input = {};
try {
	input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
} catch {}

const file = (input.tool_input && input.tool_input.file_path) || "";
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const abs = path.resolve(root, file);
if (!file || !/\.(html?|js)$/i.test(file) || !fs.existsSync(abs)) process.exit(0);
const rel = path.relative(root, abs).split(path.sep).join("/");

const src = fs.readFileSync(abs, "utf8");
const chunks = []; // { code, line } where line is the 1-based line the code starts on
if (/\.js$/i.test(file)) {
	chunks.push({ code: src, line: 1 });
} else {
	const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
	let m;
	while ((m = re.exec(src))) {
		const attrs = m[1];
		if (/\bsrc\s*=/.test(attrs)) continue;
		const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
		if (type && !/^(text\/javascript|application\/javascript|module)$/i.test(type)) continue; // JSON-LD, templates
		const start = m.index + m[0].indexOf(">") + 1;
		chunks.push({ code: m[2], line: src.slice(0, start).split("\n").length, module: /^module$/i.test(type || "") });
	}
}

// ES module scripts: `node --check` on a temp .mjs copy, padded so line numbers match.
function checkModule(c) {
	const { spawnSync } = require("child_process");
	const os = require("os");
	const tmp = path.join(os.tmpdir(), `pi-check-${process.pid}.mjs`);
	fs.writeFileSync(tmp, "\n".repeat(c.line - 1) + c.code);
	const r = spawnSync(process.execPath, ["--check", tmp], { encoding: "utf8", windowsHide: true });
	fs.rmSync(tmp, { force: true });
	if (r.status !== 0) {
		const msg = (r.stderr || "").split(/\r?\n/);
		const line = Number(((msg[0] || "").match(/:(\d+)$/) || [])[1]) || c.line;
		const err = new SyntaxError((msg.find((l) => /Error:/.test(l)) || "module does not compile").replace(/^\w*Error:\s*/, ""));
		err.stack = `${rel}:${line}`;
		throw err;
	}
}

const errors = [];
for (const c of chunks) {
	try {
		if (c.module) checkModule(c);
		else new vm.Script(c.code, { filename: rel, lineOffset: c.line - 1 });
	} catch (e) {
		const stack = String(e.stack || e);
		const at = stack.match(new RegExp(`${rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(\\d+)`));
		const line = at ? Number(at[1]) : c.line;
		const lineText = (src.split("\n")[line - 1] || "").trim().slice(0, 160);
		errors.push(`${rel}:${line}: ${e.name}: ${e.message}\n  ${lineText}`);
	}
}

if (errors.length > 0) {
	console.log(
		JSON.stringify({
			decision: "block",
			reason: `JavaScript in ${rel} no longer compiles, which would break the whole app:\n${errors.join("\n")}`,
		}),
	);
}
process.exit(0);
