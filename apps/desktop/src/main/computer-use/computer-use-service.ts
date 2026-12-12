import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CodingAgentRuntimeToolRegistration } from "@muse/coding-agent/runtime";
import type { RuntimeToolDefinition } from "@muse/runtime-core/kernel";
import { app, desktopCapturer, screen } from "electron";
import { createSystemInputAdapter, type SystemInputAdapter } from "../remote-control/system-input.js";

export interface ComputerUseStatus {
	readonly enabled: boolean;
	readonly supported: boolean;
	readonly platform: NodeJS.Platform;
}

export interface ComputerUseConfigFile {
	readonly enabled: boolean;
	readonly updatedAt: number;
}

export type ComputerUseActionInput =
	| { readonly action: "move"; readonly x: number; readonly y: number; readonly normalized?: boolean }
	| {
			readonly action: "click";
			readonly x: number;
			readonly y: number;
			readonly button?: "left" | "right" | "middle";
			readonly doubleClick?: boolean;
			readonly normalized?: boolean;
	  }
	| {
			readonly action: "scroll";
			readonly x: number;
			readonly y: number;
			readonly deltaY: number;
			readonly normalized?: boolean;
	  }
	| { readonly action: "type"; readonly text: string }
	| { readonly action: "key"; readonly code: string };

function defaultConfigPath(): string {
	return path.join(app.getPath("userData"), "computer-use.json");
}

function readConfig(configPath: string): ComputerUseConfigFile {
	if (!fs.existsSync(configPath)) {
		return { enabled: false, updatedAt: 0 };
	}
	try {
		const raw = JSON.parse(fs.readFileSync(configPath, "utf8")) as Partial<ComputerUseConfigFile>;
		return {
			enabled: Boolean(raw.enabled),
			updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
		};
	} catch {
		return { enabled: false, updatedAt: 0 };
	}
}

function writeConfig(configPath: string, enabled: boolean): ComputerUseConfigFile {
	const next: ComputerUseConfigFile = { enabled, updatedAt: Date.now() };
	fs.mkdirSync(path.dirname(configPath), { recursive: true });
	fs.writeFileSync(configPath, JSON.stringify(next, null, 2), "utf8");
	return next;
}

let cachedAdapter: SystemInputAdapter | null = null;
let nextInputSequence = 1;

function nextSequence(): number {
	return nextInputSequence++;
}

function getAdapter(enabled: boolean): SystemInputAdapter {
	if (!cachedAdapter) {
		cachedAdapter = createSystemInputAdapter({ enabled });
	} else {
		cachedAdapter.setEnabled(enabled);
	}
	return cachedAdapter;
}

export function getComputerUseStatus(configPath: string = defaultConfigPath()): ComputerUseStatus {
	const cfg = readConfig(configPath);
	const supported = process.platform === "win32" || process.platform === "darwin" || process.platform === "linux";
	return {
		enabled: cfg.enabled,
		supported,
		platform: process.platform,
	};
}

export function setComputerUseEnabled(enabled: boolean, configPath: string = defaultConfigPath()): ComputerUseStatus {
	writeConfig(configPath, enabled);
	const adapter = getAdapter(enabled);
	return {
		enabled,
		supported: adapter.supported,
		platform: process.platform,
	};
}

export function normalizeCoordinates(
	x: number,
	y: number,
	normalized: boolean | undefined,
	displaySize: { width: number; height: number },
): { x: number; y: number } {
	const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
	if (normalized ?? (x >= 0 && x <= 1 && y >= 0 && y <= 1)) {
		return { x: clamp01(x), y: clamp01(y) };
	}
	return {
		x: clamp01(x / Math.max(1, displaySize.width)),
		y: clamp01(y / Math.max(1, displaySize.height)),
	};
}

export async function captureComputerUseScreenshot(
	options: { readonly configPath?: string; readonly maxWidth?: number } = {},
): Promise<{ ok: boolean; filePath?: string; width?: number; height?: number; base64?: string; error?: string }> {
	const status = getComputerUseStatus(options.configPath);
	if (!status.enabled) {
		return {
			ok: false,
			error: "Opt-in Computer Use is currently disabled. Enable it in Settings -> Agent -> Opt-in Computer Use first.",
		};
	}

	try {
		const primary = screen.getPrimaryDisplay();
		const targetWidth = Math.min(1920, Math.max(640, options.maxWidth ?? primary.size.width));
		const targetHeight = Math.round((targetWidth / Math.max(1, primary.size.width)) * primary.size.height);
		const sources = await desktopCapturer.getSources({
			types: ["screen"],
			thumbnailSize: { width: targetWidth, height: targetHeight },
		});
		const primarySource = sources[0];
		if (!primarySource) {
			return { ok: false, error: "No screen source available for capture." };
		}
		const png = primarySource.thumbnail.toPNG();
		const outPath = path.join(os.tmpdir(), `muse-screen-${Date.now()}.png`);
		fs.writeFileSync(outPath, png);
		const size = primarySource.thumbnail.getSize();
		return {
			ok: true,
			filePath: outPath,
			width: size.width,
			height: size.height,
			base64: png.toString("base64"),
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function executeComputerUseAction(
	input: ComputerUseActionInput,
	options: {
		readonly configPath?: string;
		readonly adapter?: SystemInputAdapter;
		readonly displaySize?: { width: number; height: number };
	} = {},
): Promise<{ ok: boolean; message?: string; error?: string }> {
	const status = getComputerUseStatus(options.configPath);
	if (!status.enabled) {
		return {
			ok: false,
			error: "Opt-in Computer Use is currently disabled. Enable it in Settings -> Agent -> Opt-in Computer Use first.",
		};
	}

	const adapter = options.adapter ?? getAdapter(true);
	if (!adapter.supported) {
		return { ok: false, error: `System input is not supported on platform '${process.platform}'.` };
	}

	const displaySize = options.displaySize ?? screen.getPrimaryDisplay().size;

	switch (input.action) {
		case "move": {
			const coords = normalizeCoordinates(input.x, input.y, input.normalized, displaySize);
			adapter.apply({ type: "pointer.move", sequence: nextSequence(), x: coords.x, y: coords.y });
			return { ok: true, message: `Moved cursor to (${coords.x.toFixed(3)}, ${coords.y.toFixed(3)}).` };
		}
		case "click": {
			const coords = normalizeCoordinates(input.x, input.y, input.normalized, displaySize);
			const button = input.button ?? "left";
			const repeat = input.doubleClick ? 2 : 1;
			for (let i = 0; i < repeat; i++) {
				adapter.apply({
					type: "pointer.button",
					sequence: nextSequence(),
					x: coords.x,
					y: coords.y,
					button,
					action: "down",
				});
				adapter.apply({
					type: "pointer.button",
					sequence: nextSequence(),
					x: coords.x,
					y: coords.y,
					button,
					action: "up",
				});
			}
			return {
				ok: true,
				message: `${input.doubleClick ? "Double-clicked" : "Clicked"} ${button} at (${coords.x.toFixed(3)}, ${coords.y.toFixed(3)}).`,
			};
		}
		case "scroll": {
			const coords = normalizeCoordinates(input.x, input.y, input.normalized, displaySize);
			adapter.apply({ type: "pointer.move", sequence: nextSequence(), x: coords.x, y: coords.y });
			adapter.apply({ type: "pointer.scroll", sequence: nextSequence(), deltaX: 0, deltaY: input.deltaY });
			return {
				ok: true,
				message: `Scrolled deltaY=${input.deltaY} at (${coords.x.toFixed(3)}, ${coords.y.toFixed(3)}).`,
			};
		}
		case "type": {
			adapter.apply({ type: "text", sequence: nextSequence(), text: input.text });
			return { ok: true, message: `Typed ${input.text.length} character(s).` };
		}
		case "key": {
			adapter.apply({ type: "key", sequence: nextSequence(), code: input.code, action: "down" });
			adapter.apply({ type: "key", sequence: nextSequence(), code: input.code, action: "up" });
			return { ok: true, message: `Pressed key '${input.code}'.` };
		}
	}
}

export function createComputerUseToolRegistrations(
	options: { readonly configPath?: string } = {},
): readonly CodingAgentRuntimeToolRegistration[] {
	const statusTool: RuntimeToolDefinition<Record<string, never>> = {
		name: "computer_use_status",
		label: "computer_use_status",
		description: "Check whether Opt-in Computer Use (Windows screen capture & mouse/keyboard control) is enabled.",
		inputSchema: { type: "object", properties: {}, additionalProperties: false },
		async execute() {
			const status = getComputerUseStatus(options.configPath);
			return { content: [{ type: "text", text: JSON.stringify(status, null, 2) }], details: status };
		},
	};

	const screenshotTool: RuntimeToolDefinition<{ readonly maxWidth?: number }> = {
		name: "computer_use_screenshot",
		label: "computer_use_screenshot",
		description:
			"Capture a screenshot of the user's primary Windows desktop screen (requires Opt-in Computer Use enabled).",
		inputSchema: {
			type: "object",
			properties: {
				maxWidth: { type: "number", description: "Optional max width in pixels (640-1920)." },
			},
			additionalProperties: false,
		},
		async execute({ input }) {
			const res = await captureComputerUseScreenshot({
				configPath: options.configPath,
				maxWidth: input.maxWidth,
			});
			if (!res.ok || !res.base64) {
				return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }], details: res };
			}
			return {
				content: [
					{
						type: "text",
						text: JSON.stringify({ ok: true, filePath: res.filePath, width: res.width, height: res.height }),
					},
					{ type: "image", data: res.base64, mimeType: "image/png" },
				],
				details: { ok: true, filePath: res.filePath, width: res.width, height: res.height },
			};
		},
	};

	const actionTool: RuntimeToolDefinition<ComputerUseActionInput> = {
		name: "computer_use_action",
		label: "computer_use_action",
		description:
			"Perform a mouse/keyboard action on the Windows desktop (requires Opt-in Computer Use enabled). Actions: move, click, scroll, type, key.",
		inputSchema: {
			type: "object",
			properties: {
				action: { type: "string", enum: ["move", "click", "scroll", "type", "key"] },
				x: { type: "number", description: "X coordinate (normalized 0..1 or pixel)." },
				y: { type: "number", description: "Y coordinate (normalized 0..1 or pixel)." },
				normalized: { type: "boolean", description: "True if x/y are 0..1 normalized." },
				button: { type: "string", enum: ["left", "right", "middle"] },
				doubleClick: { type: "boolean" },
				deltaY: { type: "number" },
				text: { type: "string", description: "Text to type for action='type'." },
				code: {
					type: "string",
					description: "DOM KeyboardEvent.code (e.g. 'Enter', 'Tab', 'Escape') for action='key'.",
				},
			},
			required: ["action"],
			additionalProperties: false,
		},
		async execute({ input }) {
			const res = await executeComputerUseAction(input, { configPath: options.configPath });
			return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }], details: res };
		},
	};

	return [
		{
			tool: statusTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "external",
			modelOrder: 2530,
		},
		{
			tool: screenshotTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "external",
			modelOrder: 2531,
		},
		{
			tool: actionTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "external",
			modelOrder: 2532,
		},
	];
}
