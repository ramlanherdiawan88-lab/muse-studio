import { ExodeUICanvas } from "exodeui";
import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";

export type AuraMascotMood = "idle" | "thinking" | "working" | "waiting_input" | "success" | "paused" | "error";

export interface AuraMascotProps {
	/** Optional `.bexode` / `.exode` asset URL from exode-interactive-mascots. */
	exodeSrc?: string;
	mood?: AuraMascotMood;
	size?: number;
	className?: string;
	onClick?: () => void;
}

/**
 * Interactive Aura-themed mascot.
 *
 * Uses `ExodeUICanvas` from `exodeui` when a `.bexode`/`.exode` asset is
 * provided; otherwise renders a zero-network interactive SVG mascot with
 * real-time cursor eye tracking, blinking, and click reactions styled to
 * match Aura Theme (#a277ff / #61ffca / #1f1e28).
 */
export function AuraMascot({
	exodeSrc,
	mood = "idle",
	size = 88,
	className,
	onClick,
}: AuraMascotProps): JSX.Element {
	const containerRef = useRef<HTMLDivElement>(null);
	const [gaze, setGaze] = useState({ x: 0, y: 0 });
	const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
	const [blinking, setBlinking] = useState(false);
	const [excited, setExcited] = useState(false);
	const [exodeFailed, setExodeFailed] = useState(false);

	useEffect(() => {
		const handlePointerMove = (event: PointerEvent) => {
			setMousePos({ x: event.clientX, y: event.clientY });
			const rect = containerRef.current?.getBoundingClientRect();
			if (!rect) return;
			const cx = rect.left + rect.width / 2;
			const cy = rect.top + rect.height / 2;
			const dx = Math.max(-1, Math.min(1, (event.clientX - cx) / 260));
			const dy = Math.max(-1, Math.min(1, (event.clientY - cy) / 260));
			setGaze({ x: dx, y: dy });
		};
		window.addEventListener("pointermove", handlePointerMove, { passive: true });
		return () => window.removeEventListener("pointermove", handlePointerMove);
	}, []);

	useEffect(() => {
		const timer = window.setInterval(() => {
			setBlinking(true);
			window.setTimeout(() => setBlinking(false), 140);
		}, 3800);
		return () => window.clearInterval(timer);
	}, []);

	const handlePress = () => {
		setExcited(true);
		window.setTimeout(() => setExcited(false), 650);
		onClick?.();
	};

	const useExode = Boolean(exodeSrc) && !exodeFailed;
	const pupilOffsetX = gaze.x * 3.4;
	const pupilOffsetY = gaze.y * 2.6;
	const eyeColor = mood === "error" ? "#ff6767" : mood === "thinking" || mood === "working" ? "#ffca85" : "#61ffca";

	return (
		<div
			ref={containerRef}
			role="button"
			tabIndex={0}
			aria-label="Muse Studio Mascot"
			onClick={handlePress}
			onKeyDown={(e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					handlePress();
				}
			}}
			style={{ width: size, height: size }}
			className={cn(
				"group relative inline-flex cursor-pointer select-none items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95",
				excited && "-translate-y-1.5 scale-105",
				className,
			)}
		>
			{useExode && exodeSrc ? (
				<ExodeUICanvas
					src={exodeSrc}
					mouseX={mousePos.x}
					mouseY={mousePos.y}
					interactive
					autoPlay
					onLog={(_msg, level) => {
						if (level === "error") setExodeFailed(true);
					}}
					style={{ width: size, height: size }}
				/>
			) : (
				<svg
					viewBox="0 0 120 120"
					width={size}
					height={size}
					className="overflow-visible"
					aria-hidden="true"
				>
					<defs>
						<radialGradient id="aura-mascot-glow" cx="50%" cy="50%" r="50%">
							<stop offset="0%" stopColor="#a277ff" stopOpacity="0.32" />
							<stop offset="100%" stopColor="#a277ff" stopOpacity="0" />
						</radialGradient>
					</defs>
					<circle cx="60" cy="64" r="52" fill="url(#aura-mascot-glow)" />

					{/* Ears */}
					<path d="M28 48 L22 20 L46 34 Z" fill="#29263c" stroke="#a277ff" strokeWidth="2.2" strokeLinejoin="round" />
					<path d="M92 48 L98 20 L74 34 Z" fill="#29263c" stroke="#a277ff" strokeWidth="2.2" strokeLinejoin="round" />
					<path d="M30 42 L27 26 L41 35 Z" fill="#a277ff" opacity="0.35" />
					<path d="M90 42 L93 26 L79 35 Z" fill="#a277ff" opacity="0.35" />

					{/* Head / Body */}
					<rect
						x="22"
						y="32"
						width="76"
						height="66"
						rx="32"
						fill="#1f1e28"
						stroke="#a277ff"
						strokeWidth="2.4"
					/>
					{/* Visor */}
					<rect x="31" y="47" width="58" height="32" rx="16" fill="#15141b" stroke="#2e2b42" strokeWidth="1.5" />

					{/* Eyes */}
					<g transform={`translate(${pupilOffsetX}, ${pupilOffsetY})`}>
						{blinking ? (
							<>
								<line x1="40" y1="63" x2="52" y2="63" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
								<line x1="68" y1="63" x2="80" y2="63" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
							</>
						) : excited ? (
							<>
								<path d="M40 65 Q46 56 52 65" fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
								<path d="M68 65 Q74 56 80 65" fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
							</>
						) : (
							<>
								<circle cx="46" cy="63" r="6.2" fill={eyeColor} />
								<circle cx="74" cy="63" r="6.2" fill={eyeColor} />
								<circle cx="48" cy="61" r="2" fill="#edecee" />
								<circle cx="76" cy="61" r="2" fill="#edecee" />
							</>
						)}
					</g>

					{/* Mouth / Beak */}
					{excited ? (
						<path d="M54 84 Q60 91 66 84" fill="none" stroke="#f694ff" strokeWidth="2.4" strokeLinecap="round" />
					) : (
						<path d="M56 85 Q60 88 64 85" fill="none" stroke="#a277ff" strokeWidth="2.2" strokeLinecap="round" />
					)}

					{/* Forehead gem */}
					<polygon points="60,36 64,41 60,46 56,41" fill="#61ffca" opacity={mood === "thinking" ? "1" : "0.8"} />
				</svg>
			)}
		</div>
	);
}
