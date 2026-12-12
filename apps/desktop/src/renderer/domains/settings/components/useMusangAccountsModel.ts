import type { ModelsConfigData, MusangAccountInfo, MusangPoolStatus } from "@preload/api.js";
import { showToast } from "@shared/store/toast-atoms";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ModelsSettingsModel } from "./useModelsSettingsModel";

export interface MusangAccountsModel {
	status: MusangPoolStatus | null;
	loading: boolean;
	loggingIn: boolean;
	testingId: string | null;
	deletingId: string | null;
	confirmDeleteId: string | null;
	savingProxyId: string | null;
	testingProxyId: string | null;
	labelInput: string;
	proxyDrafts: Record<string, string>;
	providerConnected: boolean;
	setLabelInput: (value: string) => void;
	setProxyDraft: (accountId: string, value: string) => void;
	refresh: () => Promise<void>;
	onLoginAccount: () => Promise<void>;
	onTestAccount: (accountId: string) => Promise<void>;
	onDeleteAccount: (accountId: string) => Promise<void>;
	onSaveProxy: (accountId: string) => Promise<void>;
	onClearProxy: (accountId: string) => Promise<void>;
	onTestProxy: (accountId: string) => Promise<void>;
	onConnectProvider: () => Promise<void>;
}

export function formatProxyDisplayUrl(proxy: MusangAccountInfo["proxy"]): string {
	if (!proxy?.server) return "";
	if (!proxy.username) return proxy.server;
	try {
		const url = new URL(proxy.server);
		url.username = proxy.username;
		return url.toString().replace(/\/$/, "");
	} catch {
		return proxy.server;
	}
}

export function buildMusangProviderConfig(
	current: ModelsConfigData,
	defaults: { providerName: string; baseUrl: string; apiKey: string },
): ModelsConfigData {
	const existing = current.providers[defaults.providerName];
	const nextProvider = {
		baseUrl: defaults.baseUrl,
		apiKey: defaults.apiKey || existing?.apiKey || "MUSE2API_KEY",
		api: "openai-completions",
		compat: {
			supportsStore: false,
			supportsReasoningEffort: false,
		},
		models:
			existing?.models && existing.models.length > 0
				? existing.models
				: [
						{
							id: "muse-spark",
							name: "Muse Spark (MusangAPI)",
							reasoning: false,
							input: ["text", "image"] as ("text" | "image")[],
							contextWindow: 128_000,
						},
						{
							id: "muse-image",
							name: "Muse Image (MusangAPI)",
							reasoning: false,
							input: ["text", "image"] as ("text" | "image")[],
							contextWindow: 32_000,
						},
						{
							id: "muse-video",
							name: "Muse Video (MusangAPI)",
							reasoning: false,
							input: ["text", "image"] as ("text" | "image")[],
							contextWindow: 32_000,
						},
					],
	};

	return {
		...current,
		providers: {
			...current.providers,
			[defaults.providerName]: nextProvider,
		},
	};
}

export function useMusangAccountsModel(modelsSettings: ModelsSettingsModel): MusangAccountsModel {
	const { t } = useTranslation("settings");
	const [status, setStatus] = useState<MusangPoolStatus | null>(null);
	const [loading, setLoading] = useState(true);
	const [loggingIn, setLoggingIn] = useState(false);
	const [testingId, setTestingId] = useState<string | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
	const [savingProxyId, setSavingProxyId] = useState<string | null>(null);
	const [testingProxyId, setTestingProxyId] = useState<string | null>(null);
	const [labelInput, setLabelInput] = useState("");
	const [proxyDrafts, setProxyDrafts] = useState<Record<string, string>>({});

	const providerConnected = Boolean(modelsSettings.config?.providers?.musang);

	const setProxyDraft = useCallback((accountId: string, value: string) => {
		setProxyDrafts((prev) => ({ ...prev, [accountId]: value }));
	}, []);

	const refresh = useCallback(async () => {
		setLoading(true);
		try {
			const next = await window.vetta.musang.status();
			setStatus(next);
			setProxyDrafts((prev) => {
				const updated = { ...prev };
				for (const account of next.accounts) {
					if (updated[account.id] === undefined) {
						updated[account.id] = formatProxyDisplayUrl(account.proxy);
					}
				}
				return updated;
			});
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	const ensureProviderConnected = useCallback(async () => {
		if (!modelsSettings.config) return;
		const defaults = await window.vetta.musang.connectionDefaults();
		const nextConfig = buildMusangProviderConfig(modelsSettings.config, defaults);
		await modelsSettings.saveConfig(nextConfig);
	}, [modelsSettings]);

	const onConnectProvider = useCallback(async () => {
		try {
			await ensureProviderConnected();
			showToast({ message: t("musang.providerConnectedToast"), variant: "success" });
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		}
	}, [ensureProviderConnected, t]);

	const onLoginAccount = useCallback(async () => {
		setLoggingIn(true);
		try {
			const result = await window.vetta.musang.login(labelInput.trim() || undefined);
			if (result.cancelled) {
				return;
			}
			if (!result.ok) {
				showToast({ message: result.error || t("musang.loginFailed"), variant: "error" });
				return;
			}
			setLabelInput("");
			await ensureProviderConnected();
			await refresh();
			showToast({
				message: t("musang.loginSuccess", { label: result.account?.label ?? "Muse AI" }),
				variant: "success",
			});
			if (result.warning) {
				showToast({ message: result.warning, variant: "warning" });
			}
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setLoggingIn(false);
		}
	}, [ensureProviderConnected, labelInput, refresh, t]);

	const onTestAccount = useCallback(
		async (accountId: string) => {
			setTestingId(accountId);
			try {
				const res = await window.vetta.musang.testAccount(accountId);
				if (!res.ok) {
					showToast({ message: res.error || t("musang.testFailed"), variant: "error" });
				} else {
					showToast({ message: t("musang.testSuccess"), variant: "success" });
				}
				await refresh();
			} catch (err) {
				showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
			} finally {
				setTestingId(null);
			}
		},
		[refresh, t],
	);

	const onDeleteAccount = useCallback(
		async (accountId: string) => {
			if (confirmDeleteId !== accountId) {
				setConfirmDeleteId(accountId);
				return;
			}
			setDeletingId(accountId);
			setConfirmDeleteId(null);
			try {
				const res = await window.vetta.musang.deleteAccount(accountId);
				if (!res.ok) {
					showToast({ message: res.error || t("musang.deleteFailed"), variant: "error" });
					return;
				}
				showToast({ message: t("musang.deleteSuccess"), variant: "info" });
				await refresh();
			} catch (err) {
				showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
			} finally {
				setDeletingId(null);
			}
		},
		[confirmDeleteId, refresh, t],
	);

	const onSaveProxy = useCallback(
		async (accountId: string) => {
			setSavingProxyId(accountId);
			try {
				const draft = proxyDrafts[accountId] ?? "";
				const res = await window.vetta.musang.setAccountProxy(accountId, draft);
				if (!res.ok) {
					showToast({ message: res.error || t("musang.proxySaveFailed"), variant: "error" });
					return;
				}
				showToast({ message: t("musang.proxySaved"), variant: "success" });
				await refresh();
			} catch (err) {
				showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
			} finally {
				setSavingProxyId(null);
			}
		},
		[proxyDrafts, refresh, t],
	);

	const onClearProxy = useCallback(
		async (accountId: string) => {
			setSavingProxyId(accountId);
			try {
				const res = await window.vetta.musang.setAccountProxy(accountId, "");
				if (!res.ok) {
					showToast({ message: res.error || t("musang.proxySaveFailed"), variant: "error" });
					return;
				}
				setProxyDrafts((prev) => ({ ...prev, [accountId]: "" }));
				showToast({ message: t("musang.proxyCleared"), variant: "success" });
				await refresh();
			} catch (err) {
				showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
			} finally {
				setSavingProxyId(null);
			}
		},
		[refresh, t],
	);

	const onTestProxy = useCallback(
		async (accountId: string) => {
			setTestingProxyId(accountId);
			try {
				const draft = proxyDrafts[accountId]?.trim();
				const res = await window.vetta.musang.testAccountProxy(accountId, draft || undefined);
				if (!res.ok) {
					showToast({ message: res.error || res.message || t("musang.proxyTestFailed"), variant: "error" });
					return;
				}
				showToast({
					message: t("musang.proxyTestSuccess", { ip: res.exitIp ?? "-" }),
					variant: "success",
				});
				await refresh();
			} catch (err) {
				showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
			} finally {
				setTestingProxyId(null);
			}
		},
		[proxyDrafts, refresh, t],
	);

	return {
		status,
		loading,
		loggingIn,
		testingId,
		deletingId,
		confirmDeleteId,
		savingProxyId,
		testingProxyId,
		labelInput,
		proxyDrafts,
		providerConnected,
		setLabelInput,
		setProxyDraft,
		refresh,
		onLoginAccount,
		onTestAccount,
		onDeleteAccount,
		onSaveProxy,
		onClearProxy,
		onTestProxy,
		onConnectProvider,
	};
}
