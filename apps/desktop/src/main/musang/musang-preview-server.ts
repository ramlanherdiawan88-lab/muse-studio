import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { type BrowserWindow, dialog } from "electron";
import type { MusangLivePreviewStartResult } from "../../shared/musang.js";

const MIME_TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".htm": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "application/javascript; charset=utf-8",
	".mjs": "application/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".ico": "image/x-icon",
	".mp4": "video/mp4",
	".webm": "video/webm",
	".woff": "font/woff",
	".woff2": "font/woff2",
};

let activeServer: http.Server | null = null;

function resolvePreviewEntry(targetDir: string): string | null {
	const indexPath = path.join(targetDir, "index.html");
	if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) {
		return "index.html";
	}
	try {
		const htmlFile = fs.readdirSync(targetDir).find((name) => name.toLowerCase().endsWith(".html"));
		if (htmlFile && fs.statSync(path.join(targetDir, htmlFile)).isFile()) {
			return htmlFile;
		}
	} catch {
		return null;
	}
	return null;
}

export async function stopMuseLivePreview(): Promise<{ ok: boolean }> {
	if (!activeServer) return { ok: true };
	const srv = activeServer;
	activeServer = null;
	await new Promise<void>((resolve) => {
		srv.close(() => resolve());
	});
	return { ok: true };
}

export async function startMuseLivePreview(
	parentWindow: BrowserWindow | null,
	defaultDir?: string,
	forcePick = false,
): Promise<MusangLivePreviewStartResult> {
	let rootDir =
		!forcePick && defaultDir && fs.existsSync(defaultDir) && fs.statSync(defaultDir).isDirectory() ? defaultDir : "";
	let entryFile = rootDir ? resolvePreviewEntry(rootDir) : null;

	if (!rootDir || !entryFile || forcePick) {
		const opts: Electron.OpenDialogOptions = {
			properties: ["openDirectory"],
			...(defaultDir && fs.existsSync(defaultDir) ? { defaultPath: defaultDir } : {}),
		};
		const picked = parentWindow ? await dialog.showOpenDialog(parentWindow, opts) : await dialog.showOpenDialog(opts);
		if (picked.canceled || picked.filePaths.length === 0) {
			return { ok: false, cancelled: true };
		}
		rootDir = picked.filePaths[0]!;
		entryFile = resolvePreviewEntry(rootDir);
	}

	if (!entryFile) {
		return { ok: false, error: "No index.html or .html file found in selected folder." };
	}

	await stopMuseLivePreview();

	const absRoot = path.resolve(rootDir);
	const server = http.createServer((req, res) => {
		const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
		const rawPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
		const relPath = rawPath.length > 0 ? rawPath : entryFile!;
		const resolved = path.resolve(absRoot, relPath);
		const relative = path.relative(absRoot, resolved);
		if (relative.startsWith("..") || path.isAbsolute(relative)) {
			res.writeHead(403);
			res.end("Forbidden");
			return;
		}
		let targetFile = resolved;
		if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
			targetFile = path.join(targetFile, "index.html");
		}
		if (!fs.existsSync(targetFile) || !fs.statSync(targetFile).isFile()) {
			res.writeHead(404);
			res.end("Not found");
			return;
		}
		const ext = path.extname(targetFile).toLowerCase();
		res.writeHead(200, {
			"Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
			"Cache-Control": "no-store",
		});
		fs.createReadStream(targetFile).pipe(res);
	});

	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => resolve());
	});
	activeServer = server;
	const address = server.address();
	const port = typeof address === "object" && address ? address.port : 0;
	return {
		ok: true,
		url: `http://127.0.0.1:${port}/${encodeURIComponent(entryFile)}`,
		entryFile,
		rootDir: absRoot,
	};
}
