import { describe, expect, it } from "vitest";
import { TOKEN_CSS_VAR } from "../tokens";
import { auraTheme } from "./aura";
import { DEFAULT_THEME_ID, resolveThemeId } from "./index";

describe("auraTheme", () => {
	it("defines official Aura dark palette and registers aura as default theme", () => {
		expect(auraTheme.id).toBe("aura");
		expect(auraTheme.dark.background).toBe("#15141b");
		expect(auraTheme.dark.primary).toBe("#a277ff");
		expect(auraTheme.dark.card).toBe("#1f1e28");
		expect(auraTheme.dark.accent).toBe("#29263c");
		expect(DEFAULT_THEME_ID).toBe("aura");
		expect(resolveThemeId("aura")).toBe("aura");
	});

	it("covers all required CSS variable tokens in both dark and light modes", () => {
		const requiredKeys = Object.keys(TOKEN_CSS_VAR) as (keyof typeof TOKEN_CSS_VAR)[];
		for (const key of requiredKeys) {
			expect(auraTheme.dark[key]).toBeDefined();
			expect(auraTheme.light[key]).toBeDefined();
		}
	});
});
