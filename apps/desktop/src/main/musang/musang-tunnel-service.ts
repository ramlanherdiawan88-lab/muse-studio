import { type ChildProcess, spawn } from "node:child_process";
import type { MusangSshTunnelActionResult, MusangSshTunnelConfig, MusangSshTunnelStatus } from "../../shared/musang.js";

let tunnelProc: ChildProcess | null = null;
let tunnelTarget: string | undefined;
let tunnelLocalPort: number | undefined;
let tunnelLastError: string | undefined;

export function buildSshTunnelArgs(config: MusangSshTunnelConfig): string[] {
	const sshPort = config.sshPort && config.sshPort > 0 ? config.sshPort : 22;
	return [
		"-N",
		"-D",
		`127.0.0.1:${config.localPort}`,
		"-p",
		String(sshPort),
		"-o",
		"ExitOnForwardFailure=yes",
		"-o",
		"ServerAliveInterval=30",
		"-o",
		"BatchMode=yes",
		config.target.trim(),
	];
}

export function validateSshTunnelConfig(config: MusangSshTunnelConfig): string | null {
	const target = config.target.trim();
	if (!target || /\s/.test(target) || target.startsWith("-")) {
		return "Target SSH tidak valid. Contoh: root@203.0.113.10";
	}
	if (!Number.isInteger(config.localPort) || config.localPort < 1024 || config.localPort > 65535) {
		return "Local SOCKS5 port harus antara 1024 dan 65535.";
	}
	if (
		config.sshPort !== undefined &&
		(!Number.isInteger(config.sshPort) || config.sshPort < 1 || config.sshPort > 65535)
	) {
		return "SSH port harus antara 1 dan 65535.";
	}
	return null;
}

export function getSshTunnelStatus(): MusangSshTunnelStatus {
	const running = Boolean(tunnelProc && !tunnelProc.killed && tunnelProc.exitCode === null);
	return {
		running,
		...(running && tunnelProc?.pid ? { pid: tunnelProc.pid } : {}),
		...(tunnelTarget ? { target: tunnelTarget } : {}),
		...(tunnelLocalPort ? { localPort: tunnelLocalPort, proxyUrl: `socks5://127.0.0.1:${tunnelLocalPort}` } : {}),
		...(tunnelLastError ? { lastError: tunnelLastError } : {}),
	};
}

export function stopMusangSshTunnel(): MusangSshTunnelActionResult {
	if (tunnelProc && !tunnelProc.killed) {
		try {
			tunnelProc.kill("SIGTERM");
		} catch {
			// Ignore already-terminated process
		}
	}
	tunnelProc = null;
	tunnelLastError = undefined;
	return { ok: true, status: getSshTunnelStatus() };
}

export async function startMusangSshTunnel(config: MusangSshTunnelConfig): Promise<MusangSshTunnelActionResult> {
	const validationError = validateSshTunnelConfig(config);
	if (validationError) {
		return { ok: false, status: getSshTunnelStatus(), error: validationError };
	}

	stopMusangSshTunnel();

	const args = buildSshTunnelArgs(config);
	const child = spawn("ssh", args, {
		stdio: ["ignore", "ignore", "pipe"],
		windowsHide: true,
	});

	tunnelProc = child;
	tunnelTarget = config.target.trim();
	tunnelLocalPort = config.localPort;
	tunnelLastError = undefined;

	let stderrTail = "";
	child.stderr?.on("data", (chunk: Buffer) => {
		stderrTail = `${stderrTail}${chunk.toString("utf8")}`.slice(-400);
	});

	return await new Promise<MusangSshTunnelActionResult>((resolve) => {
		let settled = false;
		const readyTimer = setTimeout(() => {
			if (settled) return;
			settled = true;
			resolve({ ok: true, status: getSshTunnelStatus() });
		}, 900);

		child.once("error", (err) => {
			clearTimeout(readyTimer);
			tunnelProc = null;
			tunnelLastError = err.message;
			if (!settled) {
				settled = true;
				resolve({ ok: false, status: getSshTunnelStatus(), error: `Gagal menjalankan ssh: ${err.message}` });
			}
		});

		child.once("exit", (code) => {
			clearTimeout(readyTimer);
			if (tunnelProc === child) {
				tunnelProc = null;
			}
			const detail = stderrTail.trim() || `ssh berhenti dengan kode ${code ?? 1}`;
			tunnelLastError = detail;
			if (!settled) {
				settled = true;
				resolve({ ok: false, status: getSshTunnelStatus(), error: detail });
			}
		});
	});
}
