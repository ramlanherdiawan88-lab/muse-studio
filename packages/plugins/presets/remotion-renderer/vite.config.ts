import { vettaPluginFederation } from "@muse-org/plugin-vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		vettaPluginFederation({
			name: "remotion_renderer",
			entry: "./src/index.ts",
			hostUi: true,
		}),
	],
});
