import { Button } from "@shared/components/ui/button";
import { Input } from "@shared/components/ui/input";
import { SettingSection } from "@muse-org/theme-ui/settings";
import { Globe, Play, Square, Terminal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SETTINGS_SECTION } from "../registry";
import { MusangMihomoPanel } from "./MusangMihomoPanel";
import {
	buildLocalPresetProxyUrl,
	LOCAL_PROXY_PRESETS,
	useMusangProxyPresetsModel,
} from "./useMusangProxyPresetsModel";

export function MusangProxyPresetsSection(): JSX.Element {
	const { t } = useTranslation("settings");
	const model = useMusangProxyPresetsModel();
	const parsedPort = Number.parseInt(model.portInput, 10) || 7890;
	const previewUrl = buildLocalPresetProxyUrl(model.protocol, parsedPort);
	const tunnelRunning = Boolean(model.tunnelStatus?.running);

	return (
		<SettingSection
			section={SETTINGS_SECTION["models-musang-proxy"]}
			title={t("musangPresets.title")}
			description={t("musangPresets.description")}
		>
			<div className="space-y-4 rounded-xl border border-border/50 bg-card/40 p-3.5 text-xs">
				{/* Local VPN / Proxy App Presets */}
				<div className="space-y-2.5">
					<div className="flex items-center justify-between gap-2">
						<span className="flex items-center gap-1.5 font-medium text-foreground">
							<Globe className="h-3.5 w-3.5 text-primary" />
							{t("musangPresets.localTitle")}
						</span>
						<span className="font-mono text-[11px] text-muted-foreground">{previewUrl}</span>
					</div>

					<div className="flex flex-wrap gap-1.5">
						{LOCAL_PROXY_PRESETS.map((preset) => {
							const active = model.presetId === preset.id;
							return (
								<button
									key={preset.id}
									type="button"
									onClick={() => model.onSelectPreset(preset.id)}
									className={
										active
											? "rounded-lg border border-primary/50 bg-primary/15 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors"
											: "rounded-lg border border-border/50 bg-background/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
									}
								>
									{preset.label}
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<select
							value={model.selectedAccountId}
							onChange={(e) => model.setSelectedAccountId(e.target.value)}
							aria-label={t("musangPresets.targetAccount")}
							className="h-8 rounded-lg border border-border/60 bg-background/60 px-2 text-xs text-foreground outline-none"
						>
							<option value="all">{t("musangPresets.allAccounts")}</option>
							{model.accounts.map((acc) => (
								<option key={acc.id} value={acc.id}>
									{acc.label}
								</option>
							))}
						</select>

						<select
							value={model.protocol}
							onChange={(e) => model.setProtocol(e.target.value as "http" | "socks5")}
							aria-label={t("musangPresets.protocol")}
							className="h-8 rounded-lg border border-border/60 bg-background/60 px-2 font-mono text-xs text-foreground outline-none"
						>
							<option value="http">http</option>
							<option value="socks5">socks5</option>
						</select>

						<Input
							value={model.portInput}
							onChange={(e) => model.setPortInput(e.target.value)}
							placeholder="7890"
							aria-label={t("musangPresets.port")}
							className="h-8 w-24 font-mono text-xs"
							disabled={model.applying}
						/>

						<Button
							type="button"
							size="sm"
							onClick={() => void model.onApplyAndTest()}
							disabled={model.applying || model.accounts.length === 0}
						>
							{model.applying ? t("musangPresets.applying") : t("musangPresets.applyAndTest")}
						</Button>
					</div>
				</div>

				{/* SSH Tunnel */}
				<div className="space-y-2.5 border-t border-border/40 pt-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="flex items-center gap-1.5 font-medium text-foreground">
							<Terminal className="h-3.5 w-3.5 text-primary" />
							{t("musangPresets.sshTitle")}
						</span>
						<span
							className={
								tunnelRunning
									? "rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400"
									: "rounded-full bg-muted px-2.5 py-0.5 text-[11px] text-muted-foreground"
							}
						>
							{tunnelRunning
								? t("musangPresets.sshRunning", { port: model.tunnelStatus?.localPort ?? 1080 })
								: t("musangPresets.sshStoppedLabel")}
						</span>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<Input
							value={model.sshTarget}
							onChange={(e) => model.setSshTarget(e.target.value)}
							placeholder={t("musangPresets.sshTargetPlaceholder")}
							aria-label={t("musangPresets.sshTargetPlaceholder")}
							className="h-8 min-w-[180px] flex-1 font-mono text-xs"
							disabled={model.tunnelBusy || tunnelRunning}
						/>
						<Input
							value={model.sshPortInput}
							onChange={(e) => model.setSshPortInput(e.target.value)}
							placeholder="22"
							aria-label={t("musangPresets.sshPort")}
							className="h-8 w-16 font-mono text-xs"
							disabled={model.tunnelBusy || tunnelRunning}
						/>
						<Input
							value={model.sshLocalPortInput}
							onChange={(e) => model.setSshLocalPortInput(e.target.value)}
							placeholder="1080"
							aria-label={t("musangPresets.localPort")}
							className="h-8 w-20 font-mono text-xs"
							disabled={model.tunnelBusy || tunnelRunning}
						/>
						{tunnelRunning ? (
							<>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => void model.onStopTunnel()}
									disabled={model.tunnelBusy}
								>
									<Square className="mr-1.5 h-3 w-3" />
									{t("musangPresets.stopSsh")}
								</Button>
								<Button
									type="button"
									size="sm"
									onClick={() => void model.onApplyTunnelToAccount()}
									disabled={model.applying || model.accounts.length === 0}
								>
									{t("musangPresets.useTunnel")}
								</Button>
							</>
						) : (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void model.onStartTunnel()}
								disabled={model.tunnelBusy || !model.sshTarget.trim()}
							>
								<Play className="mr-1.5 h-3 w-3" />
								{model.tunnelBusy ? t("musangPresets.startingSsh") : t("musangPresets.startSsh")}
							</Button>
						)}
					</div>

					{model.tunnelStatus?.lastError && !tunnelRunning && (
						<p className="text-[11px] text-destructive">{model.tunnelStatus.lastError}</p>
					)}
					<p className="text-[11px] text-muted-foreground">{t("musangPresets.sshHint")}</p>
				</div>

				<MusangMihomoPanel accounts={model.accounts} selectedAccountId={model.selectedAccountId} />
			</div>
		</SettingSection>
	);
}
