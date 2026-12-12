import type { MusangAccountInfo, MusangSshTunnelStatus } from "@preload/api.js";
import { showToast } from "@shared/store/toast-atoms";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface LocalProxyPreset {
	readonly id: "clash" | "v2rayn" | "nekoray" | "vpn";
	readonly label: string;
	readonly protocol: "http" | "socks5";
	readonly defaultPort: number;
}

export const LOCAL_PROXY_PRESETS: readonly LocalProxyPreset[] = [
	{ id: "clash", label: "Clash Verge", protocol: "http", defaultPort: 7890 },
	{ id: "v2rayn", label: "v2rayN", protocol: "socks5", defaultPort: 10808 },
	{ id: "nekoray", label: "Nekoray", protocol: "socks5", defaultPort: 2080 },
	{ id: "vpn", label: "VPN / Custom", protocol: "socks5", defaultPort: 1080 },
];

export function buildLocalPresetProxyUrl(protocol: "http" | "socks5", port: number): string {
	return `${protocol}://127.0.0.1:${port}`;
}

export interface MusangProxyPresetsModel {
	accounts: MusangAccountInfo[];
	selectedAccountId: string;
	presetId: LocalProxyPreset["id"];
	protocol: "http" | "socks5";
	portInput: string;
	applying: boolean;
	sshTarget: string;
	sshPortInput: string;
	sshLocalPortInput: string;
	tunnelStatus: MusangSshTunnelStatus | null;
	tunnelBusy: boolean;
	setSelectedAccountId: (id: string) => void;
	onSelectPreset: (id: LocalProxyPreset["id"]) => void;
	setProtocol: (protocol: "http" | "socks5") => void;
	setPortInput: (value: string) => void;
	setSshTarget: (value: string) => void;
	setSshPortInput: (value: string) => void;
	setSshLocalPortInput: (value: string) => void;
	onApplyAndTest: () => Promise<void>;
	onStartTunnel: () => Promise<void>;
	onStopTunnel: () => Promise<void>;
	onApplyTunnelToAccount: () => Promise<void>;
}

export function useMusangProxyPresetsModel(): MusangProxyPresetsModel {
	const { t } = useTranslation("settings");
	const [accounts, setAccounts] = useState<MusangAccountInfo[]>([]);
	const [selectedAccountId, setSelectedAccountId] = useState<string>("all");
	const [presetId, setPresetId] = useState<LocalProxyPreset["id"]>("clash");
	const [protocol, setProtocol] = useState<"http" | "socks5">("http");
	const [portInput, setPortInput] = useState("7890");
	const [applying, setApplying] = useState(false);

	const [sshTarget, setSshTarget] = useState("");
	const [sshPortInput, setSshPortInput] = useState("22");
	const [sshLocalPortInput, setSshLocalPortInput] = useState("1080");
	const [tunnelStatus, setTunnelStatus] = useState<MusangSshTunnelStatus | null>(null);
	const [tunnelBusy, setTunnelBusy] = useState(false);

	const loadInitial = useCallback(async () => {
		try {
			const [pool, tunnel] = await Promise.all([window.vetta.musang.status(), window.vetta.musang.tunnelStatus()]);
			setAccounts(pool.accounts);
			setTunnelStatus(tunnel);
		} catch {
			// Ignore transient load error
		}
	}, []);

	useEffect(() => {
		void loadInitial();
	}, [loadInitial]);

	const onSelectPreset = useCallback((id: LocalProxyPreset["id"]) => {
		setPresetId(id);
		const found = LOCAL_PROXY_PRESETS.find((item) => item.id === id);
		if (found) {
			setProtocol(found.protocol);
			setPortInput(String(found.defaultPort));
		}
	}, []);

	const applyProxyUrlToTargets = useCallback(
		async (proxyUrl: string) => {
			const pool = await window.vetta.musang.status();
			setAccounts(pool.accounts);
			const targets =
				selectedAccountId === "all" ? pool.accounts : pool.accounts.filter((acc) => acc.id === selectedAccountId);
			if (targets.length === 0) {
				showToast({ message: t("musang.emptyAccounts"), variant: "warning" });
				return;
			}
			for (const acc of targets) {
				const saveRes = await window.vetta.musang.setAccountProxy(acc.id, proxyUrl);
				if (!saveRes.ok) {
					showToast({ message: saveRes.error || t("musang.proxySaveFailed"), variant: "error" });
					return;
				}
			}
			const first = targets[0];
			if (first) {
				const testRes = await window.vetta.musang.testAccountProxy(first.id, proxyUrl);
				if (!testRes.ok) {
					showToast({
						message: testRes.error || testRes.message || t("musang.proxyTestFailed"),
						variant: "error",
					});
					return;
				}
				showToast({
					message: t("musang.proxyTestSuccess", { ip: testRes.exitIp ?? "-" }),
					variant: "success",
				});
			}
		},
		[selectedAccountId, t],
	);

	const onApplyAndTest = useCallback(async () => {
		const port = Number.parseInt(portInput.trim(), 10);
		if (!Number.isInteger(port) || port < 1 || port > 65535) {
			showToast({ message: t("musangPresets.invalidPort"), variant: "error" });
			return;
		}
		setApplying(true);
		try {
			await applyProxyUrlToTargets(buildLocalPresetProxyUrl(protocol, port));
		} finally {
			setApplying(false);
		}
	}, [applyProxyUrlToTargets, portInput, protocol, t]);

	const onStartTunnel = useCallback(async () => {
		const localPort = Number.parseInt(sshLocalPortInput.trim(), 10);
		const sshPort = Number.parseInt(sshPortInput.trim(), 10);
		setTunnelBusy(true);
		try {
			const res = await window.vetta.musang.tunnelStart({
				target: sshTarget.trim(),
				localPort: Number.isInteger(localPort) ? localPort : 1080,
				sshPort: Number.isInteger(sshPort) ? sshPort : 22,
			});
			setTunnelStatus(res.status);
			if (!res.ok) {
				showToast({ message: res.error || t("musangPresets.sshStartFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("musangPresets.sshStarted"), variant: "success" });
		} finally {
			setTunnelBusy(false);
		}
	}, [sshLocalPortInput, sshPortInput, sshTarget, t]);

	const onStopTunnel = useCallback(async () => {
		setTunnelBusy(true);
		try {
			const res = await window.vetta.musang.tunnelStop();
			setTunnelStatus(res.status);
			showToast({ message: t("musangPresets.sshStopped"), variant: "info" });
		} finally {
			setTunnelBusy(false);
		}
	}, [t]);

	const onApplyTunnelToAccount = useCallback(async () => {
		if (!tunnelStatus?.proxyUrl) return;
		setApplying(true);
		try {
			await applyProxyUrlToTargets(tunnelStatus.proxyUrl);
		} finally {
			setApplying(false);
		}
	}, [applyProxyUrlToTargets, tunnelStatus?.proxyUrl]);

	return {
		accounts,
		selectedAccountId,
		presetId,
		protocol,
		portInput,
		applying,
		sshTarget,
		sshPortInput,
		sshLocalPortInput,
		tunnelStatus,
		tunnelBusy,
		setSelectedAccountId,
		onSelectPreset,
		setProtocol,
		setPortInput,
		setSshTarget,
		setSshPortInput,
		setSshLocalPortInput,
		onApplyAndTest,
		onStartTunnel,
		onStopTunnel,
		onApplyTunnelToAccount,
	};
}
