import { defineConfig, loadEnv } from "vite";
import { createNewsApiHandler } from "./src/server/newsApi.mjs";

function createNewsApiPlugin({ apiKey }) {
  const registerNewsApiMiddleware = (server) => {
    server.middlewares.use(
      "/api/news",
      createNewsApiHandler(apiKey, (message) =>
        server.config.logger.error(message),
      ),
    );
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
