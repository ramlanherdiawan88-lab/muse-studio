import type { MusangBrowserLiveStatus } from "@preload/api.js";
import { Button } from "@shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@shared/components/ui/dialog";
import { Input } from "@shared/components/ui/input";
import { activeSessionAtom } from "@shared/store/atoms";
import { showToast } from "@shared/store/toast-atoms";
import { useAtomValue } from "jotai";
import { FolderOpen, Globe, Monitor, MonitorPlay, Play, RefreshCw, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export function MuseLivePreviewButton(): JSX.Element {
	const { t } = useTranslation("chat");
	const activeSession = useAtomValue(activeSessionAtom);
	const [open, setOpen] = useState(false);
	const [activeTab, setActiveTab] = useState<"local" | "browser">("local");
	const [loading, setLoading] = useState(false);
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [rootDir, setRootDir] = useState<string>("");
	const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
	const [reloadKey, setReloadKey] = useState(0);

	const [browserTask, setBrowserTask] = useState("");
	const [startingBrowser, setStartingBrowser] = useState(false);
	const [browserLive, setBrowserLive] = useState<MusangBrowserLiveStatus | null>(null);

	const refreshBrowserLive = useCallback(async () => {
		if (!window.vetta?.musang?.browserLiveStatus) return;
		try {
			const next = await window.vetta.musang.browserLiveStatus();
			setBrowserLive(next);
		} catch {
			// Ignore transient poll errors
		}
	}, []);

	useEffect(() => {
		if (!open || activeTab !== "browser") return;
		void refreshBrowserLive();
		const timer = window.setInterval(() => {
			void refreshBrowserLive();
		}, 1200);
		return () => window.clearInterval(timer);
	}, [open, activeTab, refreshBrowserLive]);

	const launchLocalPreview = async (forcePick = false) => {
		if (!window.vetta?.musang?.startLivePreview || loading) return;
		setLoading(true);
		try {
			const res = await window.vetta.musang.startLivePreview(activeSession?.cwd, forcePick);
			if (res.cancelled) return;
			if (!res.ok || !res.url) {
				if (!forcePick) {
					setActiveTab("browser");
					setOpen(true);
					return;
				}
				showToast({ message: res.error || t("livePreview.failed"), variant: "error" });
				return;
			}
			setPreviewUrl(res.url);
			setRootDir(res.rootDir ?? "");
			setReloadKey((k) => k + 1);
			setActiveTab("local");
			setOpen(true);
		} finally {
			setLoading(false);
		}
	};

	const handleButtonClick = async () => {
		if (activeSession?.cwd) {
			await launchLocalPreview(false);
			return;
		}
		setActiveTab("browser");
		setOpen(true);
	};

	const handleRunBrowserTask = async () => {
		const trimmed = browserTask.trim();
		if (!trimmed || startingBrowser || !window.vetta?.musang?.browserStart) return;
		setStartingBrowser(true);
		try {
			const res = await window.vetta.musang.browserStart(trimmed);
			if (!res.ok) {
				showToast({ message: res.error || t("livePreview.failed"), variant: "error" });
				return;
			}
			await refreshBrowserLive();
		} finally {
			setStartingBrowser(false);
		}
	};

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (!nextOpen) {
			void window.vetta?.musang?.stopLivePreview?.();
			setPreviewUrl(null);
		}
	};

	return (
		<>
			<button
				type="button"
				onClick={() => void handleButtonClick()}
				disabled={loading}
				title={t("livePreview.buttonTitle")}
				aria-label={t("livePreview.buttonTitle")}
				className="no-drag inline-flex h-7 items-center gap-1 rounded-full border border-border/60 bg-card/60 px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground disabled:opacity-50"
			>
				<MonitorPlay className="h-3.5 w-3.5 text-primary" />
				<span className="hidden sm:inline">{t("livePreview.buttonLabel")}</span>
			</button>

			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent className="flex h-[84vh] max-w-5xl flex-col gap-2 border-border bg-popover p-3">
					<DialogHeader className="flex flex-row items-center justify-between gap-2 pr-8">
						<div className="flex items-center gap-3 min-w-0">
							<DialogTitle className="shrink-0 text-sm font-semibold">{t("livePreview.title")}</DialogTitle>
							<div className="inline-flex rounded-lg border border-border/70 bg-background/60 p-0.5 text-[11px]">
								<button
									type="button"
									onClick={() => setActiveTab("local")}
									className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
										activeTab === "local"
											? "bg-primary/15 text-foreground"
											: "text-muted-foreground hover:text-foreground"
									}`}
								>
									{t("livePreview.tabLocalWeb")}
								</button>
								<button
									type="button"
									onClick={() => setActiveTab("browser")}
									className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
										activeTab === "browser"
											? "bg-primary/15 text-foreground"
											: "text-muted-foreground hover:text-foreground"
									}`}
								>
									<Globe className="h-3 w-3 text-chart-2" />
									<span>{t("livePreview.tabBrowser")}</span>
									{browserLive?.running && (
										<span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
									)}
								</button>
							</div>
							{activeTab === "local" && rootDir && (
								<p className="truncate font-mono text-[11px] text-muted-foreground">{rootDir}</p>
							)}
						</div>
						{activeTab === "local" && (
							<div className="flex items-center gap-1">
								<Button
									type="button"
									variant={viewport === "desktop" ? "secondary" : "ghost"}
									size="sm"
									className="h-7 px-2 text-[11px]"
									onClick={() => setViewport("desktop")}
									aria-label={t("livePreview.desktop")}
									title={t("livePreview.desktop")}
								>
									<Monitor className="h-3.5 w-3.5" />
								</Button>
								<Button
									type="button"
									variant={viewport === "mobile" ? "secondary" : "ghost"}
									size="sm"
									className="h-7 px-2 text-[11px]"
									onClick={() => setViewport("mobile")}
									aria-label={t("livePreview.mobile")}
									title={t("livePreview.mobile")}
								>
									<Smartphone className="h-3.5 w-3.5" />
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 gap-1 px-2 text-[11px]"
									onClick={() => setReloadKey((k) => k + 1)}
									disabled={!previewUrl}
								>
									<RefreshCw className="h-3 w-3" />
									<span>{t("livePreview.refresh")}</span>
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 gap-1 px-2 text-[11px]"
									onClick={() => void launchLocalPreview(true)}
								>
									<FolderOpen className="h-3 w-3" />
									<span>{t("livePreview.openFolder")}</span>
								</Button>
							</div>
						)}
					</DialogHeader>

					{activeTab === "local" ? (
						<div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-background/80 p-2">
							{previewUrl ? (
								<iframe
									key={`${previewUrl}:${reloadKey}`}
									src={previewUrl}
									title={t("livePreview.title")}
									className={`h-full rounded-lg border border-border/50 bg-white transition-all duration-200 ${
										viewport === "mobile" ? "w-[390px] max-w-full shadow-lg" : "w-full"
									}`}
								/>
							) : (
								<div className="flex flex-col items-center gap-3 text-center">
									<p className="text-xs text-muted-foreground">{t("livePreview.openFolder")}</p>
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="gap-1.5 text-xs"
										onClick={() => void launchLocalPreview(true)}
									>
										<FolderOpen className="h-3.5 w-3.5" />
										<span>{t("livePreview.openFolder")}</span>
									</Button>
								</div>
							)}
						</div>
					) : (
						<div className="flex min-h-0 flex-1 flex-col gap-2">
							<div className="flex items-center gap-2">
								<Input
									value={browserTask}
									onChange={(e) => setBrowserTask(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											void handleRunBrowserTask();
										}
									}}
									placeholder={t("livePreview.browserTaskPlaceholder")}
									aria-label={t("livePreview.browserTaskPlaceholder")}
									className="h-8 text-xs"
								/>
								<Button
									type="button"
									size="sm"
									className="h-8 shrink-0 gap-1.5 px-3 text-xs"
									onClick={() => void handleRunBrowserTask()}
									disabled={startingBrowser || !browserTask.trim() || browserLive?.running}
								>
									<Play className="h-3.5 w-3.5" />
									<span>
										{browserLive?.running ? t("livePreview.browserRunning") : t("livePreview.browserRun")}
									</span>
								</Button>
							</div>

							{(browserLive?.url || browserLive?.step || browserLive?.running) && (
								<div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card/60 px-2.5 py-1.5 text-[11px]">
									<span className="truncate font-mono text-muted-foreground">
										{browserLive.url || browserLive.task}
									</span>
									<span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 font-medium text-primary">
										{t("livePreview.browserStep", { step: browserLive.step })}
									</span>
								</div>
							)}

							<div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-background/80 p-2">
								{browserLive?.screenshotUrl ? (
									<img
										src={browserLive.screenshotUrl}
										alt={browserLive.url || t("livePreview.tabBrowser")}
										className="max-h-full max-w-full rounded-lg border border-border/50 object-contain"
									/>
								) : (
									<p className="max-w-md text-center text-xs text-muted-foreground">
										{t("livePreview.browserEmpty")}
									</p>
								)}
							</div>

							{(browserLive?.result || browserLive?.error) && (
								<div className="max-h-28 overflow-y-auto rounded-lg border border-border/60 bg-card/70 p-2.5 text-xs text-foreground">
									{browserLive.error ? (
										<span className="text-destructive">{browserLive.error}</span>
									) : (
										<p className="whitespace-pre-wrap">{browserLive.result}</p>
									)}
								</div>
							)}
						</div>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
