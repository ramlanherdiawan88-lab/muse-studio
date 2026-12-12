import type { MusangAccountInfo, MusangPoolStatus } from "@preload/api.js";
import { Button } from "@shared/components/ui/button";
import { Input } from "@shared/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@shared/components/ui/popover";
import { showToast } from "@shared/store/toast-atoms";
import { useNavigate } from "@tanstack/react-router";
import { Globe, LogIn, RefreshCw, Settings2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

function formatProxyUrl(proxy: MusangAccountInfo["proxy"]): string {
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

/**
 * Quick proxy / location switcher popover mounted next to the window Pin button.
 */
export function MusangProxyShortcut(): JSX.Element {
	const { t } = useTranslation("settings");
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [status, setStatus] = useState<MusangPoolStatus | null>(null);
	const [loading, setLoading] = useState(false);
	const [loggingIn, setLoggingIn] = useState(false);
	const [busyId, setBusyId] = useState<string | null>(null);
	const [drafts, setDrafts] = useState<Record<string, string>>({});

	const refresh = useCallback(async () => {
		setLoading(true);
		try {
			const next = await window.vetta.musang.status();
			setStatus(next);
			setDrafts((prev) => {
				const updated = { ...prev };
				for (const acc of next.accounts) {
					if (updated[acc.id] === undefined) {
						updated[acc.id] = formatProxyUrl(acc.proxy);
					}
				}
				return updated;
			});
		} catch {
			// Ignore transient status fetch failure in header shortcut
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	useEffect(() => {
		if (open) {
			void refresh();
		}
	}, [open, refresh]);

	const handleSave = async (accountId: string) => {
		setBusyId(accountId);
		try {
			const res = await window.vetta.musang.setAccountProxy(accountId, drafts[accountId] ?? "");
			if (!res.ok) {
				showToast({ message: res.error || t("musang.proxySaveFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("musang.proxySaved"), variant: "success" });
			await refresh();
		} finally {
			setBusyId(null);
		}
	};

	const handleClear = async (accountId: string) => {
		setBusyId(accountId);
		try {
			const res = await window.vetta.musang.setAccountProxy(accountId, "");
			if (!res.ok) {
				showToast({ message: res.error || t("musang.proxySaveFailed"), variant: "error" });
				return;
			}
			setDrafts((prev) => ({ ...prev, [accountId]: "" }));
			showToast({ message: t("musang.proxyCleared"), variant: "success" });
			await refresh();
		} finally {
			setBusyId(null);
		}
	};

	const handleTest = async (accountId: string) => {
		setBusyId(accountId);
		try {
			const draft = drafts[accountId]?.trim();
			const res = await window.vetta.musang.testAccountProxy(accountId, draft || undefined);
			if (!res.ok) {
				showToast({ message: res.error || res.message || t("musang.proxyTestFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("musang.proxyTestSuccess", { ip: res.exitIp ?? "-" }), variant: "success" });
			await refresh();
		} finally {
			setBusyId(null);
		}
	};

	const handleLogin = async () => {
		setLoggingIn(true);
		try {
			const result = await window.vetta.musang.login();
			if (result.cancelled) return;
			if (!result.ok) {
				showToast({ message: result.error || t("musang.loginFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("musang.loginSuccess", { label: result.account?.label ?? "Muse AI" }), variant: "success" });
			await refresh();
		} finally {
			setLoggingIn(false);
		}
	};

	const handleTestAccount = async (accountId: string) => {
		setBusyId(accountId);
		try {
			const res = await window.vetta.musang.testAccount(accountId);
			if (!res.ok) {
				showToast({ message: res.error || res.message || t("musang.proxyTestFailed"), variant: "error" });
				return;
			}
			showToast({ message: res.message || t("musang.serverOnline"), variant: "success" });
			await refresh();
		} finally {
			setBusyId(null);
		}
	};

	const hasAnyProxy = status?.accounts.some((acc) => Boolean(acc.proxy?.server)) ?? false;
	const reachable = status?.reachable ?? false;
	const activeAccount = status?.accounts.find((acc) => acc.enabled && acc.status === "ready") ?? status?.accounts[0];

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					title={t("musang.shortcutTitle")}
					aria-label={t("musang.shortcutTitle")}
					className="no-drag relative inline-flex h-7 items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
				>
					<span
						className={`h-1.5 w-1.5 shrink-0 rounded-full ${
							!reachable
								? "bg-muted-foreground/50"
								: (status?.accountsReady ?? 0) > 0
									? "bg-emerald-400"
									: "bg-amber-400"
						}`}
					/>
					<Globe className="h-3.5 w-3.5 shrink-0" />
					{reachable && activeAccount && (
						<span className="hidden max-w-[96px] truncate sm:inline">{activeAccount.label}</span>
					)}
					{hasAnyProxy && (
						<span className="hidden rounded bg-primary/15 px-1 text-[9px] font-semibold text-primary md:inline">
							VPN
						</span>
					)}
				</button>
			</PopoverTrigger>
			<PopoverContent align="end" sideOffset={6} className="w-80 rounded-xl border border-border bg-popover p-3 shadow-md">
				<div className="space-y-2.5">
					<div className="flex items-center justify-between gap-2">
						<div className="min-w-0">
							<div className="text-xs font-semibold text-foreground">{t("musang.shortcutHeading")}</div>
							<div className="text-[11px] text-muted-foreground">
								{reachable
									? `${t("musang.serverOnline")} · ${t("musang.poolCount", {
											ready: status?.accountsReady ?? 0,
											total: status?.accountsTotal ?? 0,
										})}`
									: t("musang.serverOffline")}
							</div>
						</div>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 w-7 p-0"
							onClick={() => void refresh()}
							disabled={loading}
							aria-label={t("musang.refresh")}
						>
							<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
						</Button>
					</div>

					{!reachable && <p className="text-[11px] text-muted-foreground">{t("musang.offlineHint")}</p>}

					{reachable && status && status.accounts.length === 0 && (
						<p className="text-[11px] text-muted-foreground">{t("musang.emptyAccounts")}</p>
					)}

					{reachable && status && status.accounts.length > 0 && (
						<div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
							{status.accounts.map((acc) => {
								const isBusy = busyId === acc.id;
								return (
									<div key={acc.id} className="space-y-1.5 rounded-lg border border-border/50 bg-card/50 p-2 text-xs">
										<div className="flex items-center justify-between gap-1.5">
											<span className="truncate font-medium text-foreground">{acc.label}</span>
											{acc.proxyExitIp && (
												<span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
													{acc.proxyExitIp}
												</span>
											)}
										</div>
										<Input
											value={drafts[acc.id] ?? ""}
											onChange={(e) => setDrafts((prev) => ({ ...prev, [acc.id]: e.target.value }))}
											placeholder={t("musang.proxyPlaceholder")}
											aria-label={t("musang.proxyPlaceholder")}
											className="h-7 font-mono text-[11px]"
											disabled={isBusy}
										/>
										<div className="flex items-center gap-1">
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="h-6 px-2 text-[11px]"
												onClick={() => void handleSave(acc.id)}
												disabled={isBusy}
											>
												{t("musang.saveProxy")}
											</Button>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="h-6 px-2 text-[11px]"
												onClick={() => void handleTest(acc.id)}
												disabled={isBusy || (!(drafts[acc.id] ?? "").trim() && !acc.proxy?.server)}
											>
												{t("musang.testProxy")}
											</Button>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="h-6 px-2 text-[11px]"
												onClick={() => void handleTestAccount(acc.id)}
												disabled={isBusy}
											>
												{t("musang.testAccount")}
											</Button>
											{acc.proxy?.server && (
												<Button
													type="button"
													variant="ghost"
													size="sm"
													className="h-6 px-2 text-[11px] text-muted-foreground"
													onClick={() => void handleClear(acc.id)}
													disabled={isBusy}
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

					<div className="flex items-center justify-between gap-2 border-t border-border/40 pt-2">
						<Button
							type="button"
							size="sm"
							className="h-7 px-2.5 text-[11px]"
							onClick={() => void handleLogin()}
							disabled={loggingIn || !reachable}
						>
							<LogIn className="mr-1 h-3 w-3" />
							{loggingIn ? t("musang.loggingIn") : t("musang.loginButton")}
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="h-7 px-2 text-[11px] text-muted-foreground"
							onClick={() => {
								setOpen(false);
								void navigate({ to: "/settings/$tab", params: { tab: "models" } });
							}}
						>
							<Settings2 className="mr-1 h-3 w-3" />
							{t("musang.openSettings")}
						</Button>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	);
}
