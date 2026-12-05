// Keep the cache key in one place.
export const NEWS_CACHE_KEY = "brief-news-feed:v1";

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

  // Keep old fields, then let incoming fields replace matching values.
  const updatedCache = {
    ...previousCache,
    ...newCachedNews,
    // Merge the news lists so that new stories appear first and duplicates are removed.
    articles: mergeArticles(newCachedNews.articles, previousCache.articles),
    // Record when these new articles were fetched.
    retrievedAt: new Date().toISOString(),
  };

  // Save the updated news.
  saveNewsCache(updatedCache, storage);
}

export function mergeArticles(incoming, existing, incomingFirst = true) {
  // Puts new articles in order, combines both lists, and removes repeats.
  // Put the new articles in newest-first order.
  const orderedIncoming = sortNewestFirst(incoming);

  // Choose which list goes first; if a article appears twice, keep its first copy.
  const orderedArticles = incomingFirst
    ? [...orderedIncoming, ...existing]
    : [...existing, ...orderedIncoming];

  // Keep the first copy of each article and skip any later copies.
  const seenArticleKeys = new Set();
  const uniqueArticles = [];

  for (const article of orderedArticles) {
    const key = articleKey(article);
    if (seenArticleKeys.has(key)) continue;

    seenArticleKeys.add(key);
    uniqueArticles.push(article);
  }

  // Return the merged list of articles with no duplicates.
  return uniqueArticles;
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

// Sort incoming stories and use their identity to avoid duplicate articles.
function articleKey(article) {
  return (
    article.id ??
    `${article.provider}:${article.url ?? article.title}:${article.publishedAt ?? ""}`
  );
}

function sortNewestFirst(articles) {
  return [...articles].sort((first, second) => {
    const firstDate = Date.parse(first.publishedAt ?? "");
    const secondDate = Date.parse(second.publishedAt ?? "");
    const firstTime = Number.isNaN(firstDate) ? 0 : firstDate;
    const secondTime = Number.isNaN(secondDate) ? 0 : secondDate;

    return secondTime - firstTime;
  });
}
