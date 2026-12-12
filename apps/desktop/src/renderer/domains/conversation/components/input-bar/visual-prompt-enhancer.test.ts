import { describe, expect, it } from "vitest";
import { enhanceVisualPrompt } from "./visual-prompt-enhancer";

describe("enhanceVisualPrompt", () => {
	it("enhances Indonesian image prompt while keeping /gambar prefix", () => {
		const out = enhanceVisualPrompt("/gambar kucing neon di kota malam");
		expect(out.startsWith("/gambar ")).toBe(true);
		expect(out).toContain("cat");
		expect(out).toContain("glowing neon");
		expect(out).toContain("cityscape");
	});

	it("preserves /video mode and adds camera motion descriptors", () => {
		const out = enhanceVisualPrompt("/video pantai senja");
		expect(out.startsWith("/video ")).toBe(true);
		expect(out).toContain("coastal beach");
		expect(out).toContain("golden hour sunset");
		expect(out).toContain("camera movement");
	});

	it("provides a default studio prompt when input is blank", () => {
		expect(enhanceVisualPrompt("")).toContain("/gambar ");
	});
});
