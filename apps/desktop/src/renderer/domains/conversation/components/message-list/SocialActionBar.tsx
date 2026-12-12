import { showToast } from "@shared/store/toast-atoms";
import { FileDown, GitBranch } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export function SocialActionBar({ getText }: { readonly getText: () => string }): JSX.Element {
	const { t } = useTranslation("chat");
	const [busy, setBusy] = useState<"file" | "gist" | null>(null);

	const handleSaveMarkdown = async () => {
		const text = getText().trim();
		if (!text || !window?.vetta?.musang?.saveCodeFile) return;
		setBusy("file");
		try {
			const res = await window.vetta.musang.saveCodeFile({
				code: text,
				language: "markdown",
			});
			if (res.ok && res.filePath) {
				showToast({ message: t("messageList.socialActions.savedFile", { path: res.filePath }), variant: "success" });
			} else if (!res.cancelled && res.error) {
				showToast({ message: res.error, variant: "error" });
			}
		} catch (err) {
			showToast({
				message: err instanceof Error ? err.message : t("messageList.socialActions.actionFailed"),
				variant: "error",
			});
		} finally {
			setBusy(null);
		}
	};

	const handlePublishGist = async () => {
		const text = getText().trim();
		if (!text || !window?.vetta?.connectors?.publishGist) return;
		setBusy("gist");
		try {
			const res = await window.vetta.connectors.publishGist(text, `muse-draft-${Date.now()}`);
			if (!res.ok) {
				const msg = res.error?.includes("not connected")
					? t("messageList.socialActions.gistConnectHint")
					: res.error || t("messageList.socialActions.actionFailed");
				showToast({ message: msg, variant: "warning" });
				return;
			}
			const url = res.data?.html_url;
			if (url) {
				void navigator.clipboard?.writeText(url);
			}
			showToast({ message: t("messageList.socialActions.savedGist"), variant: "success" });
		} catch (err) {
			showToast({
				message: err instanceof Error ? err.message : t("messageList.socialActions.actionFailed"),
				variant: "error",
			});
		} finally {
			setBusy(null);
		}
	};

	return (
		<div className="inline-flex items-center gap-1">
			<button
				type="button"
				onClick={() => void handleSaveMarkdown()}
				disabled={busy !== null}
				className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
				title={t("messageList.socialActions.saveFile")}
			>
				<FileDown className="h-3 w-3" />
				<span>{t("messageList.socialActions.saveFile")}</span>
			</button>
			<button
				type="button"
				onClick={() => void handlePublishGist()}
				disabled={busy !== null}
				className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
				title={t("messageList.socialActions.saveGist")}
			>
				<GitBranch className="h-3 w-3" />
				<span>{t("messageList.socialActions.saveGist")}</span>
			</button>
		</div>
	);
}
