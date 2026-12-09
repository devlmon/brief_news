//--------------------------- Imports ----------------
// Load HTTP, filesystem, and article organization utilities.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  deduplicateArticles,
  normalizeArticle,
  sortArticlesByRetrievalDate,
} from "./src/scripts/modules/articleOrganization.mjs";

//--------------------------- Global configuration ----------------
// Define static paths, content types, allowed CORS origins, and the private NewsData.io key.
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
const localDevelopmentOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const apiPaths = new Set(["/api/news"]);
const newsDataApiKey = process.env.NEWSAPI_KEY?.trim();

//--------------------------- JSON responses and CORS ----------------
// Standardize JSON responses and allow CORS only for local development.
function sendJson(response, status, data) {
  // Set status and headers before writing the serialized response body.
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(data));
}

function setLocalCorsHeaders(request, response) {
  // Browsers send Origin to identify the page that is making a cross-site request.
  const origin = request.headers.origin;
  // Only the two local Vite addresses are allowed during development.
  const isAllowedOrigin = localDevelopmentOrigins.has(origin);

  if (isAllowedOrigin) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Accept");
    response.setHeader("Vary", "Origin");
  }

  return isAllowedOrigin;
}

//--------------------------- API requests ----------------
// Request and validate provider responses, recording when the server receives them.
async function requestNewsData(newsDataUrl) {
  // Ask NewsData.io for the configured US, English-language world-news results.
  const newsDataResponse = await fetch(newsDataUrl, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });

  // Parse the provider response and report malformed JSON as an upstream failure.
  let data;
  try {
    data = await newsDataResponse.json();
  } catch {
    // Keep an unreadable provider payload distinct from a valid JSON API error.
    throw new Error("NewsData.io returned an invalid JSON response.");
  }

  // Reject unsuccessful HTTP responses and payloads without the expected schema.
  if (
    !newsDataResponse.ok ||
    data?.status !== "success" ||
    !Array.isArray(data?.results)
  ) {
    const providerMessage =
      typeof data?.message === "string"
        ? data.message
        : `NewsData.io request failed with HTTP ${newsDataResponse.status}.`;
    // The provider may echo the key in an error; remove it before logging or returning.
    const safeMessage = providerMessage
      .split(newsDataApiKey)
      .join("[redacted]");
    const error = new Error(safeMessage);
    // Preserve a useful HTTP status, using 502 for invalid successful responses.
    error.statusCode = newsDataResponse.ok ? 502 : newsDataResponse.status;
    throw error;
  }

  // Stamp the response when the server has received and validated its articles.
  return { ...data, retrievedAt: new Date().toISOString() };
}

async function requestSpaceflight() {
  // Limit Spaceflight results to the same rolling seven-day window as the page used before.
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  // Build the provider URL with the date filter and its current page-size limit.
  const spaceflightUrl = new URL(
    "https://api.spaceflightnewsapi.net/v4/articles/",
  );
  spaceflightUrl.searchParams.set("published_at_gte", oneWeekAgo.toISOString());
  spaceflightUrl.searchParams.set("limit", "100");

  // Request and parse the Spaceflight payload with a finite timeout.
  const response = await fetch(spaceflightUrl, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    // Report invalid JSON with a provider-specific message for easier diagnosis.
    throw new Error("Spaceflight News API returned an invalid JSON response.");
  }

  // Reject HTTP errors and successful responses that do not contain article results.
  if (!response.ok || !Array.isArray(data?.results)) {
    const providerMessage =
      data?.detail ??
      data?.message ??
      `Spaceflight News API request failed with HTTP ${response.status}.`;
    // This source is optional, so the caller can turn this rejection into a warning.
    throw new Error(providerMessage);
  }

  // Stamp the response when the server has received and validated its articles.
  return { ...data, retrievedAt: new Date().toISOString() };
}

//--------------------------- Article aggregation ----------------
// Fetch both providers, normalize and deduplicate articles, then respond to /api/news.
async function handleNews(response) {
  // Require the server-only API key before calling NewsData.io.
  if (!newsDataApiKey) {
    sendJson(response, 503, {
      error: "The NewsData.io API key is missing from the server environment.",
    });
    return;
  }

  const newsDataUrl = new URL("https://newsdata.io/api/2/news");
  // Keep the API key in the server request; it is never sent to the browser.
  newsDataUrl.searchParams.set("apikey", newsDataApiKey);
  newsDataUrl.searchParams.set("country", "us");
  newsDataUrl.searchParams.set("language", "en");
  newsDataUrl.searchParams.set("image", "1");
  newsDataUrl.searchParams.set("remove_duplicate", "1");
  newsDataUrl.searchParams.set("category", "world");

  // Fetch both providers concurrently while preserving NewsData.io as the required source.
  const [newsDataResult, spaceflightResult] = await Promise.allSettled([
    requestNewsData(newsDataUrl),
    requestSpaceflight(),
  ]);

  // A failed required NewsData request prevents a misleading success response.
  if (newsDataResult.status === "rejected") {
    // Promise.allSettled keeps the required and optional provider results separate.
    const error = newsDataResult.reason;
    const message =
      error instanceof Error
        ? error.message
        : "NewsData.io could not be reached.";
    const safeMessage = message.split(newsDataApiKey).join("[redacted]");
    // Preserve known upstream statuses and use a gateway error for unknown failures.
    const statusCode = Number.isInteger(error?.statusCode)
      ? error.statusCode
      : 502;

    // Log the safe message and return the upstream failure to the browser.
    console.error(`[brief-news-server] ${safeMessage}`);
    sendJson(response, statusCode, { error: safeMessage });
    return;
  }

  // Convert NewsData.io records to the shared article shape and keep publication
  // time distinct from the time this server received the provider response.
  const newsDataArticles = newsDataResult.value.results.map((article) =>
    normalizeArticle(article, "NewsData.io", newsDataResult.value.retrievedAt),
  );

  // Add Spaceflight results when available; otherwise clearly report partial data.
  const warnings = [];
  let spaceflightArticles = [];
  if (spaceflightResult.status === "fulfilled") {
    // Normalize Spaceflight records into the same shape as NewsData.io records.
    spaceflightArticles = spaceflightResult.value.results.map((article) =>
      normalizeArticle(
        article,
        "Spaceflight News API",
        spaceflightResult.value.retrievedAt,
      ),
    );
  } else {
    // The main NewsData.io source succeeded, so return its stories with a partial-data warning.
    warnings.push(
      "Spaceflight News API could not be reached; only NewsData.io articles are included.",
    );
    console.error(
      "[brief-news-server] Spaceflight News API request failed:",
      spaceflightResult.reason instanceof Error
        ? spaceflightResult.reason.name
        : "Unknown error",
    );
  }

  // Deduplicate both normalized lists, then put the most recently received first.
  const results = sortArticlesByRetrievalDate(
    // Remove cross-provider copies before sorting the combined list.
    deduplicateArticles([...newsDataArticles, ...spaceflightArticles]),
  );

  // Return the unique result list, partial-source warnings, and fetch timestamp.
  sendJson(response, 200, {
    status: "success",
    results,
    warnings,
    retrievedAt: new Date().toISOString(),
  });
}

//--------------------------- HTTP routing ----------------
// Route API requests or serve static files from dist with path validation.
const server = createServer(async (request, response) => {
  let requestUrl;
  try {
    // Use a fixed base because request.url contains a path, not a trusted full URL.
    requestUrl = new URL(request.url ?? "/", "http://localhost");
  } catch {
    // Reject malformed request targets before looking at routes or files.
    response.writeHead(400).end("Bad Request");
    return;
  }

  if (apiPaths.has(requestUrl.pathname)) {
    const isAllowedOrigin = setLocalCorsHeaders(request, response);

    if (request.method === "OPTIONS") {
      // A preflight request checks permission but does not request news data.
      if (!isAllowedOrigin) {
        sendJson(response, 403, { error: "Origin not allowed." });
        return;
      }

      response.writeHead(204).end();
      return;
    }
  }

  if (requestUrl.pathname === "/api/news") {
    if (request.method !== "GET") {
      // Tell clients which method the API route accepts.
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method Not Allowed" });
      return;
    }

    await handleNews(response);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    // Static files support reads only; methods that change data are not accepted.
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method Not Allowed");
    return;
  }

  let decodedPath;
  try {
    // Decode escaped characters before resolving the requested file on disk.
    decodedPath = decodeURIComponent(requestUrl.pathname);
  } catch {
    response.writeHead(400).end("Bad Request");
    return;
  }

  const relativePath =
    decodedPath === "/" ? "index.html" : decodedPath.replace(/^[/\\]+/, "");
  // Resolve the request beneath dist; the following check rejects traversal outside it.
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
    // Directories and other non-file paths are not served as page content.
    if (!fileStats.isFile()) {
      response.writeHead(404).end("Not Found");
      return;
    }

    const content = await readFile(filePath);
    // Set the content type from the file extension and the byte length for the response.
    response.writeHead(200, {
      "Content-Type":
        contentTypes[extname(filePath).toLowerCase()] ??
        "application/octet-stream",
      "Content-Length": content.length,
    });
    // HEAD returns the same headers as GET but intentionally has no response body.
    response.end(request.method === "HEAD" ? undefined : content);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") {
      // Missing files and paths blocked by a non-directory segment both mean not found.
      response.writeHead(404).end("Not Found");
      return;
    }

    console.error("[brief-news-server] Could not serve request:", error);
    response.writeHead(500).end("Internal Server Error");
  }
});

//--------------------------- Server startup ----------------
// Listen on the configured port or port 10000 by default.
const port = Number(process.env.PORT ?? 10000);
// Listen on all network interfaces so a hosting service can reach this process.
server.listen(port, "0.0.0.0", () => {
  console.log(`[brief-news-server] Listening on port ${port}.`);
});
