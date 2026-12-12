import { Button } from "@shared/components/ui/button";
import { Input } from "@shared/components/ui/input";
import { SettingSection } from "@muse-org/theme-ui/settings";
import { CheckCircle2, Globe, LogIn, Plug, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SETTINGS_SECTION } from "../registry";
import type { ModelsSettingsModel } from "./useModelsSettingsModel";
import { useMusangAccountsModel } from "./useMusangAccountsModel";

export function MusangAccountsSection({ model }: { model: ModelsSettingsModel }): JSX.Element {
	const { t } = useTranslation("settings");
	const musang = useMusangAccountsModel(model);
	const reachable = musang.status?.reachable ?? false;

	return (
		<SettingSection
			section={SETTINGS_SECTION["models-musang"]}
			title={t("musang.title")}
			description={t("musang.description")}
		>
			<div className="space-y-3 rounded-xl border border-border/50 bg-card/40 p-3.5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex items-center gap-2 text-xs">
						<span
							className={
								reachable
									? "inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-400"
									: "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-medium text-amber-400"
							}
						>
							{reachable ? t("musang.serverOnline") : t("musang.serverOffline")}
						</span>
						{musang.status?.baseUrl && (
							<span className="font-mono text-[11px] text-muted-foreground">{musang.status.baseUrl}</span>
						)}
						{reachable && (
							<span className="text-[11px] text-muted-foreground">
								{t("musang.poolCount", {
									ready: musang.status?.accountsReady ?? 0,
									total: musang.status?.accountsTotal ?? 0,
								})}
							</span>
						)}
					</div>

					<div className="flex items-center gap-1.5">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => void musang.refresh()}
							disabled={musang.loading}
						>
							<RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${musang.loading ? "animate-spin" : ""}`} />
							{t("musang.refresh")}
						</Button>
						{musang.providerConnected ? (
							<span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
								<CheckCircle2 className="h-3.5 w-3.5" />
								{t("musang.providerConnected")}
							</span>
						) : (
							<Button type="button" variant="outline" size="sm" onClick={() => void musang.onConnectProvider()}>
								<Plug className="mr-1.5 h-3.5 w-3.5" />
								{t("musang.connectProvider")}
							</Button>
						)}
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Input
						value={musang.labelInput}
						onChange={(e) => musang.setLabelInput(e.target.value)}
						placeholder={t("musang.labelPlaceholder")}
						aria-label={t("musang.labelPlaceholder")}
						className="h-8 max-w-xs text-xs"
						disabled={musang.loggingIn}
					/>
					<Button
						type="button"
						size="sm"
						onClick={() => void musang.onLoginAccount()}
						disabled={musang.loggingIn || !reachable}
					>
						<LogIn className="mr-1.5 h-3.5 w-3.5" />
						{musang.loggingIn ? t("musang.loggingIn") : t("musang.loginButton")}
					</Button>
				</div>

				{!reachable && <p className="text-xs text-muted-foreground">{t("musang.offlineHint")}</p>}

				{reachable && musang.status && musang.status.accounts.length === 0 && (
					<p className="text-xs text-muted-foreground">{t("musang.emptyAccounts")}</p>
				)}

				{reachable && musang.status && musang.status.accounts.length > 0 && (
					<div className="divide-y divide-border/40 rounded-lg border border-border/40 bg-background/40">
						{musang.status.accounts.map((account) => {
							const proxyDraft = musang.proxyDrafts[account.id] ?? "";
							const isSavingProxy = musang.savingProxyId === account.id;
							const isTestingProxy = musang.testingProxyId === account.id;
							return (
								<div key={account.id} className="space-y-2 px-3 py-2.5 text-xs">
									<div className="flex items-center justify-between gap-2">
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<span className="truncate font-medium text-foreground">{account.label}</span>
												{account.proxyExitIp && (
													<span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
														<Globe className="h-3 w-3" />
														{account.proxyExitIp}
													</span>
												)}
											</div>
											<div className="flex items-center gap-2 text-[11px] text-muted-foreground">
												<span className="font-mono">{account.id}</span>
												<span>•</span>
												<span>{account.status}</span>
												{account.busy && <span>• {t("musang.busy")}</span>}
											</div>
											{account.lastError && (
												<div className="truncate text-[11px] text-destructive">{account.lastError}</div>
											)}
										</div>
										<div className="flex shrink-0 items-center gap-1">
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onClick={() => void musang.onTestAccount(account.id)}
												disabled={musang.testingId === account.id || musang.deletingId === account.id}
											>
												{musang.testingId === account.id ? t("musang.testing") : t("musang.testAccount")}
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												className="text-destructive hover:text-destructive"
												onClick={() => void musang.onDeleteAccount(account.id)}
												disabled={musang.deletingId === account.id || musang.testingId === account.id}
											>
												<Trash2 className="mr-1 h-3.5 w-3.5" />
												{musang.deletingId === account.id
													? t("musang.deleting")
													: musang.confirmDeleteId === account.id
														? t("musang.deleteConfirm")
														: t("musang.deleteAccount")}
											</Button>
										</div>
									</div>

									<div className="flex flex-wrap items-center gap-1.5">
										<Input
											value={proxyDraft}
											onChange={(e) => musang.setProxyDraft(account.id, e.target.value)}
											placeholder={t("musang.proxyPlaceholder")}
											aria-label={t("musang.proxyPlaceholder")}
											className="h-7 min-w-[220px] flex-1 font-mono text-[11px]"
											disabled={isSavingProxy || isTestingProxy}
										/>
										<Button
											type="button"
											variant="outline"
											size="sm"
											className="h-7 px-2.5 text-[11px]"
											onClick={() => void musang.onSaveProxy(account.id)}
											disabled={isSavingProxy || isTestingProxy}
										>
											{isSavingProxy ? t("musang.savingProxy") : t("musang.saveProxy")}
										</Button>
										<Button
											type="button"
											variant="outline"
											size="sm"
											className="h-7 px-2.5 text-[11px]"
											onClick={() => void musang.onTestProxy(account.id)}
											disabled={isSavingProxy || isTestingProxy || (!proxyDraft.trim() && !account.proxy?.server)}
										>
											{isTestingProxy ? t("musang.testingProxy") : t("musang.testProxy")}
										</Button>
										{account.proxy?.server && (
											<Button
												type="button"
												variant="ghost"
												size="sm"
												className="h-7 px-2 text-[11px] text-muted-foreground"
												onClick={() => void musang.onClearProxy(account.id)}
												disabled={isSavingProxy || isTestingProxy}
											>
												{t("musang.clearProxy")}
											</Button>
										)}
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</SettingSection>
	);
}
