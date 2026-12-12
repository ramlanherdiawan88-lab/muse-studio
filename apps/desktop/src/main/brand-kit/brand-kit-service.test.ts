import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildBrandKitPromptAddon, readBrandKit, saveBrandKit } from "./brand-kit-service.js";

vi.mock("electron", () => ({
	app: { getPath: () => os.tmpdir() },
}));

describe("brand-kit-service", () => {
	const tmpDirs: string[] = [];

	function tempStore(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-brand-kit-"));
		tmpDirs.push(dir);
		return path.join(dir, "brand-kit.json");
	}

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("returns disabled defaults initially and omits prompt addon", () => {
		const storePath = tempStore();
		const initial = readBrandKit(storePath);
		expect(initial.enabled).toBe(false);
		expect(buildBrandKitPromptAddon(storePath)).toBeUndefined();
	});

	it("persists brand kit fields and formats prompt addon when enabled", () => {
		const storePath = tempStore();
		const saved = saveBrandKit(
			{
				enabled: true,
				brandName: "ShopMe Beauty",
				tone: "Friendly, aesthetic, Gen-Z Indonesia",
				audience: "Wanita 18-30 tahun",
				palette: "Soft lavender, cream, rose gold",
				hashtagsOrCta: "#ShopMeGlow Cek keranjang kuning!",
			},
			storePath,
		);
		expect(saved.enabled).toBe(true);
		expect(saved.brandName).toBe("ShopMe Beauty");

		const addon = buildBrandKitPromptAddon(storePath);
		expect(addon).toContain("[Muse Studio Brand Kit]");
		expect(addon).toContain("ShopMe Beauty");
		expect(addon).toContain("Soft lavender, cream, rose gold");
		expect(addon).toContain("#ShopMeGlow");
	});
});
