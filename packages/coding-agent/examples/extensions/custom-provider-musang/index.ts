/**
 * Custom Provider Extension: MusangAPI (GemuseAPI Multi-Account Muse Bridge)
 *
 * Connects Open Vetta to a running MusangAPI instance (default
 * http://127.0.0.1:18610) so Vetta can use multi-account muse.ai sessions
 * as provider "musang" and inspect/manage the account pool via `/musang`.
 */

import type { ExtensionAPI } from "@muse/coding-agent";
import { registerMusangCommands } from "./commands.js";
import { registerMusangProvider } from "./provider.js";

export default function registerMusangExtension(api: ExtensionAPI): void {
	registerMusangProvider(api);
	registerMusangCommands(api);
}
