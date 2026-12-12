import { getExportTemplateDir } from "@muse/coding-agent/config";
import { createCodingAgentHtmlExportRuntime } from "@muse/coding-agent/export-html";
import { parseCodingAgentHistoricalSessionDocument } from "@muse/coding-agent/historical-sessions";
import { createNodeHtmlExportFileAdapters, nodeSyncTextFileSource } from "@muse/runtime-node/host";

export function createCliCodingAgentHtmlExportRuntime() {
	return createCodingAgentHtmlExportRuntime(
		createNodeHtmlExportFileAdapters({
			templateDirectory: getExportTemplateDir(),
			readLegacySession: (path) => parseCodingAgentHistoricalSessionDocument(nodeSyncTextFileSource.read(path)),
		}),
	);
}
