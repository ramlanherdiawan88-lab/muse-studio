import type {
	BrandKitConfig,
	ComputerUseStatus,
	ConnectorId,
	ConnectorStatus,
	LocalMcpServerStatus,
} from "@preload/api.js";
import { showToast } from "@shared/store/toast-atoms";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface ConnectorsSettingsModel {
	connectors: ConnectorStatus[];
	localMcp: LocalMcpServerStatus | null;
	localMcpBusy: boolean;
	computerUse: ComputerUseStatus | null;
	computerUseBusy: boolean;
	brandKit: BrandKitConfig;
	brandKitSaving: boolean;
	loading: boolean;
	activeId: ConnectorId | null;
	tokenInput: string;
	labelInput: string;
	clientIdInput: string;
	clientSecretInput: string;
	submitting: boolean;
	oauthBusy: boolean;
	testing: boolean;
	setTokenInput: (value: string) => void;
	setLabelInput: (value: string) => void;
	setClientIdInput: (value: string) => void;
	setClientSecretInput: (value: string) => void;
	openConnector: (id: ConnectorId) => void;
	closeDialog: () => void;
	refresh: () => Promise<void>;
	onConnect: () => Promise<void>;
	onStartOAuth: () => Promise<void>;
	onTest: () => Promise<void>;
	onDisconnect: () => Promise<void>;
	onToggleLocalMcp: () => Promise<void>;
	onToggleComputerUse: (enabled: boolean) => Promise<void>;
	setBrandKitField: <K extends keyof Omit<BrandKitConfig, "updatedAt">>(field: K, value: BrandKitConfig[K]) => void;
	onSaveBrandKit: () => Promise<void>;
}

const EMPTY_BRAND_KIT: BrandKitConfig = {
	enabled: false,
	brandName: "",
	tone: "",
	audience: "",
	palette: "",
	hashtagsOrCta: "",
	updatedAt: 0,
};

export function useConnectorsSettingsModel(): ConnectorsSettingsModel {
	const { t } = useTranslation("settings");
	const [connectors, setConnectors] = useState<ConnectorStatus[]>([]);
	const [localMcp, setLocalMcp] = useState<LocalMcpServerStatus | null>(null);
	const [localMcpBusy, setLocalMcpBusy] = useState(false);
	const [computerUse, setComputerUse] = useState<ComputerUseStatus | null>(null);
	const [computerUseBusy, setComputerUseBusy] = useState(false);
	const [brandKit, setBrandKit] = useState<BrandKitConfig>(EMPTY_BRAND_KIT);
	const [brandKitSaving, setBrandKitSaving] = useState(false);
	const [loading, setLoading] = useState(true);
	const [activeId, setActiveId] = useState<ConnectorId | null>(null);
	const [tokenInput, setTokenInput] = useState("");
	const [labelInput, setLabelInput] = useState("");
	const [clientIdInput, setClientIdInput] = useState("");
	const [clientSecretInput, setClientSecretInput] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [oauthBusy, setOauthBusy] = useState(false);
	const [testing, setTesting] = useState(false);

	const refresh = useCallback(async () => {
		setLoading(true);
		try {
			const [list, mcpStatus, cuStatus, loadedKit] = await Promise.all([
				window.vetta.connectors.list(),
				window.vetta.connectors.localMcpStatus(),
				window.vetta.connectors.computerUseStatus(),
				window.vetta.connectors.brandKitGet(),
			]);
			setConnectors(list);
			setLocalMcp(mcpStatus);
			setComputerUse(cuStatus);
			setBrandKit(loadedKit);
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	const openConnector = useCallback(
		(id: ConnectorId) => {
			const existing = connectors.find((item) => item.id === id);
			setActiveId(id);
			setTokenInput("");
			setLabelInput(existing?.accountLabel ?? "");
			setClientIdInput(existing?.oauthClientId ?? "");
			setClientSecretInput("");
		},
		[connectors],
	);

	const closeDialog = useCallback(() => {
		setActiveId(null);
		setTokenInput("");
		setLabelInput("");
		setClientIdInput("");
		setClientSecretInput("");
	}, []);

	const onConnect = useCallback(async () => {
		if (!activeId) return;
		setSubmitting(true);
		try {
			const res = await window.vetta.connectors.connect(activeId, tokenInput, labelInput.trim() || undefined);
			if (!res.ok) {
				showToast({ message: res.error || t("connectors.connectFailed"), variant: "error" });
				return;
			}
			showToast({
				message: t("connectors.connectSuccess", { name: res.status?.name ?? activeId }),
				variant: "success",
			});
			await refresh();
			closeDialog();
		} finally {
			setSubmitting(false);
		}
	}, [activeId, closeDialog, labelInput, refresh, t, tokenInput]);

	const onStartOAuth = useCallback(async () => {
		if (!activeId) return;
		setOauthBusy(true);
		try {
			const res = await window.vetta.connectors.oauthStart(activeId, {
				clientId: clientIdInput.trim(),
				clientSecret: clientSecretInput.trim() || undefined,
			});
			if (!res.ok) {
				showToast({ message: res.error || t("connectors.connectFailed"), variant: "error" });
				return;
			}
			showToast({
				message: t("connectors.connectSuccess", { name: res.status?.name ?? activeId }),
				variant: "success",
			});
			await refresh();
			closeDialog();
		} finally {
			setOauthBusy(false);
		}
	}, [activeId, clientIdInput, clientSecretInput, closeDialog, refresh, t]);

	const onTest = useCallback(async () => {
		if (!activeId) return;
		setTesting(true);
		try {
			const res = await window.vetta.connectors.test(activeId);
			if (!res.ok) {
				showToast({ message: res.error || t("connectors.testFailed"), variant: "error" });
			} else {
				showToast({
					message: t("connectors.testSuccess", { account: res.status?.accountLabel ?? "OK" }),
					variant: "success",
				});
			}
			await refresh();
		} finally {
			setTesting(false);
		}
	}, [activeId, refresh, t]);

	const onDisconnect = useCallback(async () => {
		if (!activeId) return;
		setSubmitting(true);
		try {
			const res = await window.vetta.connectors.disconnect(activeId);
			if (!res.ok) {
				showToast({ message: res.error || t("connectors.disconnectFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("connectors.disconnected"), variant: "info" });
			await refresh();
			closeDialog();
		} finally {
			setSubmitting(false);
		}
	}, [activeId, closeDialog, refresh, t]);

	const onToggleLocalMcp = useCallback(async () => {
		setLocalMcpBusy(true);
		try {
			const next = localMcp?.running
				? await window.vetta.connectors.localMcpStop()
				: await window.vetta.connectors.localMcpStart();
			setLocalMcp(next);
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setLocalMcpBusy(false);
		}
	}, [localMcp?.running]);

	const onToggleComputerUse = useCallback(async (enabled: boolean) => {
		setComputerUseBusy(true);
		try {
			const next = await window.vetta.connectors.computerUseSetEnabled(enabled);
			setComputerUse(next);
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setComputerUseBusy(false);
		}
	}, []);

	const setBrandKitField = useCallback(
		<K extends keyof Omit<BrandKitConfig, "updatedAt">>(field: K, value: BrandKitConfig[K]) => {
			setBrandKit((prev) => ({ ...prev, [field]: value }));
		},
		[],
	);

	const onSaveBrandKit = useCallback(async () => {
		setBrandKitSaving(true);
		try {
			const saved = await window.vetta.connectors.brandKitSave({
				enabled: brandKit.enabled,
				brandName: brandKit.brandName,
				tone: brandKit.tone,
				audience: brandKit.audience,
				palette: brandKit.palette,
				hashtagsOrCta: brandKit.hashtagsOrCta,
			});
			setBrandKit(saved);
			showToast({ message: t("connectors.brandKitSaved"), variant: "success" });
		} catch (err) {
			showToast({ message: err instanceof Error ? err.message : String(err), variant: "error" });
		} finally {
			setBrandKitSaving(false);
		}
	}, [brandKit, t]);

	return {
		connectors,
		localMcp,
		localMcpBusy,
		computerUse,
		computerUseBusy,
		brandKit,
		brandKitSaving,
		loading,
		activeId,
		tokenInput,
		labelInput,
		clientIdInput,
		clientSecretInput,
		submitting,
		oauthBusy,
		testing,
		setTokenInput,
		setLabelInput,
		setClientIdInput,
		setClientSecretInput,
		openConnector,
		closeDialog,
		refresh,
		onConnect,
		onStartOAuth,
		onTest,
		onDisconnect,
		onToggleLocalMcp,
		onToggleComputerUse,
		setBrandKitField,
		onSaveBrandKit,
	};
}
