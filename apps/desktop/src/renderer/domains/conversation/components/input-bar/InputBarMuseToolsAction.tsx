import { Popover, PopoverContent, PopoverTrigger } from "@shared/components/ui/popover";
import { focusInputRequestAtom } from "@shared/store/atoms";
import { useSetAtom } from "jotai";
import {
	Clapperboard,
	Globe,
	ImagePlus,
	Images,
	Layers,
	LayoutTemplate,
	MessageSquareText,
	Paperclip,
	Plus,
	Sparkles,
	Video,
	Wand2,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StudioMediaGalleryDialog } from "./StudioMediaGalleryDialog";
import type { InputBarModel } from "./types";
import { enhanceVisualPrompt } from "./visual-prompt-enhancer";

const MUSANG_MODE_PREFIXES = ["/gambar", "/video", "/chat", "/browser"] as const;

function applyMusangPrefix(currentValue: string | undefined, prefix: (typeof MUSANG_MODE_PREFIXES)[number]): string {
	const raw = (currentValue ?? "").trimStart();
	const stripped = raw.replace(/^\/(gambar|video|chat|browser)\b\s*/i, "");
	return stripped.length > 0 ? `${prefix} ${stripped}` : `${prefix} `;
}

export function InputBarMuseToolsAction({ model }: { readonly model: InputBarModel }): JSX.Element | null {
	const { t } = useTranslation("chat");
	const requestFocus = useSetAtom(focusInputRequestAtom);
	const [open, setOpen] = useState(false);
	const [galleryOpen, setGalleryOpen] = useState(false);

	if (!model.hasSession) return null;

	const currentText = model.editor?.value ?? "";
	const activePrefix = MUSANG_MODE_PREFIXES.find((p) => currentText.trimStart().toLowerCase().startsWith(p));

	const selectMode = (prefix: (typeof MUSANG_MODE_PREFIXES)[number]) => {
		const nextText = applyMusangPrefix(model.editor?.value, prefix);
		model.editor?.onValueChange?.(nextText);
		requestFocus((c) => c + 1);
		setOpen(false);
	};

	const handleEnhancePrompt = () => {
		const enhanced = enhanceVisualPrompt(model.editor?.value ?? "");
		model.editor?.onValueChange?.(enhanced);
		requestFocus((c) => c + 1);
		setOpen(false);
	};

	const applyPlaybook = (key: "playbookLandingPrompt" | "playbookCreatorPrompt" | "playbookUiCodePrompt") => {
		model.editor?.onValueChange?.(t(`museTools.${key}`));
		requestFocus((c) => c + 1);
		setOpen(false);
	};

	return (
		<>
			<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					title={t("museTools.triggerTitle")}
					aria-label={t("museTools.triggerTitle")}
					className="relative inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				>
					<Plus className="h-4 w-4" />
					{activePrefix && (
						<span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary" />
					)}
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				side="top"
				sideOffset={8}
				className="w-56 rounded-xl border border-border bg-popover p-1.5 shadow-md"
			>
				<div className="space-y-0.5 text-xs">
					<button
						type="button"
						onClick={() => {
							setOpen(false);
							void model.actions.handleSelectFiles();
						}}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
						<span>{t("museTools.uploadFiles")}</span>
					</button>
					<button
						type="button"
						onClick={() => {
							setOpen(false);
							void model.actions.handleSelectImages();
						}}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
						<span>{t("museTools.addImage")}</span>
					</button>

					<div className="my-1 border-t border-border/50" />

					<button
						type="button"
						onClick={() => selectMode("/gambar")}
						className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<span className="flex items-center gap-2.5">
							<Sparkles className="h-3.5 w-3.5 text-primary" />
							<span>{t("museTools.createImage")}</span>
						</span>
						{activePrefix === "/gambar" && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
					</button>
					<button
						type="button"
						onClick={() => selectMode("/video")}
						className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<span className="flex items-center gap-2.5">
							<Clapperboard className="h-3.5 w-3.5 text-primary" />
							<span>{t("museTools.createVideo")}</span>
						</span>
						{activePrefix === "/video" && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
					</button>
					<button
						type="button"
						onClick={() => selectMode("/chat")}
						className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<span className="flex items-center gap-2.5">
							<MessageSquareText className="h-3.5 w-3.5 text-muted-foreground" />
							<span>{t("museTools.chatMode")}</span>
						</span>
						{activePrefix === "/chat" && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
					</button>
					<button
						type="button"
						onClick={() => selectMode("/browser")}
						className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<span className="flex items-center gap-2.5">
							<Globe className="h-3.5 w-3.5 text-chart-2" />
							<span>{t("museTools.browserMode")}</span>
						</span>
						{activePrefix === "/browser" && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
					</button>

					<div className="my-1 border-t border-border/50" />

					<button
						type="button"
						onClick={handleEnhancePrompt}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<Wand2 className="h-3.5 w-3.5 text-chart-2" />
						<span>{t("museTools.enhanceVisualPrompt")}</span>
					</button>
					<button
						type="button"
						onClick={() => {
							setOpen(false);
							setGalleryOpen(true);
						}}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<Images className="h-3.5 w-3.5 text-primary" />
						<span>{t("museTools.openGallery")}</span>
					</button>

					<div className="my-1 border-t border-border/50" />
					<div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
						{t("museTools.playbooksHeading")}
					</div>
					<button
						type="button"
						onClick={() => applyPlaybook("playbookLandingPrompt")}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<LayoutTemplate className="h-3.5 w-3.5 text-primary" />
						<span>{t("museTools.playbookLandingLabel")}</span>
					</button>
					<button
						type="button"
						onClick={() => applyPlaybook("playbookCreatorPrompt")}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<Video className="h-3.5 w-3.5 text-chart-2" />
						<span>{t("museTools.playbookCreatorLabel")}</span>
					</button>
					<button
						type="button"
						onClick={() => applyPlaybook("playbookUiCodePrompt")}
						className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-foreground transition-colors hover:bg-accent"
					>
						<Layers className="h-3.5 w-3.5 text-chart-5" />
						<span>{t("museTools.playbookUiCodeLabel")}</span>
					</button>
				</div>
			</PopoverContent>
		</Popover>
		<StudioMediaGalleryDialog
			open={galleryOpen}
			onOpenChange={setGalleryOpen}
			onUseInChat={(item) => {
				const ref = item.prompt ? `${item.prompt}\n${item.url}` : item.url;
				model.editor?.onValueChange?.(ref);
			}}
		/>
		</>
	);
}
