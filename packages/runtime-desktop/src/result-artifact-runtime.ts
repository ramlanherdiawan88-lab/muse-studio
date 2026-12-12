import { join } from "node:path";
import { createCodingAgentCodingToolResultPolicy } from "@muse/coding-agent/composition";
import { createMcpToolResultPolicy, type McpToolResultPolicy } from "@muse/runtime-mcp";
import { createNodeResultArtifactStorage, type NodeSessionArtifactStore } from "@muse/runtime-node/host";
import type { CodingToolResultPolicy } from "@muse/runtime-tools";

export interface DesktopResultArtifactRuntime {
	readonly codingToolResultPolicy: CodingToolResultPolicy;
	readonly mcpToolResultPolicy: McpToolResultPolicy;
	readonly sessionArtifactCleaner: NodeSessionArtifactStore;
}

export function createDesktopResultArtifactRuntime(agentDir: string): DesktopResultArtifactRuntime {
	const storage = createNodeResultArtifactStorage({
		codingRoot: join(agentDir, "tool-results"),
		mcpRoot: join(agentDir, "mcp-results"),
	});
	return {
		codingToolResultPolicy: createCodingAgentCodingToolResultPolicy({ artifactStore: storage.coding }),
		mcpToolResultPolicy: createMcpToolResultPolicy({ artifactStore: storage.mcp }),
		sessionArtifactCleaner: storage.cleaner,
	};
}
