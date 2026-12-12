import { join } from "node:path";
import { getAgentDir } from "@muse/coding-agent/config";
import { createNodeLegacySessionHost } from "@muse/runtime-node/host";

export function createDesktopHistoricalSessionHost(defaultCwd = process.cwd()) {
	return createNodeLegacySessionHost({
		defaultCwd,
		sessionsDirectory: join(getAgentDir(), "sessions"),
	});
}
