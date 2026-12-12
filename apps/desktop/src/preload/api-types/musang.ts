import type {
	MusangBrowserLiveStatus,
	MusangConnectionDefaults,
	MusangLivePreviewStartResult,
	MusangLoginResult,
	MusangMediaListResult,
	MusangMihomoActionResult,
	MusangMihomoDelayResult,
	MusangMihomoStartRequest,
	MusangMihomoStatus,
	MusangPoolStatus,
	MusangProxyTestResult,
	MusangSaveCodeRequest,
	MusangSaveFileResult,
	MusangSaveProxyResult,
	MusangSshTunnelActionResult,
	MusangSshTunnelConfig,
	MusangSshTunnelStatus,
	MusangTestAccountResult,
} from "../../shared/musang.js";

export type {
	MusangAccountInfo,
	MusangAccountProxyInfo,
	MusangBrowserLiveStatus,
	MusangConnectionDefaults,
	MusangLivePreviewStartResult,
	MusangLoginResult,
	MusangMediaItem,
	MusangMediaListResult,
	MusangMihomoActionResult,
	MusangMihomoDelayResult,
	MusangMihomoGroup,
	MusangMihomoStartRequest,
	MusangMihomoStatus,
	MusangPoolStatus,
	MusangProxyTestResult,
	MusangSaveCodeRequest,
	MusangSaveFileResult,
	MusangSaveProxyResult,
	MusangSshTunnelActionResult,
	MusangSshTunnelConfig,
	MusangSshTunnelStatus,
	MusangTestAccountResult,
} from "../../shared/musang.js";

export interface DesktopMusangApi {
	status(): Promise<MusangPoolStatus>;
	login(label?: string): Promise<MusangLoginResult>;
	testAccount(accountId: string): Promise<MusangTestAccountResult>;
	deleteAccount(accountId: string): Promise<MusangTestAccountResult>;
	setAccountProxy(accountId: string, proxyUrl: string): Promise<MusangSaveProxyResult>;
	testAccountProxy(accountId: string, proxyUrl?: string): Promise<MusangProxyTestResult>;
	connectionDefaults(): Promise<MusangConnectionDefaults>;
	tunnelStatus(): Promise<MusangSshTunnelStatus>;
	tunnelStart(config: MusangSshTunnelConfig): Promise<MusangSshTunnelActionResult>;
	tunnelStop(): Promise<MusangSshTunnelActionResult>;
	mediaList(): Promise<MusangMediaListResult>;
	saveMediaToFolder(name: string, defaultDir?: string): Promise<MusangSaveFileResult>;
	saveCodeFile(request: MusangSaveCodeRequest): Promise<MusangSaveFileResult>;
	startLivePreview(defaultDir?: string, forcePick?: boolean): Promise<MusangLivePreviewStartResult>;
	stopLivePreview(): Promise<{ ok: boolean }>;
	browserStart(task: string): Promise<{ ok: boolean; error?: string }>;
	browserLiveStatus(): Promise<MusangBrowserLiveStatus>;
	mihomoStatus(): Promise<MusangMihomoStatus>;
	mihomoStart(request: MusangMihomoStartRequest): Promise<MusangMihomoActionResult>;
	mihomoStop(): Promise<MusangMihomoActionResult>;
	mihomoSelectNode(groupName: string, nodeName: string): Promise<MusangMihomoActionResult>;
	mihomoTestNode(nodeName: string): Promise<MusangMihomoDelayResult>;
}
