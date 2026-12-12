import type { MouseEvent, PointerEvent, ReactNode } from "react";
import { useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { FolderDown } from "lucide-react";
import { CodeBlockCopyButtonView } from "@muse-org/theme-ui/shared";
import { useCodeClipboard } from "@shared/hooks/useCodeClipboard";
import { activeSessionAtom } from "@shared/store/atoms";
import { showToast } from "@shared/store/toast-atoms";

interface CodeBlockCopyButtonProps {
	children: ReactNode;
	language?: string;
	code: string;
}

/** Desktop adapter: clipboard + save-to-file actions; copy chrome in theme-ui. */
export function CodeBlockCopyButton({ children, language, code }: CodeBlockCopyButtonProps): JSX.Element {
	const { t } = useTranslation("chat");
	const { copied, copy } = useCodeClipboard(code);
	const activeSession = useAtomValue(activeSessionAtom);
	const [saving, setSaving] = useState(false);

	const stopEvent = (event: MouseEvent<HTMLButtonElement> | PointerEvent<HTMLButtonElement>): void => {
		event.preventDefault();
		event.stopPropagation();
	};

	const handleSaveFile = async (event: MouseEvent<HTMLButtonElement>): Promise<void> => {
		stopEvent(event);
		if (saving || !window.vetta?.musang?.saveCodeFile) return;
		setSaving(true);
		try {
			const res = await window.vetta.musang.saveCodeFile({
				code,
				language,
				defaultDir: activeSession?.cwd,
			});
			if (res.cancelled) return;
			if (!res.ok) {
				showToast({ message: res.error || t("codeBlock.saveFailed"), variant: "error" });
				return;
			}
			showToast({ message: t("codeBlock.savedToFile", { path: res.filePath ?? "" }), variant: "success" });
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="group/code-block relative">
			<button
				type="button"
				onPointerDown={stopEvent}
				onMouseDown={stopEvent}
				onClick={(e) => void handleSaveFile(e)}
				disabled={saving}
				aria-label={t("codeBlock.saveToFile")}
				title={t("codeBlock.saveToFile")}
				className="absolute right-10 top-2 z-20 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border/60 bg-background/90 text-muted-foreground opacity-0 shadow-sm transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover/code-block:opacity-100 disabled:opacity-50"
			>
				<FolderDown className="h-3.5 w-3.5" />
			</button>
			<CodeBlockCopyButtonView
				copied={copied}
				onCopy={() => {
					void copy();
				}}
				labels={{ copy: "Copy code", copied: "Copied" }}
			>
				{children}
			</CodeBlockCopyButtonView>
		</div>
	);
}
