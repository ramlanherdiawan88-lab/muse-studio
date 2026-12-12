import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SystemInputAdapter } from "../remote-control/system-input.js";
import {
	executeComputerUseAction,
	getComputerUseStatus,
	normalizeCoordinates,
	setComputerUseEnabled,
} from "./computer-use-service.js";

vi.mock("electron", () => ({
	app: { getPath: () => os.tmpdir() },
	desktopCapturer: { getSources: vi.fn(async () => []) },
	screen: { getPrimaryDisplay: () => ({ size: { width: 1920, height: 1080 } }) },
	systemPreferences: { isTrustedAccessibilityClient: () => true },
}));

describe("computer-use-service", () => {
	const tmpDirs: string[] = [];

	function tempConfig(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-cu-"));
		tmpDirs.push(dir);
		return path.join(dir, "computer-use.json");
	}

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("is disabled by default and blocks actions until opted in", async () => {
		const configPath = tempConfig();
		expect(getComputerUseStatus(configPath).enabled).toBe(false);

		const blocked = await executeComputerUseAction({ action: "type", text: "hi" }, { configPath });
		expect(blocked.ok).toBe(false);
		expect(blocked.error).toContain("disabled");
	});

	it("normalizes pixel and 0..1 coordinates and dispatches actions when enabled", async () => {
		const configPath = tempConfig();
		setComputerUseEnabled(true, configPath);
		expect(getComputerUseStatus(configPath).enabled).toBe(true);

		expect(normalizeCoordinates(960, 540, false, { width: 1920, height: 1080 })).toEqual({ x: 0.5, y: 0.5 });
		expect(normalizeCoordinates(0.25, 0.75, undefined, { width: 1920, height: 1080 })).toEqual({ x: 0.25, y: 0.75 });

		const applied: unknown[] = [];
		const mockAdapter: SystemInputAdapter = {
			supported: true,
			setEnabled: () => undefined,
			apply: (msg) => applied.push(msg),
		};

		const clicked = await executeComputerUseAction(
			{ action: "click", x: 960, y: 540, normalized: false, button: "left" },
			{ configPath, adapter: mockAdapter, displaySize: { width: 1920, height: 1080 } },
		);
		expect(clicked.ok).toBe(true);
		expect(applied).toEqual([
			expect.objectContaining({ type: "pointer.button", x: 0.5, y: 0.5, button: "left", action: "down" }),
			expect.objectContaining({ type: "pointer.button", x: 0.5, y: 0.5, button: "left", action: "up" }),
		]);
	});
});
