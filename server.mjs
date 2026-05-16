import { createReadStream, existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, "dist");
const indexPath = path.join(distDir, "index.html");
const host = "0.0.0.0";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function getRequestPath(url = "/") {
  const pathname = new URL(url, "http://localhost").pathname;
  return decodeURIComponent(pathname);
}

function resolveFilePath(requestPath) {
  const safePath = requestPath.replace(/^\/+/, "");
  const absolutePath = path.resolve(distDir, safePath);

  if (!absolutePath.startsWith(distDir)) {
    return null;
  }

  return absolutePath;
}

const server = http.createServer(async (req, res) => {
  const requestPath = getRequestPath(req.url);

  if (requestPath === "/health") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (!existsSync(distDir) || !existsSync(indexPath)) {
    sendJson(res, 503, {
      ok: false,
      message: "Frontend build output is missing. Run npm run build first.",
    });
    return;
  }

  const resolvedPath = resolveFilePath(requestPath);
  if (resolvedPath && existsSync(resolvedPath) && statSync(resolvedPath).isFile()) {
    const extension = path.extname(resolvedPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": contentTypes.get(extension) || "application/octet-stream",
      "Cache-Control": extension === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
    });
    createReadStream(resolvedPath).pipe(res);
    return;
  }

  try {
    const html = await readFile(indexPath);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    res.end(html);
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      message: "Unable to serve the frontend application.",
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

server.listen(port, host, () => {
  console.log(`[frontend] Static server listening on ${host}:${port}`);
});
