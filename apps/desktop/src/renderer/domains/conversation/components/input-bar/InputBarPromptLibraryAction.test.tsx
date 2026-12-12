// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { focusInputRequestAtom } from "@shared/store/atoms";
import { InputBarPromptLibraryAction } from "./InputBarPromptLibraryAction";
import {
	addSavedPrompt,
	extractPromptVariables,
	filterSavedPrompts,
	interpolatePromptVariables,
	loadSavedPrompts,
	PROMPT_LIBRARY_STORAGE_KEY,
	removeSavedPrompt,
} from "./prompt-library-store";
import type { InputBarModel } from "./types";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string) => key,
	}),
}));

function createMockModel(overrides: Partial<InputBarModel> = {}): InputBarModel {
	return {
		hasSession: true,
		editor: {
			value: "",
			onValueChange: vi.fn(),
		},
		...overrides,
	} as unknown as InputBarModel;
}

beforeEach(() => {
	window.localStorage.clear();
});

afterEach(cleanup);

describe("prompt-library-store", () => {
	it("seeds defaults on first load, adds, filters, and removes prompts", () => {
		const initial = loadSavedPrompts();
		expect(initial.length).toBeGreaterThanOrEqual(3);

		const added = addSavedPrompt("My Custom Prompt", "Check muse-unique-check first");
		expect(added[0]?.title).toBe("My Custom Prompt");

		const filtered = filterSavedPrompts(added, "muse-unique-check");
		expect(filtered).toHaveLength(1);
		expect(filtered[0]?.title).toBe("My Custom Prompt");

		const afterDelete = removeSavedPrompt(added[0]!.id);
		expect(afterDelete.some((item) => item.id === added[0]!.id)).toBe(false);
	});

	it("handles corrupted storage JSON gracefully", () => {
		window.localStorage.setItem(PROMPT_LIBRARY_STORAGE_KEY, "{broken-json");
		expect(loadSavedPrompts()).toEqual([]);
	});

	it("extracts and interpolates {{variable}} placeholders", () => {
		const template = "Buat konten {{topik}} dengan gaya {{gaya}} tentang {{topik}}";
		expect(extractPromptVariables(template)).toEqual(["topik", "gaya"]);
		expect(interpolatePromptVariables(template, { topik: "skincare", gaya: "santai" })).toBe(
			"Buat konten skincare dengan gaya santai tentang skincare",
		);
	});
});

describe("InputBarPromptLibraryAction", () => {
	it("creates a prompt from current draft, inserts it into editor, and deletes it", async () => {
		const store = createStore();
		store.set(focusInputRequestAtom, 0);
		let editorValue = "Build a responsive navbar";
		const model = createMockModel({
			editor: {
				value: editorValue,
				onValueChange: (next: string) => {
					editorValue = next;
				},
			} as unknown as InputBarModel["editor"],
		});

		render(
			<Provider store={store}>
				<InputBarPromptLibraryAction model={model} />
			</Provider>,
		);

		const user = userEvent.setup();
		await user.click(screen.getByRole("button", { name: "promptLibrary.triggerTitle" }));
		await user.click(screen.getByRole("button", { name: "promptLibrary.newPrompt" }));

		const titleInput = screen.getByLabelText("promptLibrary.titlePlaceholder");
		const contentInput = screen.getByLabelText("promptLibrary.contentPlaceholder") as HTMLTextAreaElement;
		expect(contentInput.value).toBe("Build a responsive navbar");

		await user.type(titleInput, "Navbar Template");
		await user.click(screen.getByRole("button", { name: "promptLibrary.save" }));

		expect(screen.getByText("Navbar Template")).toBeDefined();

		editorValue = "";
		await user.click(screen.getByText("Navbar Template"));
		expect(editorValue).toBe("Build a responsive navbar");
		expect(store.get(focusInputRequestAtom)).toBe(1);

		await user.click(screen.getByRole("button", { name: "promptLibrary.triggerTitle" }));
		const deleteButtons = screen.getAllByRole("button", { name: "promptLibrary.delete" });
		await user.click(deleteButtons[0]!);
		expect(screen.queryByText("Navbar Template")).toBeNull();
	});

	it("prompts for variables before inserting a parameterized template", async () => {
		addSavedPrompt("IG Template", "Buat caption IG tentang {{produk}} bergaya {{gaya}}");
		const store = createStore();
		store.set(focusInputRequestAtom, 0);
		let editorValue = "";
		const model = createMockModel({
			editor: {
				value: editorValue,
				onValueChange: (next: string) => {
					editorValue = next;
				},
			} as unknown as InputBarModel["editor"],
		});

		render(
			<Provider store={store}>
				<InputBarPromptLibraryAction model={model} />
			</Provider>,
		);

		const user = userEvent.setup();
		await user.click(screen.getByRole("button", { name: "promptLibrary.triggerTitle" }));
		await user.click(screen.getByText("IG Template"));

		await user.type(screen.getByLabelText("produk"), "Serum Glow");
		await user.type(screen.getByLabelText("gaya"), "minimalis");
		await user.click(screen.getByRole("button", { name: "promptLibrary.insert" }));

		expect(editorValue).toBe("Buat caption IG tentang Serum Glow bergaya minimalis");
		expect(store.get(focusInputRequestAtom)).toBe(1);
	});
});
