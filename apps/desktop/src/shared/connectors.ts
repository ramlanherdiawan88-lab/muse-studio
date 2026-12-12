/**
 * Shared types and catalog for external account Connectors in Settings.
 */

export type ConnectorId = "facebook" | "instagram" | "youtube" | "google-drive" | "canva" | "threads" | "github";

export interface ConnectorDescriptor {
	readonly id: ConnectorId;
	readonly name: string;
	readonly tokenHint: string;
	readonly docsUrl: string;
	readonly oauthSupported: boolean;
	readonly oauthScopes: readonly string[];
}

export const CONNECTOR_OAUTH_REDIRECT_URI = "http://127.0.0.1:18619/callback";

export const CONNECTOR_CATALOG: readonly ConnectorDescriptor[] = [
	{
		id: "facebook",
		name: "Facebook",
		tokenHint: "Meta Graph API / Page Access Token or Meta App OAuth",
		docsUrl: "https://developers.facebook.com/docs/pages-api/",
		oauthSupported: true,
		oauthScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
	},
	{
		id: "instagram",
		name: "Instagram",
		tokenHint: "Instagram Graph API Access Token or Meta App OAuth",
		docsUrl: "https://developers.facebook.com/docs/instagram-platform/",
		oauthSupported: true,
		oauthScopes: ["instagram_basic", "instagram_content_publish", "pages_show_list"],
	},
	{
		id: "youtube",
		name: "YouTube",
		tokenHint: "Google OAuth 2.0 (YouTube Data API v3)",
		docsUrl: "https://developers.google.com/youtube/v3",
		oauthSupported: true,
		oauthScopes: [
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/youtube.readonly",
			"https://www.googleapis.com/auth/youtube.upload",
		],
	},
	{
		id: "google-drive",
		name: "Google Drive",
		tokenHint: "Google OAuth 2.0 (Drive API v3)",
		docsUrl: "https://developers.google.com/drive/api",
		oauthSupported: true,
		oauthScopes: [
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/drive.readonly",
			"https://www.googleapis.com/auth/drive.file",
		],
	},
	{
		id: "canva",
		name: "Canva",
		tokenHint: "Canva Connect API OAuth 2.0 (PKCE)",
		docsUrl: "https://www.canva.dev/docs/connect/",
		oauthSupported: true,
		oauthScopes: ["design:meta:read", "design:content:read", "asset:read", "profile:read"],
	},
	{
		id: "threads",
		name: "Threads",
		tokenHint: "Threads API OAuth 2.0 / Access Token",
		docsUrl: "https://developers.facebook.com/docs/threads",
		oauthSupported: true,
		oauthScopes: ["threads_basic", "threads_content_publish"],
	},
	{
		id: "github",
		name: "GitHub",
		tokenHint: "GitHub Personal Access Token or OAuth App",
		docsUrl: "https://github.com/settings/tokens",
		oauthSupported: true,
		oauthScopes: ["read:user", "repo"],
	},
] as const;

export function isConnectorId(value: unknown): value is ConnectorId {
	return typeof value === "string" && CONNECTOR_CATALOG.some((item) => item.id === value);
}

export interface ConnectorStatus {
	id: ConnectorId;
	name: string;
	connected: boolean;
	accountLabel?: string;
	lastCheckedAt?: number;
	lastError?: string;
	oauthClientId?: string;
	hasRefreshToken?: boolean;
}

export interface ConnectorOAuthCredentialsInput {
	clientId: string;
	clientSecret?: string;
}

export interface ConnectorActionResult {
	ok: boolean;
	status?: ConnectorStatus;
	error?: string;
}
