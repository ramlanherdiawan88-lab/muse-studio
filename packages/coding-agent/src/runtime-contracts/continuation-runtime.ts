import type { UserMessage } from "@muse/ai";
import type { ContinuationPolicyContext } from "@muse/runtime-core/kernel";

export interface CodingAgentContinuationSource {
	collect(context: ContinuationPolicyContext): Promise<readonly UserMessage[]>;
}
