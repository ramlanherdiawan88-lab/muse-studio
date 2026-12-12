import { join } from "node:path";
import { getVettaHomePath } from "@muse/action-rpc";

export function getKnowledgeRoot(): string {
	return join(getVettaHomePath(), "knowledges");
}
