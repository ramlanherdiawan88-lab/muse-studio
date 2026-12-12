import fs from "node:fs";
import path from "node:path";
import { app } from "electron";

export interface BrandKitConfig {
	readonly enabled: boolean;
	readonly brandName: string;
	readonly tone: string;
	readonly audience: string;
	readonly palette: string;
	readonly hashtagsOrCta: string;
	readonly updatedAt: number;
}

export type BrandKitInput = Partial<Omit<BrandKitConfig, "updatedAt">>;

const DEFAULT_BRAND_KIT: BrandKitConfig = {
	enabled: false,
	brandName: "",
	tone: "",
	audience: "",
	palette: "",
	hashtagsOrCta: "",
	updatedAt: 0,
};

function defaultStorePath(): string {
	return path.join(app.getPath("userData"), "brand-kit.json");
}

function cleanField(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

export function readBrandKit(storePath: string = defaultStorePath()): BrandKitConfig {
	if (!fs.existsSync(storePath)) {
		return { ...DEFAULT_BRAND_KIT };
	}
	try {
		const raw = JSON.parse(fs.readFileSync(storePath, "utf8")) as Partial<BrandKitConfig>;
		return {
			enabled: Boolean(raw.enabled),
			brandName: cleanField(raw.brandName),
			tone: cleanField(raw.tone),
			audience: cleanField(raw.audience),
			palette: cleanField(raw.palette),
			hashtagsOrCta: cleanField(raw.hashtagsOrCta),
			updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
		};
	} catch {
		return { ...DEFAULT_BRAND_KIT };
	}
}

export function saveBrandKit(input: BrandKitInput, storePath: string = defaultStorePath()): BrandKitConfig {
	const current = readBrandKit(storePath);
	const next: BrandKitConfig = {
		enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
		brandName: input.brandName !== undefined ? cleanField(input.brandName) : current.brandName,
		tone: input.tone !== undefined ? cleanField(input.tone) : current.tone,
		audience: input.audience !== undefined ? cleanField(input.audience) : current.audience,
		palette: input.palette !== undefined ? cleanField(input.palette) : current.palette,
		hashtagsOrCta: input.hashtagsOrCta !== undefined ? cleanField(input.hashtagsOrCta) : current.hashtagsOrCta,
		updatedAt: Date.now(),
	};
	fs.mkdirSync(path.dirname(storePath), { recursive: true });
	fs.writeFileSync(storePath, JSON.stringify(next, null, 2), "utf8");
	return next;
}

export function buildBrandKitPromptAddon(storePath: string = defaultStorePath()): string | undefined {
	try {
		const kit = readBrandKit(storePath);
		if (!kit.enabled) return undefined;
		const lines: string[] = [];
		if (kit.brandName) lines.push(`- Brand Name: ${kit.brandName}`);
		if (kit.tone) lines.push(`- Brand Voice / Tone: ${kit.tone}`);
		if (kit.audience) lines.push(`- Target Audience: ${kit.audience}`);
		if (kit.palette) lines.push(`- Visual Colors / Aesthetic: ${kit.palette}`);
		if (kit.hashtagsOrCta) lines.push(`- Default CTA / Hashtags: ${kit.hashtagsOrCta}`);
		if (lines.length === 0) return undefined;
		return [
			"[Muse Studio Brand Kit]",
			"When writing copy, captions, scripts, or image/video prompts for the user, automatically align with this Brand Kit unless the user explicitly asks otherwise:",
			...lines,
		].join("\n");
	} catch {
		return undefined;
	}
}
