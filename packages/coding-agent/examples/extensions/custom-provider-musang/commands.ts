/**
 * Interactive slash command `/musang` for inspecting and managing the
 * connected MusangAPI (GemuseAPI) multi-account pool from inside Vetta.
 */

import type { ExtensionAPI, ExtensionCommandContext } from "@muse/coding-agent";
import { MusangClient, MusangClientError } from "./client.js";
import { resolveMusangRootUrl } from "./config.js";

function formatAccountLine(account: Record<string, unknown>, index: number): string {
	const id = String(account.id ?? account.aid ?? `#${index + 1}`);
	const label = String(account.name ?? account.email ?? id);
	const status = String(account.status ?? (account.enabled === false ? "disabled" : "unknown"));
	const busy = account.busy ? " [busy]" : "";
	return `- ${label} (${id}): ${status}${busy}`;
}

export function createMusangCommandHandler(clientFactory: () => MusangClient = () => new MusangClient()) {
	return async (rawArgs: string, ctx: ExtensionCommandContext): Promise<void> => {
		const parts = rawArgs.trim().split(/\s+/).filter(Boolean);
		const subcommand = (parts[0] ?? "status").toLowerCase();
		const arg = parts[1];
		const client = clientFactory();

		try {
			if (subcommand === "status") {
				const health = await client.checkHealth();
				let poolInfo = "";
				try {
					const admin = await client.getAdminStatus();
					poolInfo = ` | accounts ready: ${admin.accounts_ready ?? "?"}/${admin.accounts_total ?? "?"}`;
				} catch (err) {
					if (err instanceof MusangClientError && err.code === "missing_key") {
						poolInfo = " | (set MUSE2API_KEY untuk lihat status pool akun)";
					} else {
						throw err;
					}
				}
				ctx.ui.notify(
					`MusangAPI (${resolveMusangRootUrl()}) health=${health.ok ? "OK" : "DOWN"}${poolInfo}`,
					health.ok ? "info" : "warning",
				);
				return;
			}

			if (subcommand === "accounts") {
				const accounts = await client.listAccounts();
				if (accounts.length === 0) {
					ctx.ui.notify("MusangAPI: belum ada akun muse terdaftar di pool.", "warning");
					return;
				}
				const lines = accounts.map((acc, idx) => formatAccountLine(acc, idx));
				ctx.ui.notify(`Akun MusangAPI (${accounts.length}):\n${lines.join("\n")}`, "info");
				return;
			}

			if (subcommand === "test") {
				if (!arg) {
					ctx.ui.notify("Pemakaian: /musang test <accountId>", "warning");
					return;
				}
				await client.testAccount(arg);
				ctx.ui.notify(`Tes akun ${arg} selesai.`, "info");
				return;
			}

			if (subcommand === "keepalive") {
				await client.keepaliveAll();
				ctx.ui.notify("Keepalive semua akun MusangAPI dipicu.", "info");
				return;
			}

			ctx.ui.notify(
				"Subcommand tidak dikenal. Gunakan: /musang [status | accounts | test <id> | keepalive]",
				"warning",
			);
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			ctx.ui.notify(message, "error");
		}
	};
}

export function registerMusangCommands(api: ExtensionAPI): void {
	api.registerCommand("musang", {
		description: "Cek status & kelola pool akun MusangAPI (status | accounts | test <id> | keepalive)",
		handler: createMusangCommandHandler(),
	});
}
