// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { focusInputRequestAtom, inputValueAtom } from "@shared/store/atoms";
import { NewSessionStarterPrompts } from "./NewSessionStarterPrompts";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string) => key,
	}),
}));

afterEach(cleanup);

describe("NewSessionStarterPrompts", () => {
	it("populates inputValueAtom and requests editor focus when a starter chip is clicked", async () => {
		const store = createStore();
		store.set(inputValueAtom, "");
		store.set(focusInputRequestAtom, 0);

		render(
			<Provider store={store}>
				<NewSessionStarterPrompts />
			</Provider>,
		);

		const createImageBtn = screen.getByRole("button", {
			name: "newSession.starterPrompts.createImage.label",
		});
		const user = userEvent.setup();
		await user.click(createImageBtn);

		expect(store.get(inputValueAtom)).toBe("newSession.starterPrompts.createImage.prompt");
		expect(store.get(focusInputRequestAtom)).toBe(1);
	});

	it("hides starter chips when hidden=true or input is non-blank", () => {
		const store = createStore();
		store.set(inputValueAtom, "already typing");

		const { rerender } = render(
			<Provider store={store}>
				<NewSessionStarterPrompts />
			</Provider>,
		);
		expect(screen.queryByTestId("new-session-starter-prompts")).toBeNull();

		store.set(inputValueAtom, "");
		rerender(
			<Provider store={store}>
				<NewSessionStarterPrompts hidden />
			</Provider>,
		);
		expect(screen.queryByTestId("new-session-starter-prompts")).toBeNull();
	});
});
