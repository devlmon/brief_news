import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createNewsApiHandler } from "./src/server/newsApi.mjs";

const projectDirectory = fileURLToPath(new URL(".", import.meta.url));
const distributionDirectory = resolve(projectDirectory, "dist");
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const newsApiHandler = createNewsApiHandler(
  process.env.NEWSAPI_KEY?.trim(),
  (message) => console.error(message),
);

const server = createServer(async (request, response) => {
  let requestUrl;
  try {
    requestUrl = new URL(request.url ?? "/", "http://localhost");
  } catch {
    response.writeHead(400).end("Bad Request");
    return;
  }

  if (requestUrl.pathname === "/api/news") {
    await newsApiHandler(request, response);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method Not Allowed");
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(requestUrl.pathname);
  } catch {
    response.writeHead(400).end("Bad Request");
    return;
  }

  const relativePath =
    decodedPath === "/" ? "index.html" : decodedPath.replace(/^[/\\]+/, "");
  const filePath = resolve(distributionDirectory, relativePath);
  if (
    filePath !== distributionDirectory &&
    !filePath.startsWith(`${distributionDirectory}${sep}`)
  ) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const fileStats = await stat(filePath);
    if (!fileStats.isFile()) {
      response.writeHead(404).end("Not Found");
      return;
    }

    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type":
        contentTypes[extname(filePath).toLowerCase()] ??
        "application/octet-stream",
      "Content-Length": content.length,
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      response.writeHead(404).end("Not Found");
      return;
    }

    console.error("[brief-news-server] Could not serve request:", error);
    response.writeHead(500).end("Internal Server Error");
  }
});

const port = Number(process.env.PORT ?? 10000);
server.listen(port, "0.0.0.0", () => {
  console.log(`[brief-news-server] Listening on port ${port}.`);
});
