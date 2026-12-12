import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import type {
	MusangMihomoActionResult,
	MusangMihomoDelayResult,
	MusangMihomoGroup,
	MusangMihomoStartRequest,
	MusangMihomoStatus,
} from "../../shared/musang.js";

const MIHOMO_MIXED_PORT = 7890;
const MIHOMO_CONTROLLER_PORT = 9090;
const MIHOMO_CONTROLLER_URL = `http://127.0.0.1:${MIHOMO_CONTROLLER_PORT}`;
const MIHOMO_PROXY_URL = `http://127.0.0.1:${MIHOMO_MIXED_PORT}`;

let activeProc: ChildProcess | null = null;
let lastError: string | undefined;

export function resolveMihomoBinaryPath(): string | null {
	const binaryName = process.platform === "win32" ? "mihomo.exe" : "mihomo";
	const candidates = [
		app.isPackaged
			? path.join(process.resourcesPath, "mihomo", binaryName)
			: path.join(process.cwd(), "resources", "mihomo", binaryName),
		path.join(process.cwd(), "apps", "desktop", "resources", "mihomo", binaryName),
	];
	for (const candidate of candidates) {
		if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
			return candidate;
		}
	}
	return null;
}

function getMihomoDataDir(): string {
	return path.join(app.getPath("userData"), "mihomo");
}

/**
 * Ensures mixed-port (7890) and external-controller (127.0.0.1:9090) are present in Clash YAML.
 */
export function normalizeMihomoYaml(rawYaml: string): string {
	let text = rawYaml.replace(/\r\n/g, "\n");
	if (/^mixed-port\s*:/m.test(text)) {
		text = text.replace(/^mixed-port\s*:.*$/m, `mixed-port: ${MIHOMO_MIXED_PORT}`);
	} else {
		text = `mixed-port: ${MIHOMO_MIXED_PORT}\n${text}`;
	}
	if (/^external-controller\s*:/m.test(text)) {
		text = text.replace(/^external-controller\s*:.*$/m, `external-controller: 127.0.0.1:${MIHOMO_CONTROLLER_PORT}`);
	} else {
		text = `external-controller: 127.0.0.1:${MIHOMO_CONTROLLER_PORT}\n${text}`;
	}
	if (/^secret\s*:/m.test(text)) {
		text = text.replace(/^secret\s*:.*$/m, `secret: ""`);
	}
	return text;
}

async function fetchMihomoGroups(): Promise<MusangMihomoGroup[]> {
	try {
		const res = await fetch(`${MIHOMO_CONTROLLER_URL}/proxies`, { signal: AbortSignal.timeout(2000) });
		if (!res.ok) return [];
		const data = (await res.json()) as {
			proxies?: Record<string, { type?: string; now?: string; all?: string[] }>;
		};
		const proxies = data.proxies ?? {};
		const groups: MusangMihomoGroup[] = [];
		for (const [name, info] of Object.entries(proxies)) {
			if (!info || !Array.isArray(info.all) || info.all.length === 0) continue;
			if (name === "GLOBAL" && groups.length > 0) continue;
			if (info.type === "Selector" || info.type === "URLTest" || info.type === "Fallback") {
				groups.push({
					name,
					type: info.type,
					now: info.now ?? info.all[0] ?? "",
					all: info.all,
				});
			}
		}
		return groups;
	} catch {
		return [];
	}
}

async function isControllerReachable(): Promise<boolean> {
	try {
		const res = await fetch(`${MIHOMO_CONTROLLER_URL}/version`, { signal: AbortSignal.timeout(1200) });
		return res.ok;
	} catch {
		return false;
	}
}

export async function getMihomoStatus(): Promise<MusangMihomoStatus> {
	const binPath = resolveMihomoBinaryPath();
	const processAlive = Boolean(activeProc && !activeProc.killed && activeProc.exitCode === null);
	const reachable = processAlive ? await isControllerReachable() : await isControllerReachable();
	const groups = reachable ? await fetchMihomoGroups() : [];
	return {
		installed: Boolean(binPath),
		running: processAlive || reachable,
		pid: activeProc?.pid,
		proxyUrl: MIHOMO_PROXY_URL,
		controllerUrl: MIHOMO_CONTROLLER_URL,
		groups,
		lastError,
	};
}

export async function stopMihomo(): Promise<MusangMihomoActionResult> {
	lastError = undefined;
	if (activeProc && !activeProc.killed && activeProc.exitCode === null) {
		try {
			activeProc.kill();
		} catch {
			// ignore kill failure
		}
	}
	activeProc = null;
	return { ok: true, status: await getMihomoStatus() };
}

export async function startMihomo(request: MusangMihomoStartRequest): Promise<MusangMihomoActionResult> {
	lastError = undefined;
	const binPath = resolveMihomoBinaryPath();
	if (!binPath) {
		lastError = "mihomo binary not found in resources/mihomo";
		return { ok: false, status: await getMihomoStatus(), error: lastError };
	}

	const dataDir = getMihomoDataDir();
	await fs.promises.mkdir(dataDir, { recursive: true });
	const configFile = path.join(dataDir, "config.yaml");

	const subUrl = request.subscriptionUrl?.trim();
	const rawYaml = request.configYaml?.trim();

	if (subUrl) {
		try {
			const res = await fetch(subUrl, {
				headers: { "User-Agent": "FlClash/1.0 clash-verge/v1.7.7" },
				signal: AbortSignal.timeout(15000),
			});
			if (!res.ok) {
				lastError = `Subscription HTTP ${res.status}`;
				return { ok: false, status: await getMihomoStatus(), error: lastError };
			}
			const fetchedText = await res.text();
			if (!fetchedText.includes("proxies:") && !fetchedText.includes("proxy-groups:")) {
				lastError = "Subscription did not return a valid Clash YAML config";
				return { ok: false, status: await getMihomoStatus(), error: lastError };
			}
			await fs.promises.writeFile(configFile, normalizeMihomoYaml(fetchedText), "utf8");
		} catch (err) {
			lastError = err instanceof Error ? err.message : String(err);
			return { ok: false, status: await getMihomoStatus(), error: lastError };
		}
	} else if (rawYaml) {
		await fs.promises.writeFile(configFile, normalizeMihomoYaml(rawYaml), "utf8");
	} else if (!fs.existsSync(configFile)) {
		lastError = "Provide a Subscription URL or Clash YAML config first";
		return { ok: false, status: await getMihomoStatus(), error: lastError };
	}

	await stopMihomo();

	try {
		const child = spawn(binPath, ["-d", dataDir, "-f", configFile], {
			stdio: ["ignore", "pipe", "pipe"],
			windowsHide: true,
		});
		activeProc = child;

		child.stderr?.on("data", (chunk: Buffer) => {
			const line = chunk.toString("utf8").trim();
			if (line) lastError = line.slice(0, 240);
		});
		child.on("exit", (code) => {
			if (activeProc === child) {
				activeProc = null;
			}
			if (code && code !== 0 && !lastError) {
				lastError = `mihomo exited with code ${code}`;
			}
		});

		for (let i = 0; i < 15; i++) {
			if (await isControllerReachable()) {
				lastError = undefined;
				return { ok: true, status: await getMihomoStatus() };
			}
			if (child.exitCode !== null) {
				break;
			}
			await new Promise((r) => setTimeout(r, 250));
		}

		const status = await getMihomoStatus();
		return {
			ok: status.running,
			status,
			...(status.running ? {} : { error: lastError || "mihomo controller did not respond in time" }),
		};
	} catch (err) {
		lastError = err instanceof Error ? err.message : String(err);
		return { ok: false, status: await getMihomoStatus(), error: lastError };
	}
}

export async function selectMihomoNode(groupName: string, nodeName: string): Promise<MusangMihomoActionResult> {
	try {
		const res = await fetch(`${MIHOMO_CONTROLLER_URL}/proxies/${encodeURIComponent(groupName)}`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ name: nodeName }),
		});
		if (!res.ok) {
			return { ok: false, status: await getMihomoStatus(), error: `Mihomo HTTP ${res.status}` };
		}
		return { ok: true, status: await getMihomoStatus() };
	} catch (err) {
		return {
			ok: false,
			status: await getMihomoStatus(),
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

export async function testMihomoNodeDelay(nodeName: string): Promise<MusangMihomoDelayResult> {
	try {
		const url = `${MIHOMO_CONTROLLER_URL}/proxies/${encodeURIComponent(nodeName)}/delay?timeout=5000&url=${encodeURIComponent("http://www.gstatic.com/generate_204")}`;
		const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
		if (!res.ok) {
			return { ok: false, error: `Timeout / HTTP ${res.status}` };
		}
		const data = (await res.json()) as { delay?: number };
		return { ok: true, delayMs: Number(data.delay ?? 0) };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}
