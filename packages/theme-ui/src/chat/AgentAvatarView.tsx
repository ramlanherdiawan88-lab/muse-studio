import { cn } from "@muse-org/ui/utils";
import type { JSX } from "react";

export interface AgentAvatarViewProps {
	readonly name: string;
	readonly avatar?: string;
	readonly active?: boolean;
	readonly size?: AgentAvatarSize;
	readonly className?: string;
}

export type AgentAvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "hero";

/** 尺寸 → [外框, 字号]。 */
const SIZE_CLASS: Record<AgentAvatarSize, string> = {
	xs: "h-4 w-4 text-[9px]",
	sm: "h-5 w-5 text-[10px]",
	md: "h-6 w-6 text-[10px]",
	lg: "h-7 w-7 text-[11px]",
	xl: "h-9 w-9 text-[13px]",
	hero: "h-14 w-14 text-[18px]",
};

const AURA_AGENT_PALETTE = [
	{ stroke: "#a277ff", eye: "#61ffca" },
	{ stroke: "#61ffca", eye: "#a277ff" },
	{ stroke: "#f694ff", eye: "#61ffca" },
	{ stroke: "#ffca85", eye: "#82e2ff" },
	{ stroke: "#82e2ff", eye: "#f694ff" },
	{ stroke: "#ff6767", eye: "#ffca85" },
] as const;

function pickAuraColors(name: string): { stroke: string; eye: string } {
	let hash = 0;
	for (let i = 0; i < name.length; i++) {
		hash = (hash * 31 + name.charCodeAt(i)) | 0;
	}
	return AURA_AGENT_PALETTE[Math.abs(hash) % AURA_AGENT_PALETTE.length] ?? AURA_AGENT_PALETTE[0];
}

/**
 * 全应用唯一的 Agent 头像：统一使用 Aura Mascot 风格，按角色名分配 Aura 主题色。
 */
export function AgentAvatarView({
	name,
	active = false,
	size = "md",
	className,
}: AgentAvatarViewProps): JSX.Element {
	const colors = pickAuraColors(name.trim() || "Muse");
	return (
		<span
			aria-hidden="true"
			className={cn(
				"inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#15141b] ring-1 ring-border",
				active && "ring-primary/60",
				SIZE_CLASS[size],
				className,
			)}
		>
			<svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
				<path
					d="M28 50 L22 22 L46 36 Z"
					fill="#29263c"
					stroke={colors.stroke}
					strokeWidth="3"
					strokeLinejoin="round"
				/>
				<path
					d="M92 50 L98 22 L74 36 Z"
					fill="#29263c"
					stroke={colors.stroke}
					strokeWidth="3"
					strokeLinejoin="round"
				/>
				<rect x="22" y="34" width="76" height="64" rx="30" fill="#1f1e28" stroke={colors.stroke} strokeWidth="3" />
				<rect x="31" y="48" width="58" height="30" rx="15" fill="#15141b" />
				<circle cx="46" cy="63" r="6" fill={colors.eye} />
				<circle cx="74" cy="63" r="6" fill={colors.eye} />
				<circle cx="48" cy="61" r="2" fill="#edecee" />
				<circle cx="76" cy="61" r="2" fill="#edecee" />
				<path d="M55 84 Q60 88 65 84" fill="none" stroke={colors.stroke} strokeWidth="2.6" strokeLinecap="round" />
			</svg>
		</span>
	);
}
