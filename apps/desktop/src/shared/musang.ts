/**
 * Shared types for MusangAPI (GemuseAPI) multi-account integration in Desktop.
 */

export interface MusangAccountProxyInfo {
	server: string;
	username?: string;
	hasPassword?: boolean;
}

export interface MusangAccountInfo {
	id: string;
	label: string;
	status: string;
	enabled: boolean;
	busy: boolean;
	cookieCount?: number;
	expiresAt?: string | number | null;
	lastError?: string | null;
	proxy?: MusangAccountProxyInfo | null;
	proxyExitIp?: string | null;
}

export interface MusangPoolStatus {
	reachable: boolean;
	baseUrl: string;
	apiKeyConfigured: boolean;
	accounts: MusangAccountInfo[];
	accountsReady: number;
	accountsTotal: number;
	error?: string;
}

export interface MusangLoginResult {
	ok: boolean;
	cancelled?: boolean;
	account?: {
		id: string;
		label: string;
		cookieCount: number;
	};
	warning?: string;
	error?: string;
}

export interface MusangTestAccountResult {
	ok: boolean;
	message?: string;
	error?: string;
}

export interface MusangProxyTestResult {
	ok: boolean;
	exitIp?: string | null;
	proxyReachable?: boolean;
	sessionOk?: boolean | null;
	message?: string;
	error?: string;
}

export interface MusangSaveProxyResult {
	ok: boolean;
	error?: string;
}

export interface MusangConnectionDefaults {
	providerName: string;
	baseUrl: string;
	apiKey: string;
}

export interface MusangSshTunnelConfig {
	target: string;
	sshPort?: number;
	localPort: number;
}

export interface MusangSshTunnelStatus {
	running: boolean;
	pid?: number;
	target?: string;
	localPort?: number;
	proxyUrl?: string;
	lastError?: string;
}

export interface MusangSshTunnelActionResult {
	ok: boolean;
	status: MusangSshTunnelStatus;
	error?: string;
}

export interface MusangMediaItem {
	name: string;
	url: string;
	bytes: number;
	prompt?: string | null;
	mtime: number;
	kind: "image" | "video";
	thumbnailUrl?: string | null;
}

export interface MusangMediaListResult {
	ok: boolean;
	items: MusangMediaItem[];
	error?: string;
}

export interface MusangSaveFileResult {
	ok: boolean;
	cancelled?: boolean;
	filePath?: string;
	error?: string;
}

export interface MusangSaveCodeRequest {
	code: string;
	language?: string;
	defaultDir?: string;
}

export interface MusangLivePreviewStartResult {
	ok: boolean;
	cancelled?: boolean;
	url?: string;
	entryFile?: string;
	rootDir?: string;
	error?: string;
}

export interface MusangBrowserLiveStatus {
	ok: boolean;
	running: boolean;
	task: string;
	step: number;
	url: string;
	result: string;
	urls: string[];
	screenshotUrl?: string | null;
	error?: string | null;
}

export interface MusangMihomoGroup {
	name: string;
	type: string;
	now: string;
	all: string[];
}

export interface MusangMihomoStatus {
	installed: boolean;
	running: boolean;
	pid?: number;
	proxyUrl: string;
	controllerUrl: string;
	groups: MusangMihomoGroup[];
	lastError?: string;
}

export interface MusangMihomoStartRequest {
	subscriptionUrl?: string;
	configYaml?: string;
}

export interface MusangMihomoActionResult {
	ok: boolean;
	status: MusangMihomoStatus;
	error?: string;
}

export interface MusangMihomoDelayResult {
	ok: boolean;
	delayMs?: number;
	error?: string;
}
