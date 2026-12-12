import { NEW_SESSION_TEXTURE_MASK } from "@muse-org/theme-ui/chat/NewSessionBackground";
import { type JSX, type RefObject, useId, useLayoutEffect, useRef, useState } from "react";

/**
 * 对话页的「涂鸦墙纸」底衬。是否为对话页铺这一层由外观设置里的「聊天背景」决定
 * （见 `@shared/theme/chat-background`）；组件自己不知道开关，只负责画。
 *
 * 只是背景纹路，不承载任何语义，因此整层 `aria-hidden` + `pointer-events-none`。
 */

/**
 * 平铺瓦片边长（px）。改动它需要同步调整下面的撒点坐标。
 */
const TILE_SIZE = 240;

/**
 * 对话页的上下渐隐：标题栏和输入框所在的位置只留一丝纹路，中间正文区才铺满。
 * 遮罩只读 alpha，这里的黑色只是 alpha 载体，不参与配色（同 NewSessionBackground 的写法）。
 */
const CHAT_PAGE_FADE =
	"linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 5%, rgba(0,0,0,1) 14%, rgba(0,0,0,1) 74%, rgba(0,0,0,0.35) 94%, rgba(0,0,0,0) 100%)";

/**
 * 这层纹路怎么淡出容器边缘。同一条纹路在不同宿主下需要的遮罩不一样，
 * 所以给的是三个语义档位，而不是让每个宿主自己拼渐变：
 *
 * - `chat`：对话页，上下渐隐，避开标题栏和输入框；
 * - `new-session`：新会话页，与网格/涟漪/流光一样向外淡出（`NEW_SESSION_TEXTURE_MASK`），
 *   换纹理时页面重心才不跳；
 * - `none`：设置页的方格预览，挂遮罩会把大半张卡片遮没。
 */
export type ChatDoodleFade = "chat" | "new-session" | "none";

const FADE_MASKS: Record<ChatDoodleFade, string | undefined> = {
	chat: CHAT_PAGE_FADE,
	"new-session": NEW_SESSION_TEXTURE_MASK,
	none: undefined,
};

interface DoodleLayer {
	readonly key: string;
	/**
	 * 瓦片相对基础图形的放大倍数。单层平铺会留下肉眼可见的方格周期，
	 * 叠一层周期互质（1 : 1.42）、偏移不同的图层就能把重复感打散。
	 */
	readonly tileScale: number;
	readonly offsetX: number;
	readonly offsetY: number;
	readonly opacity: number;
}

const LAYERS: readonly DoodleLayer[] = [
	{ key: "base", tileScale: 1, offsetX: 0, offsetY: 0, opacity: 0.24 },
	{ key: "echo", tileScale: 1.42, offsetX: 97, offsetY: 53, opacity: 0.18 },
];

/**
 * 所有图形共用一条渐变：同一块「彩色玻璃」蒙在整张图上，而不是每个图标各拿一段。
 * 五个停靠点直接用仓库已有的分段色 token（同亮度、等饱和、只靠色相区分），
 * 因此暗色/亮色主题下都是同一套五颜六色，不需要额外硬编码颜色。
 */
const DOODLE_GRADIENT_STOPS = [
	"var(--context-segment-1)",
	"var(--context-segment-2)",
	"var(--context-segment-3)",
	"var(--context-segment-4)",
	"var(--context-segment-5)",
] as const;

interface Glyph {
	readonly paths: readonly string[];
	/** [cx, cy, r] */
	readonly circles?: readonly (readonly [number, number, number])[];
	/** [cx, cy, rx, ry, rotateDeg] */
	readonly ellipses?: readonly (readonly [number, number, number, number, number])[];
}

/**
 * 图形库：手写的细线小图标，全部画在 24×24 的盒子里（盒子中心即旋转中心）。
 * 只用直线、圆弧和二次曲线，保证缩到 1px 以下描边时不会糊成一团。
 */
const GLYPHS = {
	muse: {
		paths: [
			"M5.5 10.5 4.2 4.8 9.2 7.8Z",
			"M18.5 10.5 19.8 4.8 14.8 7.8Z",
			"M5 10.5C5 8.6 6.6 7 8.5 7h7c1.9 0 3.5 1.6 3.5 3.5v4.2c0 2.7-2.2 4.8-4.8 4.8H9.8C7.2 19.5 5 17.4 5 14.7v-4.2Z",
			"M11.2 16.5c.5.5 1.1.5 1.6 0",
		],
		circles: [
			[9.4, 12.6, 1.15],
			[14.6, 12.6, 1.15],
		],
	},
	museMini: {
		paths: [
			"M6.5 10.5 5.4 6 9.5 8.4Z",
			"M17.5 10.5 18.6 6 14.5 8.4Z",
			"M6 10.6C6 9 7.3 7.8 8.9 7.8h6.2c1.6 0 2.9 1.2 2.9 2.8v3.6c0 2.2-1.8 4-4 4h-4c-2.2 0-4-1.8-4-4v-3.6Z",
		],
		circles: [
			[9.8, 12.6, 0.9],
			[14.2, 12.6, 0.9],
		],
	},
	sparkle: { paths: ["M12 4.2q1.2 6.6 7.8 7.8-6.6 1.2-7.8 7.8-1.2-6.6-7.8-7.8 6.6-1.2 7.8-7.8Z"] },
	diamond: { paths: ["M12 5 16.5 12 12 19 7.5 12Z"] },
} satisfies Record<string, Glyph>;

const LAYOUT: readonly (readonly [keyof typeof GLYPHS, number, number, number, number])[] = [
	["muse", 22, 14, 0.9, -14],
	["sparkle", 72, 18, 0.55, 8],
	["museMini", 124, 24, 0.78, 12],
	["diamond", 174, 16, 0.52, -16],
	["muse", 214, 28, 0.85, 16],
	["museMini", 48, 66, 0.8, 18],
	["diamond", 96, 62, 0.48, 14],
	["muse", 148, 70, 0.95, -10],
	["sparkle", 204, 74, 0.6, -12],
	["muse", 24, 118, 0.92, 10],
	["sparkle", 82, 114, 0.52, -18],
	["museMini", 132, 124, 0.82, -14],
	["muse", 192, 120, 0.9, 14],
	["diamond", 52, 168, 0.5, -10],
	["muse", 104, 174, 0.96, 8],
	["sparkle", 162, 166, 0.58, 16],
	["museMini", 210, 178, 0.8, -16],
	["museMini", 28, 212, 0.82, -8],
	["sparkle", 84, 218, 0.5, 12],
	["muse", 142, 214, 0.88, 12],
	["diamond", 196, 216, 0.52, -14],
];

export interface ChatDoodleBackdropProps {
	/** 默认 `chat`：对话页是这层纹路的主场。 */
	readonly fade?: ChatDoodleFade;
}

/**
 * Telegram 风格的涂鸦墙纸：铺满的极细线图标，统一喷一条渐变。
 *
 * 图形的颜色不是逐个上色，而是「先用图形做成遮罩，再整体透过一条渐变」——
 * 所以窗口缩放、换位置时颜色都不会跟着图形跑，像一整块彩色玻璃压在上面。
 *
 * 用内联 `<svg>` 而不是 data URI 背景图：内联 SVG 才吃得到 CSS 变量（data URI 里的
 * SVG 是独立文档，变量不继承）。图形保持 24×24 盒子、`patternUnits=userSpaceOnUse`，
 * 一个 `<rect>` 就铺满整块区域，缩放窗口也不会重排图形。
 */

interface LayerSize {
	readonly width: number;
	readonly height: number;
}

/**
 * 量出底衬的实际像素尺寸，交给 SVG 的遮罩与填充矩形。
 *
 * 不能只写 `100%`：Chromium 会缓存 `<mask>` 里按百分比算出的内容，容器变宽时
 * （例如活动面板打开 → 拖宽 → 关掉）遮罩仍停在旧宽度，多出来的那一截就是空白。
 * 写成具体像素后，尺寸一变属性就变，遮罩随之失效重画。
 */
function useLayerSize(): readonly [RefObject<HTMLDivElement | null>, LayerSize | null] {
	const ref = useRef<HTMLDivElement | null>(null);
	const [size, setSize] = useState<LayerSize | null>(null);

	useLayoutEffect(() => {
		const node = ref.current;
		if (!node) return;
		const update = (width: number, height: number): void => {
			const next = { width: Math.ceil(width), height: Math.ceil(height) };
			setSize((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
		};
		const rect = node.getBoundingClientRect();
		update(rect.width, rect.height);
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver((entries) => {
			const box = entries[0]?.contentRect;
			if (box) update(box.width, box.height);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	return [ref, size];
}

export function ChatDoodleBackdrop({ fade = "chat" }: ChatDoodleBackdropProps): JSX.Element {
	const [containerRef, size] = useLayerSize();
	// 量到之前（首帧、jsdom）退回百分比，不影响首屏。
	const width = size && size.width > 0 ? size.width : "100%";
	const height = size && size.height > 0 ? size.height : "100%";
	const rawId = useId();
	const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
	const mask = FADE_MASKS[fade];
	const gradientId = `chat-doodle-gradient-${id}`;
	const layers = LAYERS.map((layer) => ({
		...layer,
		tileSize: TILE_SIZE * layer.tileScale,
		patternId: `chat-doodle-pattern-${id}-${layer.key}`,
		maskId: `chat-doodle-mask-${id}-${layer.key}`,
	}));

	return (
		<div
			ref={containerRef}
			aria-hidden
			className="pointer-events-none absolute inset-0 overflow-hidden"
			style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
		>
			<svg className="h-full w-full" fill="none">
				<defs>
					{layers.map((layer) => (
						<pattern
							key={layer.patternId}
							id={layer.patternId}
							width={layer.tileSize}
							height={layer.tileSize}
							patternUnits="userSpaceOnUse"
							patternTransform={`translate(${layer.offsetX} ${layer.offsetY})`}
							// 遮罩只看亮度，白色即“看得见”；这里的白不是主题色，是 alpha。
							stroke="white"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<g transform={`scale(${layer.tileScale})`}>
								{LAYOUT.map(([name, x, y, scale, rotate]) => {
									const glyph: Glyph = GLYPHS[name];
									return (
										<g
											// 撒点表是静态常量，位置即身份。
											key={`${name}-${x}-${y}`}
											transform={`translate(${x} ${y}) scale(${scale}) rotate(${rotate} 12 12)`}
											// 外层已经放大过，这里补偿回去，描边才稳定在 1px 以内。
											strokeWidth={1 / layer.tileScale}
										>
											{glyph.paths.map((path) => (
												<path key={path} d={path} />
											))}
											{glyph.circles?.map(([cx, cy, r]) => (
												<circle key={`${cx}-${cy}-${r}`} cx={cx} cy={cy} r={r} />
											))}
											{glyph.ellipses?.map(([cx, cy, rx, ry, degree]) => (
												<ellipse
													key={`${cx}-${cy}-${rx}-${ry}`}
													cx={cx}
													cy={cy}
													rx={rx}
													ry={ry}
													transform={`rotate(${degree} ${cx} ${cy})`}
												/>
											))}
										</g>
									);
								})}
							</g>
						</pattern>
					))}
					{layers.map((layer) => (
						<mask
							key={layer.maskId}
							id={layer.maskId}
							maskUnits="userSpaceOnUse"
							x={0}
							y={0}
							width={width}
							height={height}
						>
							<rect width={width} height={height} fill={`url(#${layer.patternId})`} />
						</mask>
					))}
					<linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
						{DOODLE_GRADIENT_STOPS.map((color, index) => (
							<stop
								key={color}
								offset={`${(index / (DOODLE_GRADIENT_STOPS.length - 1)) * 100}%`}
								style={{ stopColor: color }}
							/>
						))}
					</linearGradient>
				</defs>
				{layers.map((layer) => (
					<rect
						key={layer.maskId}
						width={width}
						height={height}
						fill={`url(#${gradientId})`}
						mask={`url(#${layer.maskId})`}
						style={{ opacity: layer.opacity }}
					/>
				))}
			</svg>
		</div>
	);
}
