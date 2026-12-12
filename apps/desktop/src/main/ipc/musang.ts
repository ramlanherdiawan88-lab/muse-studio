import { BrowserWindow, ipcMain, type WebContents } from "electron";
import type { MusangMihomoStartRequest, MusangSaveCodeRequest, MusangSshTunnelConfig } from "../../shared/musang.js";
import {
	deleteMusangAccount,
	fetchMusangBrowserLiveStatus,
	fetchMusangMediaList,
	fetchMusangPoolStatus,
	getMusangConnectionDefaults,
	loginMusangAccountInWindow,
	saveCodeSnippetToFile,
	saveMusangAccountProxy,
	saveMusangMediaToFolder,
	startMusangBrowserTask,
	testMusangAccount,
	testMusangAccountProxy,
} from "../musang/musang-account-service.js";
import {
	getMihomoStatus,
	selectMihomoNode,
	startMihomo,
	stopMihomo,
	testMihomoNodeDelay,
} from "../musang/musang-mihomo-service.js";
import { startMuseLivePreview, stopMuseLivePreview } from "../musang/musang-preview-server.js";
import { getSshTunnelStatus, startMusangSshTunnel, stopMusangSshTunnel } from "../musang/musang-tunnel-service.js";

const CHANNELS = [
	"vetta:musang:status",
	"vetta:musang:login",
	"vetta:musang:test-account",
	"vetta:musang:delete-account",
	"vetta:musang:set-account-proxy",
	"vetta:musang:test-account-proxy",
	"vetta:musang:connection-defaults",
	"vetta:musang:tunnel-status",
	"vetta:musang:tunnel-start",
	"vetta:musang:tunnel-stop",
	"vetta:musang:media-list",
	"vetta:musang:save-media",
	"vetta:musang:save-code-file",
	"vetta:musang:preview-start",
	"vetta:musang:preview-stop",
	"vetta:musang:browser-start",
	"vetta:musang:browser-live",
	"vetta:musang:mihomo-status",
	"vetta:musang:mihomo-start",
	"vetta:musang:mihomo-stop",
	"vetta:musang:mihomo-select-node",
	"vetta:musang:mihomo-test-node",
] as const;

export function registerMusangIpc(webContents: WebContents): () => void {
	ipcMain.handle("vetta:musang:status", () => fetchMusangPoolStatus());
	ipcMain.handle("vetta:musang:login", (_event, label?: unknown) => {
		const parentWindow = BrowserWindow.fromWebContents(webContents);
		const safeLabel = typeof label === "string" ? label : undefined;
		return loginMusangAccountInWindow(parentWindow, safeLabel);
	});
	ipcMain.handle("vetta:musang:test-account", (_event, accountId: unknown) => {
		if (typeof accountId !== "string" || accountId.trim().length === 0) {
			return { ok: false, error: "Invalid account id" };
		}
		return testMusangAccount(accountId.trim());
	});
	ipcMain.handle("vetta:musang:delete-account", (_event, accountId: unknown) => {
		if (typeof accountId !== "string" || accountId.trim().length === 0) {
			return { ok: false, error: "Invalid account id" };
		}
		return deleteMusangAccount(accountId.trim());
	});
	ipcMain.handle("vetta:musang:set-account-proxy", (_event, accountId: unknown, proxyUrl: unknown) => {
		if (typeof accountId !== "string" || accountId.trim().length === 0) {
			return { ok: false, error: "Invalid account id" };
		}
		if (typeof proxyUrl !== "string") {
			return { ok: false, error: "Invalid proxy URL" };
		}
		return saveMusangAccountProxy(accountId.trim(), proxyUrl);
	});
	ipcMain.handle("vetta:musang:test-account-proxy", (_event, accountId: unknown, proxyUrl?: unknown) => {
		if (typeof accountId !== "string" || accountId.trim().length === 0) {
			return { ok: false, error: "Invalid account id" };
		}
		const safeProxyUrl = typeof proxyUrl === "string" ? proxyUrl : undefined;
		return testMusangAccountProxy(accountId.trim(), safeProxyUrl);
	});
	ipcMain.handle("vetta:musang:connection-defaults", () => getMusangConnectionDefaults());
	ipcMain.handle("vetta:musang:tunnel-status", () => getSshTunnelStatus());
	ipcMain.handle("vetta:musang:tunnel-start", (_event, rawConfig: unknown) => {
		const cfg = (rawConfig ?? {}) as Partial<MusangSshTunnelConfig>;
		return startMusangSshTunnel({
			target: typeof cfg.target === "string" ? cfg.target : "",
			localPort: typeof cfg.localPort === "number" ? cfg.localPort : 1080,
			sshPort: typeof cfg.sshPort === "number" ? cfg.sshPort : 22,
		});
	});
	ipcMain.handle("vetta:musang:tunnel-stop", () => stopMusangSshTunnel());
	ipcMain.handle("vetta:musang:media-list", () => fetchMusangMediaList());
	ipcMain.handle("vetta:musang:save-media", (_event, name: unknown, defaultDir?: unknown) => {
		if (typeof name !== "string" || name.trim().length === 0) {
			return { ok: false, error: "Invalid media name" };
		}
		const parentWindow = BrowserWindow.fromWebContents(webContents);
		const safeDir = typeof defaultDir === "string" ? defaultDir : undefined;
		return saveMusangMediaToFolder(parentWindow, name.trim(), safeDir);
	});
	ipcMain.handle("vetta:musang:save-code-file", (_event, rawReq: unknown) => {
		const req = (rawReq ?? {}) as Partial<MusangSaveCodeRequest>;
		if (typeof req.code !== "string") {
			return { ok: false, error: "Invalid code payload" };
		}
		const parentWindow = BrowserWindow.fromWebContents(webContents);
		return saveCodeSnippetToFile(parentWindow, {
			code: req.code,
			language: typeof req.language === "string" ? req.language : undefined,
			defaultDir: typeof req.defaultDir === "string" ? req.defaultDir : undefined,
		});
	});
	ipcMain.handle("vetta:musang:preview-start", (_event, defaultDir?: unknown, forcePick?: unknown) => {
		const parentWindow = BrowserWindow.fromWebContents(webContents);
		const safeDir = typeof defaultDir === "string" ? defaultDir : undefined;
		return startMuseLivePreview(parentWindow, safeDir, forcePick === true);
	});
	ipcMain.handle("vetta:musang:preview-stop", () => stopMuseLivePreview());
	ipcMain.handle("vetta:musang:browser-start", (_event, task: unknown) => {
		if (typeof task !== "string" || task.trim().length === 0) {
			return { ok: false, error: "Task is required" };
		}
		return startMusangBrowserTask(task.trim());
	});
	ipcMain.handle("vetta:musang:browser-live", () => fetchMusangBrowserLiveStatus());
	ipcMain.handle("vetta:musang:mihomo-status", () => getMihomoStatus());
	ipcMain.handle("vetta:musang:mihomo-start", (_event, rawReq: unknown) => {
		const req = (rawReq ?? {}) as Partial<MusangMihomoStartRequest>;
		return startMihomo({
			subscriptionUrl: typeof req.subscriptionUrl === "string" ? req.subscriptionUrl : undefined,
			configYaml: typeof req.configYaml === "string" ? req.configYaml : undefined,
		});
	});
	ipcMain.handle("vetta:musang:mihomo-stop", () => stopMihomo());
	ipcMain.handle("vetta:musang:mihomo-select-node", (_event, groupName: unknown, nodeName: unknown) => {
		if (typeof groupName !== "string" || typeof nodeName !== "string") {
			return { ok: false, error: "Invalid group or node name" };
		}
		return selectMihomoNode(groupName, nodeName);
	});
	ipcMain.handle("vetta:musang:mihomo-test-node", (_event, nodeName: unknown) => {
		if (typeof nodeName !== "string" || !nodeName.trim()) {
			return { ok: false, error: "Invalid node name" };
		}
		return testMihomoNodeDelay(nodeName);
	});

	return () => {
		stopMusangSshTunnel();
		void stopMihomo();
		void stopMuseLivePreview();
		for (const channel of CHANNELS) {
			ipcMain.removeHandler(channel);
		}
	};
}
