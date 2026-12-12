import type { IpcRenderer } from "electron";
import type { DesktopApi } from "../api.js";

export function createMusangApi(ipc: IpcRenderer): Pick<DesktopApi, "musang"> {
	return {
		musang: {
			status: () => ipc.invoke("vetta:musang:status"),
			login: (label) => ipc.invoke("vetta:musang:login", label),
			testAccount: (accountId) => ipc.invoke("vetta:musang:test-account", accountId),
			deleteAccount: (accountId) => ipc.invoke("vetta:musang:delete-account", accountId),
			setAccountProxy: (accountId, proxyUrl) => ipc.invoke("vetta:musang:set-account-proxy", accountId, proxyUrl),
			testAccountProxy: (accountId, proxyUrl) => ipc.invoke("vetta:musang:test-account-proxy", accountId, proxyUrl),
			connectionDefaults: () => ipc.invoke("vetta:musang:connection-defaults"),
			tunnelStatus: () => ipc.invoke("vetta:musang:tunnel-status"),
			tunnelStart: (config) => ipc.invoke("vetta:musang:tunnel-start", config),
			tunnelStop: () => ipc.invoke("vetta:musang:tunnel-stop"),
			mediaList: () => ipc.invoke("vetta:musang:media-list"),
			saveMediaToFolder: (name, defaultDir) => ipc.invoke("vetta:musang:save-media", name, defaultDir),
			saveCodeFile: (request) => ipc.invoke("vetta:musang:save-code-file", request),
			startLivePreview: (defaultDir, forcePick) => ipc.invoke("vetta:musang:preview-start", defaultDir, forcePick),
			stopLivePreview: () => ipc.invoke("vetta:musang:preview-stop"),
			browserStart: (task) => ipc.invoke("vetta:musang:browser-start", task),
			browserLiveStatus: () => ipc.invoke("vetta:musang:browser-live"),
			mihomoStatus: () => ipc.invoke("vetta:musang:mihomo-status"),
			mihomoStart: (request) => ipc.invoke("vetta:musang:mihomo-start", request),
			mihomoStop: () => ipc.invoke("vetta:musang:mihomo-stop"),
			mihomoSelectNode: (groupName, nodeName) => ipc.invoke("vetta:musang:mihomo-select-node", groupName, nodeName),
			mihomoTestNode: (nodeName) => ipc.invoke("vetta:musang:mihomo-test-node", nodeName),
		},
	};
}
