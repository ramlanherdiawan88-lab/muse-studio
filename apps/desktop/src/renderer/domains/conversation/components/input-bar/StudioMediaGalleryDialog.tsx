import type { MusangMediaItem } from "@preload/api.js";
import { Button } from "@shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@shared/components/ui/dialog";
import { activeSessionAtom } from "@shared/store/atoms";
import { showToast } from "@shared/store/toast-atoms";
import { useAtomValue } from "jotai";
import { Clapperboard, FolderDown, ImageIcon, MessageSquarePlus, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface StudioMediaGalleryDialogProps {
	readonly open: boolean;
	readonly onOpenChange: (open: boolean) => void;
	readonly onUseInChat?: (item: MusangMediaItem) => void;
}

export function StudioMediaGalleryDialog({
	open,
	onOpenChange,
	onUseInChat,
}: StudioMediaGalleryDialogProps): JSX.Element {
	const { t } = useTranslation("chat");
	const activeSession = useAtomValue(activeSessionAtom);
	const [items, setItems] = useState<MusangMediaItem[]>([]);
	const [loading, setLoading] = useState(false);
	const [offlineError, setOfflineError] = useState<string | null>(null);
	const [savingName, setSavingName] = useState<string | null>(null);

	const loadMedia = useCallback(async () => {
		if (!window.vetta?.musang?.mediaList) return;
		setLoading(true);
		setOfflineError(null);
		try {
			const res = await window.vetta.musang.mediaList();
			if (!res.ok) {
				setOfflineError(res.error || t("studioGallery.offline"));
				setItems([]);
				return;
			}
			setItems(res.items);
		} catch (err) {
			setOfflineError(err instanceof Error ? err.message : t("studioGallery.offline"));
		} finally {
			setLoading(false);
		}
	}, [t]);

	useEffect(() => {
		if (open) {
			void loadMedia();
		}
	}, [open, loadMedia]);

	const handleSave = async (name: string) => {
		if (!window.vetta?.musang?.saveMediaToFolder) return;
		setSavingName(name);
		try {
			const res = await window.vetta.musang.saveMediaToFolder(name, activeSession?.cwd);
			if (res.cancelled) return;
			if (!res.ok) {
				showToast({ message: res.error || t("studioGallery.saveFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("studioGallery.savedTo", { path: res.filePath ?? "" }), variant: "success" });
		} finally {
			setSavingName(null);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-3xl border-border bg-popover">
				<DialogHeader className="flex flex-row items-center justify-between gap-3 pr-6">
					<div>
						<DialogTitle className="text-base font-semibold">{t("studioGallery.title")}</DialogTitle>
						<p className="text-xs text-muted-foreground">{t("studioGallery.subtitle")}</p>
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-7 gap-1.5 text-xs"
						onClick={() => void loadMedia()}
						disabled={loading}
					>
						<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
						<span>{t("studioGallery.refresh")}</span>
					</Button>
				</DialogHeader>

				{offlineError ? (
					<div className="rounded-xl border border-border/60 bg-card/50 p-6 text-center text-xs text-muted-foreground">
						{offlineError}
					</div>
				) : items.length === 0 && !loading ? (
					<div className="rounded-xl border border-border/60 bg-card/50 p-8 text-center text-xs text-muted-foreground">
						{t("studioGallery.empty")}
					</div>
				) : (
					<div className="grid max-h-[62vh] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3">
						{items.map((item) => {
							const isSaving = savingName === item.name;
							return (
								<div
									key={item.name}
									className="flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card/70"
								>
									<div className="relative aspect-square w-full overflow-hidden bg-background/60">
										{item.kind === "video" ? (
											<video
												src={item.url}
												poster={item.thumbnailUrl ?? undefined}
												controls
												className="h-full w-full object-cover"
											/>
										) : (
											<img
												src={item.url}
												alt={item.prompt || item.name}
												className="h-full w-full object-cover"
												loading="lazy"
											/>
										)}
										<span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-foreground backdrop-blur-sm">
											{item.kind === "video" ? (
												<Clapperboard className="h-3 w-3 text-chart-2" />
											) : (
												<ImageIcon className="h-3 w-3 text-primary" />
											)}
											<span>{item.kind}</span>
										</span>
									</div>
									<div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
										<p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
											{item.prompt || item.name}
										</p>
										<div className="flex items-center gap-1.5">
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="h-7 flex-1 gap-1 px-2 text-[11px]"
												onClick={() => void handleSave(item.name)}
												disabled={isSaving}
											>
												<FolderDown className="h-3 w-3" />
												<span>{t("studioGallery.saveToFolder")}</span>
											</Button>
											{onUseInChat && (
												<Button
													type="button"
													variant="secondary"
													size="sm"
													className="h-7 gap-1 px-2 text-[11px]"
													onClick={() => {
														onUseInChat(item);
														onOpenChange(false);
													}}
													title={t("studioGallery.useAsReference")}
												>
													<MessageSquarePlus className="h-3 w-3" />
												</Button>
											)}
										</div>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
