import type { IpcRenderer } from "electron";
import type { DesktopApi } from "../api.js";

export function createConnectorsApi(ipc: IpcRenderer): Pick<DesktopApi, "connectors"> {
	return {
		connectors: {
			list: () => ipc.invoke("vetta:connectors:list"),
			connect: (id, token, accountLabel) => ipc.invoke("vetta:connectors:connect", id, token, accountLabel),
			oauthStart: (id, credentials) => ipc.invoke("vetta:connectors:oauth-start", id, credentials),
			test: (id) => ipc.invoke("vetta:connectors:test", id),
			disconnect: (id) => ipc.invoke("vetta:connectors:disconnect", id),
			localMcpStatus: () => ipc.invoke("vetta:connectors:local-mcp-status"),
			localMcpStart: (port) => ipc.invoke("vetta:connectors:local-mcp-start", port),
			localMcpStop: () => ipc.invoke("vetta:connectors:local-mcp-stop"),
			computerUseStatus: () => ipc.invoke("vetta:connectors:computer-use-status"),
			computerUseSetEnabled: (enabled) => ipc.invoke("vetta:connectors:computer-use-set-enabled", enabled),
			brandKitGet: () => ipc.invoke("vetta:connectors:brand-kit-get"),
			brandKitSave: (input) => ipc.invoke("vetta:connectors:brand-kit-save", input),
			publishGist: (content, title) => ipc.invoke("vetta:connectors:publish-gist", content, title),
		},
	};
}
