import type {
	ConnectorActionResult,
	ConnectorId,
	ConnectorOAuthCredentialsInput,
	ConnectorStatus,
} from "../../shared/connectors.js";

export type {
	ConnectorActionResult,
	ConnectorDescriptor,
	ConnectorId,
	ConnectorOAuthCredentialsInput,
	ConnectorStatus,
} from "../../shared/connectors.js";

export interface LocalMcpServerStatus {
	readonly running: boolean;
	readonly port: number;
	readonly endpointUrl: string;
	readonly healthUrl: string;
	readonly toolCount: number;
	readonly lastError?: string;
}

export interface ComputerUseStatus {
	readonly enabled: boolean;
	readonly supported: boolean;
	readonly platform: string;
}

export interface BrandKitConfig {
	readonly enabled: boolean;
	readonly brandName: string;
	readonly tone: string;
	readonly audience: string;
	readonly palette: string;
	readonly hashtagsOrCta: string;
	readonly updatedAt: number;
}

export type BrandKitInput = Partial<Omit<BrandKitConfig, "updatedAt">>;

export interface PublishGistResult {
	readonly ok: boolean;
	readonly status?: number;
	readonly data?: { html_url?: string };
	readonly error?: string;
}

export interface DesktopConnectorsApi {
	list(): Promise<ConnectorStatus[]>;
	connect(id: ConnectorId, token: string, accountLabel?: string): Promise<ConnectorActionResult>;
	oauthStart(id: ConnectorId, credentials: ConnectorOAuthCredentialsInput): Promise<ConnectorActionResult>;
	test(id: ConnectorId): Promise<ConnectorActionResult>;
	disconnect(id: ConnectorId): Promise<ConnectorActionResult>;
	localMcpStatus(): Promise<LocalMcpServerStatus>;
	localMcpStart(port?: number): Promise<LocalMcpServerStatus>;
	localMcpStop(): Promise<LocalMcpServerStatus>;
	computerUseStatus(): Promise<ComputerUseStatus>;
	computerUseSetEnabled(enabled: boolean): Promise<ComputerUseStatus>;
	brandKitGet(): Promise<BrandKitConfig>;
	brandKitSave(input: BrandKitInput): Promise<BrandKitConfig>;
	publishGist(content: string, title?: string): Promise<PublishGistResult>;
}
