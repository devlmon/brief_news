import { formatDate } from "../utils.mjs";
import { getArticleTags } from "./articleOrganization.mjs";

export async function getNews() {
  // Request the server's combined list, which is already deduplicated across providers.
  const newsData = await callNewsAPI();

  // Keep the server timestamp as the cache freshness reference.
  const retrievedAt = newsData.retrievedAt;

  // Normalize unique provider records into the shared shape used by page builders.
  const cache = {
    // Convert each raw result while keeping the server timestamp for freshness checks.
    articles: newsData.results.map((article) => normalizeArticle(article)),
    retrievedAt,
  };

  // Return the unified cache structure for builders to render and persist.
  return cache;
}

export function normalizeArticle(article) {
  // Choose the first valid publication timestamp from the provider's possible fields.
  const providerPublishedAt = [
    article.published_at,
    article.pubDate,
    article.publishedAt,
  ].find(
    // Accept only non-empty dates that the browser can turn into a real timestamp.
    (value) =>
      typeof value === "string" &&
      value.trim() &&
      Number.isFinite(Date.parse(value)),
  );

  // Use each article's server retrieval time only when its publication date is missing.
  const publishedAt = providerPublishedAt ?? article.retrievedAt ?? "";

  // Read creator metadata whether a provider returns a list or a single author string.
  const creators = article.creator ?? article.authors;
  const author = Array.isArray(creators)
    ? creators
        .map((creator) =>
          // Author entries may be plain strings or objects with a name property.
          typeof creator === "string" ? creator : creator?.name,
        )
        // Remove entries without a usable author name before joining the list.
        .filter(Boolean)
        .join(", ")
    : typeof creators === "string"
      ? creators
      : (article.author ?? "");

  // Ignore NewsData.io's paywalled placeholder while preserving useful article text.
  const content =
    article.content === "ONLY AVAILABLE IN PAID PLANS" ? "" : article.content;

  // Resolve the source label from either provider's response structure.
  const source =
    typeof article.source === "string"
      ? article.source
      : (article.source?.name ??
        article.source_name ??
        article.source_id ??
        article.news_site ??
        "");

  // Keep identity and comparison metadata so future cache updates can deduplicate stories.
  return {
    // Keep an empty ID when no provider ID exists; the shared article key can use other fields.
    id: article.id ?? "",
    provider: article.provider ?? source,
    duplicate: article.duplicate === true,
    author,
    title: article.title ?? "",
    content: content ?? "",
    // Prefer a meta description, then a regular description, then summary or content.
    summary:
      article.meta_description ??
      article.description ??
      article.summary ??
      content ??
      "",
    url: article.url ?? article.link ?? "",
    imageUrl:
      // Check each known image field in precedence order and use an empty string if none exists.
      article.media?.image_url ?? article.image_url ?? article.urlToImage ?? "",
    source,
    tags: getArticleTags(article),
    publishedAt,
    retrievedAt: article.retrievedAt ?? "",
    datetime: publishedAt,
    date: formatDate(publishedAt),
  };
}

async function callNewsAPI() {
  try {
    // Read the optional Render base URL used by local Vite development.
    const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "")
      .trim()
      .replace(/\/+$/, "");

    // Require the deployed server URL when the page itself is running locally.
    const isLocalPage = ["localhost", "127.0.0.1"].includes(
      window.location.hostname,
    );
    // Local Vite cannot reach the deployed server through the production same-origin URL.
    if (isLocalPage && !apiBaseUrl) {
      throw new Error(
        "Set VITE_API_BASE_URL in the root .env file to your Render service URL.",
      );
    }

    // Use the same-origin API in production and the configured Render URL in local development.
    const apiUrl = new URL("/api/news", apiBaseUrl || window.location.origin);

    // Request the already-combined and deduplicated server response.
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
    });
    // Parse the body before checking status so API error messages can be displayed.
    const data = await response.json();

    // Surface HTTP failures returned by the server.
    if (!response.ok) {
      throw new Error(
        data?.error ?? `News endpoint returned HTTP ${response.status}.`,
      );
    }

    // Reject malformed success payloads rather than saving an empty success-shaped cache.
    if (
      data?.status !== "success" ||
      !Array.isArray(data?.results) ||
      !Array.isArray(data?.warnings) ||
      typeof data?.retrievedAt !== "string" ||
      !Number.isFinite(Date.parse(data.retrievedAt))
    ) {
      throw new Error(
        "News endpoint did not return valid article results and retrieval time.",
      );
    }

    // Report partial provider failures while still allowing available articles to render.
    // These are warnings, not fatal errors, because the other source may have succeeded.
    for (const warning of data.warnings) {
      console.warn(`[brief-news] ${warning}`);
    }

    // Return the validated combined payload for normalization.
    return data;
  } catch (error) {
    // Keep request and schema failures visible to the page's existing error handling.
    // Rethrowing lets the caller decide how to show a failed news request.
    console.error("Could not retrieve deduplicated news:", error);
    throw error;
  }
}
