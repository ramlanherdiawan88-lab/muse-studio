import { Popover, PopoverContent, PopoverTrigger } from "@shared/components/ui/popover";
import { focusInputRequestAtom } from "@shared/store/atoms";
import { useSetAtom } from "jotai";
import { Bookmark, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	addSavedPrompt,
	extractPromptVariables,
	filterSavedPrompts,
	interpolatePromptVariables,
	loadSavedPrompts,
	removeSavedPrompt,
	type SavedPrompt,
} from "./prompt-library-store";
import type { InputBarModel } from "./types";

/**
 * Toolbar popover for managing and inserting reusable user prompts.
 */
export function InputBarPromptLibraryAction({ model }: { readonly model: InputBarModel }): JSX.Element | null {
	const { t } = useTranslation("chat");
	const requestFocus = useSetAtom(focusInputRequestAtom);
	const [open, setOpen] = useState(false);
	const [prompts, setPrompts] = useState<SavedPrompt[]>(() => loadSavedPrompts());
	const [query, setQuery] = useState("");
	const [creating, setCreating] = useState(false);
	const [draftTitle, setDraftTitle] = useState("");
	const [draftContent, setDraftContent] = useState("");
	const [pendingPrompt, setPendingPrompt] = useState<SavedPrompt | null>(null);
	const [varValues, setVarValues] = useState<Record<string, string>>({});

	const filtered = useMemo(() => filterSavedPrompts(prompts, query), [prompts, query]);
	const pendingVars = useMemo(
		() => (pendingPrompt ? extractPromptVariables(pendingPrompt.content) : []),
		[pendingPrompt],
	);

	if (!model.hasSession) return null;

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (nextOpen) {
			setPrompts(loadSavedPrompts());
			setCreating(false);
			setPendingPrompt(null);
			setVarValues({});
			setQuery("");
		}
	};

	const startCreate = () => {
		setDraftTitle("");
		setDraftContent((model.editor?.value ?? "").trim());
		setPendingPrompt(null);
		setCreating(true);
	};

	const handleSave = () => {
		if (!draftTitle.trim() || !draftContent.trim()) return;
		const next = addSavedPrompt(draftTitle, draftContent);
		setPrompts(next);
		setCreating(false);
		setDraftTitle("");
		setDraftContent("");
	};

	const handleDelete = (id: string) => {
		setPrompts(removeSavedPrompt(id));
	};

	const applyToEditor = (content: string) => {
		model.editor?.onValueChange?.(content);
		requestFocus((count) => count + 1);
		setPendingPrompt(null);
		setVarValues({});
		setOpen(false);
	};

	const handleSelectPrompt = (item: SavedPrompt) => {
		const vars = extractPromptVariables(item.content);
		if (vars.length === 0) {
			applyToEditor(item.content);
			return;
		}
		setPendingPrompt(item);
		setVarValues(Object.fromEntries(vars.map((name) => [name, ""])));
	};

	const handleInsertWithVariables = () => {
		if (!pendingPrompt) return;
		applyToEditor(interpolatePromptVariables(pendingPrompt.content, varValues));
	};

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<PopoverTrigger asChild>
				<button
					type="button"
					title={t("promptLibrary.triggerTitle")}
					aria-label={t("promptLibrary.triggerTitle")}
					className="relative inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				>
					<Bookmark className="h-3.5 w-3.5" />
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				side="top"
				sideOffset={8}
				className="w-80 rounded-xl border border-border bg-popover p-2.5 shadow-lg"
			>
				<div className="mb-2 flex items-center justify-between gap-2">
					<span className="text-xs font-semibold text-foreground">
						{pendingPrompt ? t("promptLibrary.fillVariablesTitle") : t("promptLibrary.title")}
					</span>
					{!creating && !pendingPrompt && (
						<button
							type="button"
							onClick={startCreate}
							className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
						>
							<Plus className="h-3 w-3" />
							<span>{t("promptLibrary.newPrompt")}</span>
						</button>
					)}
				</div>

				{pendingPrompt ? (
					<div className="space-y-2">
						<div className="truncate text-[11px] font-medium text-muted-foreground">{pendingPrompt.title}</div>
						<div className="max-h-48 space-y-2 overflow-y-auto pr-0.5">
							{pendingVars.map((varName) => (
								<label key={varName} className="block space-y-1">
									<span className="text-[11px] font-medium text-foreground">{varName}</span>
									<input
										type="text"
										value={varValues[varName] ?? ""}
										onChange={(e) => setVarValues((prev) => ({ ...prev, [varName]: e.target.value }))}
										placeholder={t("promptLibrary.variablePlaceholder", { name: varName })}
										aria-label={varName}
										className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
									/>
								</label>
							))}
						</div>
						<div className="flex items-center justify-end gap-1.5 pt-1">
							<button
								type="button"
								onClick={() => setPendingPrompt(null)}
								className="rounded-md px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								{t("promptLibrary.back")}
							</button>
							<button
								type="button"
								onClick={handleInsertWithVariables}
								className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
							>
								{t("promptLibrary.insert")}
							</button>
						</div>
					</div>
				) : creating ? (
					<div className="space-y-2">
						<input
							type="text"
							value={draftTitle}
							onChange={(e) => setDraftTitle(e.target.value)}
							placeholder={t("promptLibrary.titlePlaceholder")}
							aria-label={t("promptLibrary.titlePlaceholder")}
							className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
						/>
						<textarea
							rows={3}
							value={draftContent}
							onChange={(e) => setDraftContent(e.target.value)}
							placeholder={t("promptLibrary.contentPlaceholder")}
							aria-label={t("promptLibrary.contentPlaceholder")}
							className="w-full resize-none rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
						/>
						<div className="flex items-center justify-end gap-1.5">
							<button
								type="button"
								onClick={() => setCreating(false)}
								className="rounded-md px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								{t("promptLibrary.cancel")}
							</button>
							<button
								type="button"
								onClick={handleSave}
								disabled={!draftTitle.trim() || !draftContent.trim()}
								className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-opacity disabled:opacity-45"
							>
								{t("promptLibrary.save")}
							</button>
						</div>
					</div>
				) : (
					<>
						{prompts.length > 0 && (
							<div className="relative mb-2">
								<Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
								<input
									type="text"
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									placeholder={t("promptLibrary.searchPlaceholder")}
									aria-label={t("promptLibrary.searchPlaceholder")}
									className="w-full rounded-lg border border-border/70 bg-background py-1.5 pl-7 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
								/>
							</div>
						)}

						<div className="max-h-56 space-y-1 overflow-y-auto">
							{filtered.length === 0 ? (
								<div className="py-5 text-center text-xs text-muted-foreground">
									{prompts.length === 0 ? t("promptLibrary.empty") : t("promptLibrary.emptySearch")}
								</div>
							) : (
								filtered.map((item) => (
									<div
										key={item.id}
										className="group flex items-start gap-1.5 rounded-lg p-1.5 transition-colors hover:bg-accent/70"
									>
										<button
											type="button"
											onClick={() => handleSelectPrompt(item)}
											className="min-w-0 flex-1 text-left"
										>
											<div className="truncate text-xs font-medium text-foreground">{item.title}</div>
											<div className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
												{item.content}
											</div>
										</button>
										<button
											type="button"
											onClick={() => handleDelete(item.id)}
											title={t("promptLibrary.delete")}
											aria-label={t("promptLibrary.delete")}
											className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100 focus:opacity-100"
										>
											<Trash2 className="h-3 w-3" />
										</button>
									</div>
								))
							)}
						</div>
					</>
				)}
			</PopoverContent>
		</Popover>
	);
}
