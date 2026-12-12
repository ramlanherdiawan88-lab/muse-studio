import type { MusangAccountInfo, MusangMihomoStatus } from "@preload/api.js";
import { Button } from "@shared/components/ui/button";
import { Input } from "@shared/components/ui/input";
import { showToast } from "@shared/store/toast-atoms";
import { Activity, Play, Shield, Square } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface MusangMihomoPanelProps {
	readonly accounts: readonly MusangAccountInfo[];
	readonly selectedAccountId: string;
}

export function MusangMihomoPanel({ accounts, selectedAccountId }: MusangMihomoPanelProps): JSX.Element {
	const { t } = useTranslation("settings");
	const [status, setStatus] = useState<MusangMihomoStatus | null>(null);
	const [subUrl, setSubUrl] = useState("");
	const [yamlText, setYamlText] = useState("");
	const [yamlMode, setYamlMode] = useState(false);
	const [busy, setBusy] = useState(false);
	const [selectedGroup, setSelectedGroup] = useState("");
	const [delayMs, setDelayMs] = useState<number | null>(null);

	const refresh = useCallback(async () => {
		if (!window.vetta?.musang?.mihomoStatus) return;
		try {
			const next = await window.vetta.musang.mihomoStatus();
			setStatus(next);
			if (next.groups.length > 0) {
				setSelectedGroup((prev) =>
					prev && next.groups.some((g) => g.name === prev) ? prev : (next.groups[0]?.name ?? ""),
				);
			}
		} catch {
			// Ignore transient status error
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	const handleStart = async () => {
		if (!window.vetta?.musang?.mihomoStart || busy) return;
		setBusy(true);
		try {
			const res = await window.vetta.musang.mihomoStart(
				yamlMode ? { configYaml: yamlText } : { subscriptionUrl: subUrl },
			);
			setStatus(res.status);
			if (!res.ok) {
				showToast({ message: res.error || t("musang.proxyTestFailed"), variant: "error" });
				return;
			}
			if (res.status.groups.length > 0) {
				setSelectedGroup(res.status.groups[0]?.name ?? "");
			}
			showToast({ message: t("musangPresets.mihomoActive", { url: res.status.proxyUrl }), variant: "success" });
		} finally {
			setBusy(false);
		}
	};

	const handleStop = async () => {
		if (!window.vetta?.musang?.mihomoStop || busy) return;
		setBusy(true);
		try {
			const res = await window.vetta.musang.mihomoStop();
			setStatus(res.status);
			setDelayMs(null);
		} finally {
			setBusy(false);
		}
	};

	const currentGroup = status?.groups.find((g) => g.name === selectedGroup) ?? status?.groups[0];
	const currentNode = currentGroup?.now ?? "";

	const handleSelectNode = async (nodeName: string) => {
		if (!currentGroup || !window.vetta?.musang?.mihomoSelectNode) return;
		setBusy(true);
		setDelayMs(null);
		try {
			const res = await window.vetta.musang.mihomoSelectNode(currentGroup.name, nodeName);
			setStatus(res.status);
		} finally {
			setBusy(false);
		}
	};

	const handlePing = async () => {
		if (!currentNode || !window.vetta?.musang?.mihomoTestNode) return;
		setBusy(true);
		try {
			const res = await window.vetta.musang.mihomoTestNode(currentNode);
			if (!res.ok) {
				showToast({ message: res.error || t("musang.proxyTestFailed"), variant: "error" });
				setDelayMs(null);
				return;
			}
			setDelayMs(res.delayMs ?? 0);
		} finally {
			setBusy(false);
		}
	};

	const handleApplyToAccounts = async () => {
		if (!status?.proxyUrl || accounts.length === 0) return;
		const targets =
			selectedAccountId === "all" ? accounts : accounts.filter((acc) => acc.id === selectedAccountId);
		if (targets.length === 0) return;
		setBusy(true);
		try {
			for (const acc of targets) {
				await window.vetta.musang.setAccountProxy(acc.id, status.proxyUrl);
			}
			showToast({ message: t("musang.proxySaved"), variant: "success" });
		} finally {
			setBusy(false);
		}
	};

	const running = Boolean(status?.running);

	return (
		<div className="space-y-2.5 border-t border-border/40 pt-3">
			<div className="flex items-center justify-between gap-2">
				<span className="flex items-center gap-1.5 font-medium text-foreground">
					<Shield className="h-3.5 w-3.5 text-primary" />
					{t("musangPresets.mihomoTitle")}
				</span>
				<span className={running ? "font-mono text-[11px] text-emerald-400" : "text-[11px] text-muted-foreground"}>
					{running
						? t("musangPresets.mihomoActive", { url: status?.proxyUrl ?? "http://127.0.0.1:7890" })
						: t("musangPresets.sshStoppedLabel")}
				</span>
			</div>

			<div className="flex flex-wrap items-center gap-2">
				{yamlMode ? (
					<textarea
						rows={3}
						value={yamlText}
						onChange={(e) => setYamlText(e.target.value)}
						placeholder={t("musangPresets.mihomoYamlPlaceholder")}
						className="w-full rounded-lg border border-border/60 bg-background/60 p-2 font-mono text-[11px] text-foreground outline-none focus:border-primary"
						disabled={busy}
					/>
				) : (
					<Input
						value={subUrl}
						onChange={(e) => setSubUrl(e.target.value)}
						placeholder={t("musangPresets.mihomoSubPlaceholder")}
						aria-label={t("musangPresets.mihomoSubPlaceholder")}
						className="h-8 min-w-[220px] flex-1 font-mono text-xs"
						disabled={busy}
					/>
				)}
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={() => setYamlMode((v) => !v)}
					className="h-8 px-2 text-[11px]"
				>
					{t("musangPresets.mihomoToggleYaml")}
				</Button>
				{running ? (
					<Button type="button" variant="outline" size="sm" onClick={() => void handleStop()} disabled={busy}>
						<Square className="mr-1.5 h-3 w-3" />
						{t("musangPresets.mihomoStop")}
					</Button>
				) : (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => void handleStart()}
						disabled={busy || !status?.installed}
					>
						<Play className="mr-1.5 h-3 w-3" />
						{busy ? t("musangPresets.mihomoStarting") : t("musangPresets.mihomoStart")}
					</Button>
				)}
			</div>

			{running && status && status.groups.length > 0 && (
				<div className="flex flex-wrap items-center gap-2">
					<select
						value={currentGroup?.name ?? ""}
						onChange={(e) => {
							setSelectedGroup(e.target.value);
							setDelayMs(null);
						}}
						aria-label={t("musangPresets.mihomoGroup")}
						className="h-8 rounded-lg border border-border/60 bg-background/60 px-2 text-xs text-foreground outline-none"
					>
						{status.groups.map((g) => (
							<option key={g.name} value={g.name}>
								{g.name}
							</option>
						))}
					</select>

					{currentGroup && (
						<select
							value={currentNode}
							onChange={(e) => void handleSelectNode(e.target.value)}
							aria-label={t("musangPresets.mihomoNode")}
							className="h-8 max-w-[220px] rounded-lg border border-border/60 bg-background/60 px-2 text-xs text-foreground outline-none"
						>
							{currentGroup.all.map((node) => (
								<option key={node} value={node}>
									{node}
								</option>
							))}
						</select>
					)}

					<Button type="button" variant="outline" size="sm" onClick={() => void handlePing()} disabled={busy}>
						<Activity className="mr-1 h-3 w-3" />
						{delayMs !== null ? `${delayMs} ms` : t("musangPresets.mihomoPing")}
					</Button>

					<Button
						type="button"
						size="sm"
						onClick={() => void handleApplyToAccounts()}
						disabled={busy || accounts.length === 0}
					>
						{t("musangPresets.mihomoApply")}
					</Button>
				</div>
			)}

			{status?.lastError && !running && <p className="text-[11px] text-destructive">{status.lastError}</p>}
		</div>
	);
}
