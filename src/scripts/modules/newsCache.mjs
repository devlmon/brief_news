import { deduplicateArticles } from "./articleDeduplication.mjs";

// Use a new key so older caches containing known duplicates are not rendered again.
export const NEWS_CACHE_KEY = "brief-news-feed:v4";

export function howOldAreTheNews(cache, now = Date.now()) {
  // Returns the cache age to decide how the feed should behave.
  const oneHourMs = 60 * 60 * 1000;
  const oneDayMs = 24 * oneHourMs;

  // Convert the saved timestamp to milliseconds; a missing timestamp becomes an empty string.
  const retrievedAt = Date.parse(cache?.retrievedAt ?? "");

  // Treat missing or invalid timestamps as expired cache.
  if (!Number.isFinite(retrievedAt)) return "more-than-24";

  // Calculate the cache age and prevent future timestamps from producing a negative age.
  const cacheAgeMs = Math.max(0, now - retrievedAt);

  // Return a string that describes the cache age for the builder to use.
  if (cacheAgeMs >= oneDayMs) return "more-than-24";
  if (cacheAgeMs > oneHourMs) return "more-than-1";
  return "less-than-24";
}

export function saveNewsCache(cache, storage = window.localStorage) {
  // Saves the unified API data so builders can read it on the next visit.
  storage.setItem(NEWS_CACHE_KEY, JSON.stringify(cache));
}

export function getNewsCache(storage = window.localStorage) {
  // Returns the unified API data previously saved by saveNewsCache().
  return JSON.parse(storage.getItem(NEWS_CACHE_KEY));
}

export function updateCachedNews(newCachedNews, storage = window.localStorage) {
  // Merges new news into the saved cache and updates its retrieval time.
  const previousCache = getNewsCache(storage);
  const incomingArticles = Array.isArray(newCachedNews?.articles)
    ? newCachedNews.articles
    : [];
  const existingArticles = Array.isArray(previousCache?.articles)
    ? previousCache.articles
    : [];

  // Keep old fields, then let incoming fields replace matching values.
  const updatedCache = {
    ...previousCache,
    ...newCachedNews,
    // Compare fresh stories with cached stories before saving the combined list.
    articles: mergeArticles(incomingArticles, existingArticles),
    // Record when these new articles were fetched.
    retrievedAt: new Date().toISOString(),
  };

  // Save the updated news.
  saveNewsCache(updatedCache, storage);
}

export function mergeArticles(incoming, existing, incomingFirst = true) {
  // Sort newly fetched articles so the newest copy is preferred in a duplicate group.
  const orderedIncoming = sortNewestFirst(
    Array.isArray(incoming) ? incoming : [],
  );

  // Keep new records first by default, or preserve cache-first order when requested.
  const orderedArticles = incomingFirst
    ? [...orderedIncoming, ...(Array.isArray(existing) ? existing : [])]
    : [...(Array.isArray(existing) ? existing : []), ...orderedIncoming];

  // Use the same multi-field comparison as the server to remove cross-provider copies.
  return deduplicateArticles(orderedArticles);
}

/** Refresh when there are no cached stories or the cache is at least one day old. */
export function shouldRefreshNewsCache(cache, now = Date.now()) {
  const hasArticles =
    Array.isArray(cache?.articles) && cache.articles.length > 0;
  return !hasArticles || howOldAreTheNews(cache, now) === "more-than-24";
}

/** Determines whether a cached feed should offer another paginated request. */
export function shouldOfferLoadMore(cache, now = Date.now()) {
  const hasNextPage =
    cache?.pagination?.newsPage !== null &&
    cache?.pagination?.newsPage !== undefined;
  const hasNextOffset =
    cache?.pagination?.spaceflightOffset !== null &&
    cache?.pagination?.spaceflightOffset !== undefined;

  return (
    howOldAreTheNews(cache, now) === "more-than-1" &&
    (hasNextPage || hasNextOffset)
  );
}

// Sort stories by publication time so the newest equivalent record is considered first.
function sortNewestFirst(articles) {
  return [...articles].sort((first, second) => {
    const firstDate = Date.parse(first.publishedAt ?? "");
    const secondDate = Date.parse(second.publishedAt ?? "");
    const firstTime = Number.isNaN(firstDate) ? 0 : firstDate;
    const secondTime = Number.isNaN(secondDate) ? 0 : secondDate;

    return secondTime - firstTime;
  });
}
