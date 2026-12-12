import { CONNECTOR_CATALOG, CONNECTOR_OAUTH_REDIRECT_URI } from "@/shared/connectors";
import { Input } from "@shared/components/ui/input";
import { showToast } from "@shared/store/toast-atoms";
import { SettingSection, SettingsPageShellView } from "@muse-org/theme-ui/settings";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Switch,
} from "@muse-org/ui";
import { Copy, ExternalLink, LogIn, Monitor, Palette, Play, RefreshCw, Save, Server, Square } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SETTINGS_SECTION } from "../registry";
import { ConnectorBrandIcon } from "./ConnectorBrandIcon";
import type { ConnectorsSettingsModel } from "./useConnectorsSettingsModel";

export function ConnectorsSettingsView({ model }: { readonly model: ConnectorsSettingsModel }): JSX.Element {
	const { t } = useTranslation("settings");
	const activeConnector = model.activeId
		? model.connectors.find((item) => item.id === model.activeId)
		: undefined;
	const activeMeta = model.activeId
		? CONNECTOR_CATALOG.find((item) => item.id === model.activeId)
		: undefined;

	return (
		<SettingsPageShellView
			title={t("connectors.title")}
			loading={model.loading && model.connectors.length === 0}
			loadingLabel={t("loading")}
			headerAction={
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => void model.refresh()}
					disabled={model.loading}
				>
					<RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${model.loading ? "animate-spin" : ""}`} />
					{t("connectors.refresh")}
				</Button>
			}
		>
			<SettingSection
				section={SETTINGS_SECTION["connectors-accounts"]}
				title={t("connectors.sectionTitle")}
				description={t("connectors.description")}
			>
				<div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
					{model.connectors.map((connector) => (
						<button
							key={connector.id}
							type="button"
							onClick={() => model.openConnector(connector.id)}
							className="flex items-center gap-3 rounded-xl border border-border/50 bg-card/40 px-3.5 py-3 text-left transition-colors duration-200 hover:border-primary/40 hover:bg-card/60"
						>
							<ConnectorBrandIcon id={connector.id} />
							<div className="min-w-0 flex-1">
								<div className="flex items-center justify-between gap-2">
									<span className="truncate text-[13px] font-semibold text-foreground">{connector.name}</span>
									<span
										className={
											connector.connected
												? "inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400"
												: "inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
										}
									>
										{connector.connected ? t("connectors.connected") : t("connectors.notConnected")}
									</span>
								</div>
								<div className="mt-0.5 truncate text-[11px] text-muted-foreground">
									{connector.connected
										? connector.accountLabel || t("connectors.connected")
										: t("connectors.clickToConnect")}
								</div>
								{connector.lastError && (
									<div className="mt-0.5 truncate text-[11px] text-destructive">{connector.lastError}</div>
								)}
							</div>
						</button>
					))}
				</div>
			</SettingSection>

			<SettingSection
				section={SETTINGS_SECTION["connectors-brand-kit"]}
				title={t("connectors.brandKitSectionTitle")}
				description={t("connectors.brandKitDescription")}
			>
				<div className="space-y-3 rounded-xl border border-border/50 bg-card/40 p-3.5 text-xs">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<Palette className="h-4 w-4 text-primary" />
							<span className="font-medium text-foreground">{t("connectors.brandKitEnable")}</span>
						</div>
						<Switch
							checked={model.brandKit.enabled}
							onCheckedChange={(checked) => model.setBrandKitField("enabled", checked)}
							aria-label={t("connectors.brandKitEnable")}
						/>
					</div>
					<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
						<Input
							value={model.brandKit.brandName}
							onChange={(e) => model.setBrandKitField("brandName", e.target.value)}
							placeholder={t("connectors.brandKitNamePlaceholder")}
							aria-label={t("connectors.brandKitNamePlaceholder")}
						/>
						<Input
							value={model.brandKit.tone}
							onChange={(e) => model.setBrandKitField("tone", e.target.value)}
							placeholder={t("connectors.brandKitTonePlaceholder")}
							aria-label={t("connectors.brandKitTonePlaceholder")}
						/>
						<Input
							value={model.brandKit.audience}
							onChange={(e) => model.setBrandKitField("audience", e.target.value)}
							placeholder={t("connectors.brandKitAudiencePlaceholder")}
							aria-label={t("connectors.brandKitAudiencePlaceholder")}
						/>
						<Input
							value={model.brandKit.palette}
							onChange={(e) => model.setBrandKitField("palette", e.target.value)}
							placeholder={t("connectors.brandKitPalettePlaceholder")}
							aria-label={t("connectors.brandKitPalettePlaceholder")}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Input
							value={model.brandKit.hashtagsOrCta}
							onChange={(e) => model.setBrandKitField("hashtagsOrCta", e.target.value)}
							placeholder={t("connectors.brandKitCtaPlaceholder")}
							aria-label={t("connectors.brandKitCtaPlaceholder")}
							className="min-w-[220px] flex-1"
						/>
						<Button
							type="button"
							size="sm"
							onClick={() => void model.onSaveBrandKit()}
							disabled={model.brandKitSaving}
						>
							<Save className="mr-1.5 h-3.5 w-3.5" />
							{model.brandKitSaving ? t("connectors.brandKitSaving") : t("connectors.brandKitSave")}
						</Button>
					</div>
				</div>
			</SettingSection>

			<SettingSection
				section={SETTINGS_SECTION["connectors-local-mcp"]}
				title={t("connectors.localMcpSectionTitle")}
				description={t("connectors.localMcpDescription")}
			>
				<div className="space-y-3 rounded-xl border border-border/50 bg-card/40 p-3.5 text-xs">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<Server className="h-4 w-4 text-primary" />
							<span className="font-mono text-[11px] text-foreground">
								{model.localMcp?.endpointUrl ?? "http://127.0.0.1:18625/mcp"}
							</span>
							<span
								className={
									model.localMcp?.running
										? "inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400"
										: "inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
								}
							>
								{model.localMcp?.running ? t("connectors.localMcpRunning") : t("connectors.localMcpStopped")}
							</span>
						</div>
						<Button
							type="button"
							size="sm"
							variant={model.localMcp?.running ? "outline" : "default"}
							onClick={() => void model.onToggleLocalMcp()}
							disabled={model.localMcpBusy}
						>
							{model.localMcp?.running ? (
								<>
									<Square className="mr-1.5 h-3 w-3" />
									{t("connectors.localMcpStop")}
								</>
							) : (
								<>
									<Play className="mr-1.5 h-3 w-3" />
									{t("connectors.localMcpStart")}
								</>
							)}
						</Button>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => {
								const url = model.localMcp?.endpointUrl ?? "http://127.0.0.1:18625/mcp";
								void navigator.clipboard?.writeText(url);
								showToast({ message: t("connectors.localMcpUrlCopied"), variant: "info" });
							}}
						>
							<Copy className="mr-1.5 h-3 w-3" />
							{t("connectors.localMcpCopyUrl")}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => {
								const url = model.localMcp?.endpointUrl ?? "http://127.0.0.1:18625/mcp";
								const snippet = JSON.stringify(
									{ mcpServers: { "muse-studio": { url } } },
									null,
									2,
								);
								void navigator.clipboard?.writeText(snippet);
								showToast({ message: t("connectors.localMcpJsonCopied"), variant: "info" });
							}}
						>
							<Copy className="mr-1.5 h-3 w-3" />
							{t("connectors.localMcpCopyJson")}
						</Button>
					</div>
				</div>
			</SettingSection>

			<SettingSection
				section={SETTINGS_SECTION["connectors-computer-use"]}
				title={t("connectors.computerUseSectionTitle")}
				description={t("connectors.computerUseDescription")}
			>
				<div className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-card/40 p-3.5 text-xs">
					<div className="flex items-center gap-2.5">
						<Monitor className="h-4 w-4 text-primary" />
						<span className="font-medium text-foreground">{t("connectors.computerUseEnable")}</span>
						<span
							className={
								model.computerUse?.enabled
									? "inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400"
									: "inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
							}
						>
							{model.computerUse?.enabled
								? t("connectors.computerUseEnabled")
								: t("connectors.computerUseDisabled")}
						</span>
					</div>
					<Switch
						checked={Boolean(model.computerUse?.enabled)}
						onCheckedChange={(checked) => void model.onToggleComputerUse(checked)}
						disabled={model.computerUseBusy || model.computerUse?.supported === false}
						aria-label={t("connectors.computerUseEnable")}
					/>
				</div>
			</SettingSection>

			<Dialog open={Boolean(model.activeId)} onOpenChange={(open) => !open && model.closeDialog()}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<div className="flex items-center gap-3">
							{model.activeId && <ConnectorBrandIcon id={model.activeId} />}
							<div>
								<DialogTitle>
									{t("connectors.dialogTitle", { name: activeMeta?.name ?? activeConnector?.name ?? "" })}
								</DialogTitle>
								<DialogDescription>{activeMeta?.tokenHint}</DialogDescription>
							</div>
						</div>
					</DialogHeader>

					<div className="space-y-4 py-1 text-xs">
						{activeMeta?.oauthSupported && (
							<div className="space-y-2.5 rounded-xl border border-border/50 bg-card/40 p-3">
								<div className="flex items-center justify-between gap-2">
									<span className="font-medium text-foreground">{t("connectors.oauthTitle")}</span>
									<button
										type="button"
										onClick={() => {
											void navigator.clipboard?.writeText(CONNECTOR_OAUTH_REDIRECT_URI);
											showToast({ message: t("connectors.redirectCopied"), variant: "info" });
										}}
										className="inline-flex items-center gap-1 font-mono text-[10px] text-primary hover:underline"
									>
										<Copy className="h-3 w-3" />
										{CONNECTOR_OAUTH_REDIRECT_URI}
									</button>
								</div>
								<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
									<Input
										value={model.clientIdInput}
										onChange={(e) => model.setClientIdInput(e.target.value)}
										placeholder={t("connectors.clientIdPlaceholder")}
										aria-label={t("connectors.clientIdPlaceholder")}
										disabled={model.oauthBusy || model.submitting}
									/>
									<Input
										type="password"
										value={model.clientSecretInput}
										onChange={(e) => model.setClientSecretInput(e.target.value)}
										placeholder={t("connectors.clientSecretPlaceholder")}
										aria-label={t("connectors.clientSecretPlaceholder")}
										disabled={model.oauthBusy || model.submitting}
									/>
								</div>
								<Button
									type="button"
									size="sm"
									onClick={() => void model.onStartOAuth()}
									disabled={model.oauthBusy || model.submitting || !model.clientIdInput.trim()}
								>
									<LogIn className="mr-1.5 h-3.5 w-3.5" />
									{model.oauthBusy ? t("connectors.oauthRunning") : t("connectors.oauthButton")}
								</Button>
							</div>
						)}

						<div className="space-y-2">
							<div className="space-y-1.5">
								<label className="text-xs font-medium text-foreground" htmlFor="connector-token-input">
									{t("connectors.tokenLabel")}
								</label>
								<Input
									id="connector-token-input"
									type="password"
									value={model.tokenInput}
									onChange={(e) => model.setTokenInput(e.target.value)}
									placeholder={
										activeConnector?.connected
											? t("connectors.tokenReplacePlaceholder")
											: t("connectors.tokenPlaceholder")
									}
									disabled={model.submitting || model.oauthBusy}
								/>
							</div>

							<div className="space-y-1.5">
								<label className="text-xs font-medium text-foreground" htmlFor="connector-label-input">
									{t("connectors.accountLabel")}
								</label>
								<Input
									id="connector-label-input"
									value={model.labelInput}
									onChange={(e) => model.setLabelInput(e.target.value)}
									placeholder={t("connectors.accountLabelPlaceholder")}
									disabled={model.submitting || model.oauthBusy}
								/>
							</div>

							{activeMeta?.docsUrl && (
								<a
									href={activeMeta.docsUrl}
									target="_blank"
									rel="noreferrer"
									className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
								>
									{t("connectors.openDocs")}
									<ExternalLink className="h-3 w-3" />
								</a>
							)}
						</div>
					</div>

					<DialogFooter className="flex-wrap justify-between gap-2 sm:justify-between">
						<div className="flex items-center gap-1.5">
							{activeConnector?.connected && (
								<>
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => void model.onTest()}
										disabled={model.testing || model.submitting || model.oauthBusy}
									>
										{model.testing ? t("connectors.testing") : t("connectors.test")}
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="text-destructive hover:text-destructive"
										onClick={() => void model.onDisconnect()}
										disabled={model.submitting || model.testing || model.oauthBusy}
									>
										{t("connectors.disconnect")}
									</Button>
								</>
							)}
						</div>
						<div className="flex items-center gap-2">
							<Button type="button" variant="outline" size="sm" onClick={model.closeDialog}>
								{t("connectors.cancel")}
							</Button>
							<Button
								type="button"
								size="sm"
								onClick={() => void model.onConnect()}
								disabled={model.submitting || model.oauthBusy || !model.tokenInput.trim()}
							>
								{model.submitting ? t("connectors.connecting") : t("connectors.connectSave")}
							</Button>
						</div>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</SettingsPageShellView>
	);
}
