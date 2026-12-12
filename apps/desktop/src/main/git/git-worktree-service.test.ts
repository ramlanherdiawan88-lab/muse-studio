import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	createGitWorktree,
	type GitRunner,
	listGitWorktrees,
	parseWorktreeListPorcelain,
	removeGitWorktree,
	sanitizeWorktreeBranchName,
} from "./git-worktree-service.js";

describe("git-worktree-service", () => {
	const tmpDirs: string[] = [];

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("validates branch names and parses porcelain worktree output", () => {
		expect(() => sanitizeWorktreeBranchName("feat/../oops")).toThrow();
		expect(() => sanitizeWorktreeBranchName("-flag")).toThrow();
		expect(sanitizeWorktreeBranchName("feat/parallel-ui")).toBe("feat/parallel-ui");

		const parsed = parseWorktreeListPorcelain(
			[
				"worktree C:/repo",
				"HEAD abc123",
				"branch refs/heads/main",
				"",
				"worktree C:/.muse-worktrees/repo-feat",
				"HEAD def456",
				"branch refs/heads/feat/parallel-ui",
			].join("\n"),
		);
		expect(parsed).toEqual([
			{ path: "C:/repo", head: "abc123", branch: "main" },
			{ path: "C:/.muse-worktrees/repo-feat", head: "def456", branch: "feat/parallel-ui" },
		]);
	});

	it("creates, lists, and removes worktrees using git runner", async () => {
		const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-wt-repo-"));
		tmpDirs.push(repoDir);
		const calls: string[][] = [];
		const runner: GitRunner = async (args) => {
			calls.push([...args]);
			if (args[0] === "rev-parse") {
				throw new Error("missing branch");
			}
			if (args[0] === "worktree" && args[1] === "list") {
				return {
					stdout: `worktree ${repoDir}\nHEAD 111\nbranch refs/heads/main\n`,
					stderr: "",
				};
			}
			return { stdout: "", stderr: "" };
		};

		const created = await createGitWorktree({ repoPath: repoDir, branchName: "feat/test", baseRef: "main" }, runner);
		expect(created.ok).toBe(true);
		expect(created.worktree?.branch).toBe("feat/test");
		expect(calls.some((c) => c[0] === "worktree" && c[1] === "add" && c[2] === "-b")).toBe(true);

		const listed = await listGitWorktrees(repoDir, runner);
		expect(listed.ok).toBe(true);
		expect(listed.worktrees).toHaveLength(1);

		const removed = await removeGitWorktree(
			{ repoPath: repoDir, worktreePath: created.worktree?.path ?? "", force: true },
			runner,
		);
		expect(removed.ok).toBe(true);
		expect(calls.at(-1)).toContain("--force");
	});
});
