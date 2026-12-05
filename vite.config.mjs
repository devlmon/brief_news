import { defineConfig, loadEnv } from "vite";

const NEWS_API_PAGE_SIZE = 100;
const MAX_NEWS_API_PAGE = 100;
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function sendJson(response, status, data) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(data));
}

function createNewsApiPlugin({ apiKey }) {
  const registerNewsApiMiddleware = (server) => {
    server.middlewares.use("/api/news", createNewsApiHandler(server, apiKey));
  };

  return {
    name: "brief-news-api",
    configureServer(server) {
      registerNewsApiMiddleware(server);
    },
    configurePreviewServer(server) {
      registerNewsApiMiddleware(server);
    },
  };
}

function createNewsApiHandler(server, apiKey) {
  return async (request, response) => {
    if (request.method !== "GET") {
      sendJson(response, 405, { error: "Use GET for this endpoint." });
      return;
    }

    if (!apiKey) {
      sendJson(response, 503, {
        error: "Set NEWSAPI_KEY in the root .env file and restart Vite.",
      });
      return;
    }

    let newsPage;
    let from;
    let to;
    try {
      const requestUrl = new URL(request.url ?? "/", "http://localhost");
      newsPage = Number(requestUrl.searchParams.get("newsPage") ?? "1");
      if (
        !Number.isSafeInteger(newsPage) ||
        newsPage < 1 ||
        newsPage > MAX_NEWS_API_PAGE
      ) {
        throw new RangeError(
          `newsPage must be an integer from 1 to ${MAX_NEWS_API_PAGE}.`,
        );
      }

      const rangeEnd = new Date(
        requestUrl.searchParams.get("to") ?? Date.now(),
      );
      const rangeStart = new Date(
        requestUrl.searchParams.get("from") ?? rangeEnd.getTime() - ONE_WEEK_MS,
      );
      if (
        Number.isNaN(rangeStart.getTime()) ||
        Number.isNaN(rangeEnd.getTime()) ||
        rangeStart > rangeEnd
      ) {
        throw new RangeError("from and to must define a valid date range.");
      }

      from = rangeStart.toISOString();
      to = rangeEnd.toISOString();
    } catch (error) {
      sendJson(response, 400, {
        error: error instanceof Error ? error.message : String(error),
      });
      return;
    }

    try {
      const newsApiUrl = new URL("https://newsapi.org/v2/everything");
      newsApiUrl.searchParams.set("q", "news");
      newsApiUrl.searchParams.set("from", from);
      newsApiUrl.searchParams.set("to", to);
      newsApiUrl.searchParams.set("language", "en");
      newsApiUrl.searchParams.set("sortBy", "publishedAt");
      newsApiUrl.searchParams.set("pageSize", String(NEWS_API_PAGE_SIZE));
      newsApiUrl.searchParams.set("page", String(newsPage));

      const newsApiResponse = await fetch(newsApiUrl, {
        headers: { "X-Api-Key": apiKey },
        signal: AbortSignal.timeout(20_000),
      });
      const responseText = await newsApiResponse.text();

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (error) {
        throw new Error("NewsAPI returned an invalid JSON response.", {
          cause: error,
        });
      }

      sendJson(response, newsApiResponse.status, result);
    } catch (error) {
      server.config.logger.error(
        `[brief-news-api] ${error instanceof Error ? error.message : String(error)}`,
      );
      sendJson(response, 502, {
        error: "NewsAPI could not be reached.",
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    root: "src",
    plugins: [
      createNewsApiPlugin({
        apiKey: env.NEWSAPI_KEY?.trim(),
      }),
    ],
    build: {
      outDir: "../dist",
      emptyOutDir: true,
    },
  };
});
