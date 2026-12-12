import { cn } from "@shared/lib/utils";
import { focusInputRequestAtom, inputValueAtom } from "@shared/store/atoms";
import { useAtomValue, useSetAtom } from "jotai";
import { Clapperboard, Code2, ImagePlus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { inputBlankAtom } from "../input-bar/editor/tokens/projectionAtoms";

interface StarterPromptItem {
	readonly id: "createImage" | "createVideo" | "buildUi" | "brainstorm";
	readonly icon: typeof ImagePlus;
	readonly accentClass: string;
}

const STARTER_ITEMS: readonly StarterPromptItem[] = [
	{
		id: "createImage",
		icon: ImagePlus,
		accentClass: "text-primary",
	},
	{
		id: "createVideo",
		icon: Clapperboard,
		accentClass: "text-chart-2",
	},
	{
		id: "buildUi",
		icon: Code2,
		accentClass: "text-chart-5",
	},
	{
		id: "brainstorm",
		icon: Sparkles,
		accentClass: "text-chart-4",
	},
] as const;

export interface NewSessionStarterPromptsProps {
	readonly hidden?: boolean;
	readonly className?: string;
}

/**
 * Quick-start prompt chips below the new-session composer.
 * Clicking a chip populates the input draft and focuses the editor.
 */
export function NewSessionStarterPrompts({
	hidden = false,
	className,
}: NewSessionStarterPromptsProps): JSX.Element | null {
	const { t } = useTranslation("chat");
	const isBlank = useAtomValue(inputBlankAtom);
	const setInputValue = useSetAtom(inputValueAtom);
	const requestFocus = useSetAtom(focusInputRequestAtom);

	if (hidden || !isBlank) return null;

	const handleSelect = (prompt: string) => {
		setInputValue(prompt);
		requestFocus((count) => count + 1);
	};

	return (
		<div
			className={cn(
				"mx-auto mt-3 flex w-full max-w-2xl flex-wrap items-center justify-center gap-2",
				className,
			)}
			data-testid="new-session-starter-prompts"
		>
			{STARTER_ITEMS.map(({ id, icon: Icon, accentClass }) => {
				const label = t(`newSession.starterPrompts.${id}.label`);
				const prompt = t(`newSession.starterPrompts.${id}.prompt`);
				return (
					<button
						key={id}
						type="button"
						onClick={() => handleSelect(prompt)}
						title={prompt}
						className="group inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/65 px-3 py-1.5 text-[12px] font-medium text-muted-foreground backdrop-blur-sm transition-all duration-150 hover:border-primary/40 hover:bg-accent/70 hover:text-foreground hover:shadow-[0_4px_16px_-6px_color-mix(in_srgb,var(--primary)_35%,transparent)]"
					>
						<Icon className={cn("h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110", accentClass)} />
						<span>{label}</span>
					</button>
				);
			})}
		</div>
	);
}
