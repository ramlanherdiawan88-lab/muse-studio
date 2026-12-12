/**
 * Launch MusangAPI (GemuseAPI) and Vetta Desktop together in one command.
 *
 * Usage:
 *   bun run dev:with-musang
 *   bun run scripts/dev-with-musang.mjs --dry-run
 *
 * Environment overrides:
 *   MUSANG_DIR   Path to MusangAPI-main (default: ../MusangAPI-main)
 *   MUSANG_PORT  Port for MusangAPI (default: MUSE2API_PORT from .env or 18610)
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function parseEnvFile(envPath) {
	const result = {};
	if (!fs.existsSync(envPath)) return result;
	const content = fs.readFileSync(envPath, "utf8");
	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const eqIdx = line.indexOf("=");
		if (eqIdx <= 0) continue;
		const key = line.slice(0, eqIdx).trim();
		let value = line.slice(eqIdx + 1).trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}
		result[key] = value;
	}
	return result;
}

function resolvePythonPath(musangDir) {
	const candidates =
		process.platform === "win32"
			? [path.join(musangDir, "venv", "Scripts", "python.exe")]
			: [path.join(musangDir, "venv", "bin", "python3"), path.join(musangDir, "venv", "bin", "python")];
	return candidates.find((candidate) => fs.existsSync(candidate));
}

async function isHealthOk(url) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 1500);
	try {
		const res = await fetch(url, { signal: controller.signal });
		return res.ok;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}

async function main() {
	const dryRun = process.argv.includes("--dry-run");
	const musangDir = path.resolve(process.env.MUSANG_DIR || path.join(repoRoot, "..", "MusangAPI-main"));

	if (!fs.existsSync(musangDir)) {
		console.error(`[dev:with-musang] Folder MusangAPI tidak ditemukan: ${musangDir}`);
		console.error("[dev:with-musang] Set MUSANG_DIR jika lokasinya berbeda.");
		process.exit(1);
	}

	const pythonBin = resolvePythonPath(musangDir);
	if (!pythonBin) {
		console.error(`[dev:with-musang] Python venv tidak ditemukan di ${musangDir}.`);
		process.exit(1);
	}

	const musangEnv = parseEnvFile(path.join(musangDir, ".env"));
	const port = String(process.env.MUSANG_PORT || musangEnv.MUSE2API_PORT || "18610");
	const baseUrl = `http://127.0.0.1:${port}`;
	const healthUrl = `${baseUrl}/healthz`;
	const apiKey = process.env.MUSE2API_KEY || musangEnv.MUSE2API_KEY || "";

	const alreadyRunning = await isHealthOk(healthUrl);

	if (dryRun) {
		console.log(`[dev:with-musang] musangDir=${musangDir}`);
		console.log(`[dev:with-musang] pythonBin=${pythonBin}`);
		console.log(`[dev:with-musang] baseUrl=${baseUrl}`);
		console.log(`[dev:with-musang] apiKeyPresent=${apiKey.length > 0}`);
		console.log(`[dev:with-musang] musangAlreadyRunning=${alreadyRunning}`);
		return;
	}

	const children = [];
	let shuttingDown = false;

	const shutdown = (exitCode = 0) => {
		if (shuttingDown) return;
		shuttingDown = true;
		for (const child of children) {
			if (!child.killed) {
				try {
					child.kill("SIGTERM");
				} catch {
					// Ignore already-exited processes
				}
			}
		}
		process.exit(exitCode);
	};

	process.on("SIGINT", () => shutdown(0));
	process.on("SIGTERM", () => shutdown(0));

	if (alreadyRunning) {
		console.log(`[dev:with-musang] MusangAPI sudah berjalan di ${baseUrl}, langsung membuka Vetta Desktop...`);
	} else {
		console.log(`[dev:with-musang] Menyalakan MusangAPI di ${baseUrl}...`);
		const musangProc = spawn(
			pythonBin,
			["-m", "uvicorn", "app:app", "--host", "127.0.0.1", "--port", port],
			{
				cwd: musangDir,
				stdio: "inherit",
				windowsHide: false,
			},
		);
		children.push(musangProc);
		musangProc.on("exit", (code) => {
			if (!shuttingDown) {
				console.error(`[dev:with-musang] MusangAPI berhenti (code=${code ?? 0}).`);
				shutdown(code ?? 1);
			}
		});
	}

	console.log("[dev:with-musang] Menyalakan Vetta Desktop...");
	const desktopProc = spawn("bun", ["run", "--cwd", "apps/desktop", "dev"], {
		cwd: repoRoot,
		stdio: "inherit",
		shell: process.platform === "win32",
		env: {
			...process.env,
			MUSANG_BASE_URL: baseUrl,
			...(apiKey ? { MUSE2API_KEY: apiKey } : {}),
		},
	});
	children.push(desktopProc);
	desktopProc.on("exit", (code) => {
		shutdown(code ?? 0);
	});
}

main().catch((err) => {
	console.error("[dev:with-musang] Fatal error:", err);
	process.exit(1);
});
