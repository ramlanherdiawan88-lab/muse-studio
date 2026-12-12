import { BrowserWindow, ipcMain, type WebContents } from "electron";
import { type ConnectorOAuthCredentialsInput, isConnectorId } from "../../shared/connectors.js";
import { type BrandKitInput, readBrandKit, saveBrandKit } from "../brand-kit/brand-kit-service.js";
import { getComputerUseStatus, setComputerUseEnabled } from "../computer-use/computer-use-service.js";
import { executeLocalConnectorRequest } from "../connectors/connector-bridge.js";
import {
	connectConnector,
	disconnectConnector,
	listConnectors,
	startConnectorOAuth,
	testConnector,
} from "../connectors/connector-service.js";
import { getLocalMcpServerStatus, startLocalMcpServer, stopLocalMcpServer } from "../mcp/local-mcp-server.js";

const CHANNELS = [
	"vetta:connectors:list",
	"vetta:connectors:connect",
	"vetta:connectors:oauth-start",
	"vetta:connectors:test",
	"vetta:connectors:disconnect",
	"vetta:connectors:local-mcp-status",
	"vetta:connectors:local-mcp-start",
	"vetta:connectors:local-mcp-stop",
	"vetta:connectors:computer-use-status",
	"vetta:connectors:computer-use-set-enabled",
	"vetta:connectors:brand-kit-get",
	"vetta:connectors:brand-kit-save",
	"vetta:connectors:publish-gist",
] as const;

export function registerConnectorsIpc(webContents?: WebContents): () => void {
	void startLocalMcpServer().catch(() => undefined);
	ipcMain.handle("vetta:connectors:list", () => listConnectors());
	ipcMain.handle("vetta:connectors:connect", (_event, id: unknown, token: unknown, accountLabel?: unknown) => {
		if (!isConnectorId(id)) {
			return { ok: false, error: "Invalid connector id" };
		}
		if (typeof token !== "string") {
			return { ok: false, error: "Invalid token" };
		}
		return connectConnector(id, token, {
			accountLabel: typeof accountLabel === "string" ? accountLabel : undefined,
		});
	});
	ipcMain.handle("vetta:connectors:oauth-start", (_event, id: unknown, rawCredentials: unknown) => {
		if (!isConnectorId(id)) {
			return { ok: false, error: "Invalid connector id" };
		}
		const creds = (rawCredentials ?? {}) as Partial<ConnectorOAuthCredentialsInput>;
		if (typeof creds.clientId !== "string" || !creds.clientId.trim()) {
			return { ok: false, error: "Client ID wajib diisi." };
		}
		const parentWindow = webContents ? BrowserWindow.fromWebContents(webContents) : null;
		return startConnectorOAuth(
			id,
			{
				clientId: creds.clientId,
				clientSecret: typeof creds.clientSecret === "string" ? creds.clientSecret : undefined,
			},
			parentWindow,
		);
	});
	ipcMain.handle("vetta:connectors:test", (_event, id: unknown) => {
		if (!isConnectorId(id)) {
			return { ok: false, error: "Invalid connector id" };
		}
		return testConnector(id);
	});
	ipcMain.handle("vetta:connectors:disconnect", (_event, id: unknown) => {
		if (!isConnectorId(id)) {
			return { ok: false, error: "Invalid connector id" };
		}
		return disconnectConnector(id);
	});
	ipcMain.handle("vetta:connectors:local-mcp-status", () => getLocalMcpServerStatus());
	ipcMain.handle("vetta:connectors:local-mcp-start", (_event, port?: unknown) => {
		const validPort =
			typeof port === "number" && Number.isInteger(port) && port > 0 && port <= 65535 ? port : undefined;
		return startLocalMcpServer(validPort);
	});
	ipcMain.handle("vetta:connectors:local-mcp-stop", () => stopLocalMcpServer());
	ipcMain.handle("vetta:connectors:computer-use-status", () => getComputerUseStatus());
	ipcMain.handle("vetta:connectors:computer-use-set-enabled", (_event, enabled: unknown) =>
		setComputerUseEnabled(Boolean(enabled)),
	);
	ipcMain.handle("vetta:connectors:brand-kit-get", () => readBrandKit());
	ipcMain.handle("vetta:connectors:brand-kit-save", (_event, rawInput: unknown) => {
		const input = (rawInput && typeof rawInput === "object" ? rawInput : {}) as BrandKitInput;
		return saveBrandKit(input);
	});
	ipcMain.handle("vetta:connectors:publish-gist", (_event, rawContent: unknown, rawTitle?: unknown) => {
		const content = typeof rawContent === "string" ? rawContent : "";
		if (!content.trim()) {
			return { ok: false, connectorId: "github", error: "Draft content is empty." };
		}
		const filename =
			typeof rawTitle === "string" && rawTitle.trim()
				? `${rawTitle.trim().replace(/[^\w.-]+/g, "-")}.md`
				: "muse-draft.md";
		return executeLocalConnectorRequest({
			connectorId: "github",
			method: "POST",
			path: "/gists",
			body: {
				description: "Created from Muse Studio",
				public: false,
				files: { [filename]: { content } },
			},
		});
	});

	return () => {
		for (const channel of CHANNELS) {
			ipcMain.removeHandler(channel);
		}
	};
}
