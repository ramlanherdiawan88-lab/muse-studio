import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { CodingAgentRuntimeToolRegistration } from "@muse/coding-agent/runtime";
import type { RuntimeToolDefinition } from "@muse/runtime-core/kernel";

const execFileAsync = promisify(execFile);

export interface GitWorktreeEntry {
	readonly path: string;
	readonly head?: string;
	readonly branch?: string;
	readonly detached?: boolean;
	readonly bare?: boolean;
}

export interface GitWorktreeResult {
	readonly ok: boolean;
	readonly worktree?: GitWorktreeEntry;
	readonly worktrees?: readonly GitWorktreeEntry[];
	readonly message?: string;
	readonly error?: string;
}

export type GitRunner = (args: readonly string[], cwd: string) => Promise<{ stdout: string; stderr: string }>;

const defaultGitRunner: GitRunner = async (args, cwd) => {
	const result = await execFileAsync("git", [...args], { cwd, windowsHide: true });
	return { stdout: result.stdout, stderr: result.stderr };
};

export function sanitizeWorktreeBranchName(raw: string): string {
	const trimmed = raw.trim();
	if (!trimmed || trimmed.includes("..") || trimmed.startsWith("-") || /[\s~^:?*[\]\\]/.test(trimmed)) {
		throw new Error(`Invalid git branch name: '${raw}'`);
	}
	return trimmed;
}

export function parseWorktreeListPorcelain(output: string): GitWorktreeEntry[] {
	const entries: GitWorktreeEntry[] = [];
	const blocks = output
		.split(/\r?\n\r?\n/)
		.map((b) => b.trim())
		.filter(Boolean);
	for (const block of blocks) {
		let worktreePath = "";
		let head: string | undefined;
		let branch: string | undefined;
		let detached = false;
		let bare = false;
		for (const line of block.split(/\r?\n/)) {
			if (line.startsWith("worktree ")) {
				worktreePath = line.slice("worktree ".length).trim();
			} else if (line.startsWith("HEAD ")) {
				head = line.slice("HEAD ".length).trim();
			} else if (line.startsWith("branch ")) {
				branch = line
					.slice("branch ".length)
					.trim()
					.replace(/^refs\/heads\//, "");
			} else if (line === "detached") {
				detached = true;
			} else if (line === "bare") {
				bare = true;
			}
		}
		if (worktreePath) {
			entries.push({
				path: worktreePath,
				...(head ? { head } : {}),
				...(branch ? { branch } : {}),
				...(detached ? { detached: true } : {}),
				...(bare ? { bare: true } : {}),
			});
		}
	}
	return entries;
}

export async function listGitWorktrees(
	repoPath: string,
	git: GitRunner = defaultGitRunner,
): Promise<GitWorktreeResult> {
	try {
		const resolved = path.resolve(repoPath);
		const { stdout } = await git(["worktree", "list", "--porcelain"], resolved);
		return { ok: true, worktrees: parseWorktreeListPorcelain(stdout) };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function createGitWorktree(
	input: {
		readonly repoPath: string;
		readonly branchName: string;
		readonly worktreePath?: string;
		readonly baseRef?: string;
	},
	git: GitRunner = defaultGitRunner,
): Promise<GitWorktreeResult> {
	try {
		const resolvedRepo = path.resolve(input.repoPath);
		const branch = sanitizeWorktreeBranchName(input.branchName);
		const safeFolder = branch.replace(/[^\w.-]+/g, "-");
		const targetPath = input.worktreePath
			? path.resolve(input.worktreePath)
			: path.join(path.dirname(resolvedRepo), ".muse-worktrees", `${path.basename(resolvedRepo)}-${safeFolder}`);

		await fs.mkdir(path.dirname(targetPath), { recursive: true });

		let branchExists = false;
		try {
			await git(["rev-parse", "--verify", `refs/heads/${branch}`], resolvedRepo);
			branchExists = true;
		} catch {
			branchExists = false;
		}

		const args = branchExists
			? ["worktree", "add", targetPath, branch]
			: ["worktree", "add", "-b", branch, targetPath, ...(input.baseRef ? [input.baseRef.trim()] : [])];
		await git(args, resolvedRepo);
		return {
			ok: true,
			worktree: { path: targetPath, branch },
			message: `Worktree created at ${targetPath} on branch ${branch}.`,
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function removeGitWorktree(
	input: {
		readonly repoPath: string;
		readonly worktreePath: string;
		readonly force?: boolean;
	},
	git: GitRunner = defaultGitRunner,
): Promise<GitWorktreeResult> {
	try {
		const resolvedRepo = path.resolve(input.repoPath);
		const targetPath = path.resolve(input.worktreePath);
		const args = ["worktree", "remove", ...(input.force ? ["--force"] : []), targetPath];
		await git(args, resolvedRepo);
		return { ok: true, message: `Worktree removed: ${targetPath}` };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export function createGitWorktreeToolRegistrations(): readonly CodingAgentRuntimeToolRegistration[] {
	const listTool: RuntimeToolDefinition<{ readonly repoPath: string }> = {
		name: "git_worktree_list",
		label: "git_worktree_list",
		description: "List all active Git worktrees for a local repository so parallel coding tasks stay isolated.",
		inputSchema: {
			type: "object",
			properties: {
				repoPath: { type: "string", description: "Absolute path to the git repository." },
			},
			required: ["repoPath"],
			additionalProperties: false,
		},
		async execute({ input }) {
			const res = await listGitWorktrees(input.repoPath);
			return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }], details: res };
		},
	};

	const createTool: RuntimeToolDefinition<{
		readonly repoPath: string;
		readonly branchName: string;
		readonly worktreePath?: string;
		readonly baseRef?: string;
	}> = {
		name: "git_worktree_create",
		label: "git_worktree_create",
		description:
			"Create an isolated Git worktree directory and branch for parallel coding without modifying the main working tree.",
		inputSchema: {
			type: "object",
			properties: {
				repoPath: { type: "string", description: "Absolute path to the git repository." },
				branchName: { type: "string", description: "Branch name to create or check out in the worktree." },
				worktreePath: { type: "string", description: "Optional target directory for the worktree." },
				baseRef: { type: "string", description: "Optional base commit or branch (e.g. main)." },
			},
			required: ["repoPath", "branchName"],
			additionalProperties: false,
		},
		async execute({ input }) {
			const res = await createGitWorktree(input);
			return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }], details: res };
		},
	};

	const removeTool: RuntimeToolDefinition<{
		readonly repoPath: string;
		readonly worktreePath: string;
		readonly force?: boolean;
	}> = {
		name: "git_worktree_remove",
		label: "git_worktree_remove",
		description: "Remove a finished Git worktree directory from a repository.",
		inputSchema: {
			type: "object",
			properties: {
				repoPath: { type: "string", description: "Absolute path to the git repository." },
				worktreePath: { type: "string", description: "Absolute path to the worktree directory to remove." },
				force: { type: "boolean", description: "Force removal even with uncommitted changes." },
			},
			required: ["repoPath", "worktreePath"],
			additionalProperties: false,
		},
		async execute({ input }) {
			const res = await removeGitWorktree(input);
			return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }], details: res };
		},
	};

	return [
		{
			tool: listTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "core",
			modelOrder: 2520,
		},
		{
			tool: createTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "core",
			modelOrder: 2521,
		},
		{
			tool: removeTool as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "core",
			modelOrder: 2522,
		},
	];
}
