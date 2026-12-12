import { join } from "node:path";
import { createNodeLegacySessionHost } from "@muse/runtime-node/host";

export function createCliHistoricalSessionHost(options: { readonly cwd: string; readonly agentDir: string }) {
	return createNodeLegacySessionHost({
		defaultCwd: options.cwd,
		sessionsDirectory: join(options.agentDir, "sessions"),
	});
}
