/* global window */

// Keep saved stories separate from the feed cache.
export const INTEREST_STORAGE_KEY = "brief-news-interest:v1";

/** Returns the saved favorite articles from local storage. */
export function getInterestNews(storage = window.localStorage) {
  // Allow another storage implementation to be passed in tests or other callers.
  // Return an empty list when the user has not saved any favorites yet.
  const savedNews = storage.getItem(INTEREST_STORAGE_KEY);
  if (!savedNews) return [];

  // Parse the saved JSON and reject invalid cache shapes instead of hiding corruption.
  const articles = JSON.parse(savedNews);
  if (!Array.isArray(articles)) {
    // Fail visibly if saved data has the wrong shape instead of silently losing favorites.
    throw new TypeError("Saved favorite news must be an array.");
  }

  return articles;
}

/** Checks whether an article is present in the saved favorites. */
export function isNewsFavorite(article, favorites = getInterestNews()) {
  // Compare stable article identities so equivalent objects match across pages.
  const articleKey = getArticleKey(article);
  // One matching key is enough because saved favorites should contain one copy per story.
  return favorites.some((favorite) => getArticleKey(favorite) === articleKey);
}

/** Adds an article to favorites or removes it when it is already saved. */
export function toggleInterestNews(article, storage = window.localStorage) {
  // Load the current favorites and locate this article before changing the list.
  const favorites = getInterestNews(storage);
  const articleKey = getArticleKey(article);
  const favoriteIndex = favorites.findIndex(
    (favorite) => getArticleKey(favorite) === articleKey,
  );

  // Remove an existing favorite or append a new one to the same saved list.
  // An index of -1 means findIndex did not find this story.
  const isFavorite = favoriteIndex === -1;
  if (isFavorite) {
    favorites.push(article);
  } else {
    favorites.splice(favoriteIndex, 1);
  }

  // Persist the updated favorites and return the new button state.
  storage.setItem(INTEREST_STORAGE_KEY, JSON.stringify(favorites));
  return isFavorite;
}

/** Builds a stable key from an article URL, ID, or available text fields. */
function getArticleKey(article) {
  // Reject invalid input instead of storing an unusable favorite entry.
  if (!article || typeof article !== "object") {
    throw new TypeError("A valid article is required.");
  }

  // Prefer the canonical URL, then use provider IDs or text as a fallback.
  const articleUrl = article.url ?? article.link;
  if (typeof articleUrl === "string" && articleUrl.trim()) {
    // URLs are the strongest available identity because titles can change.
    return `url:${articleUrl.trim()}`;
  }

  if (article.id !== undefined && article.id !== null && String(article.id)) {
    // Include the ID only when it has a non-empty string representation.
    return `id:${String(article.id)}`;
  }

  // Last resort: combine title and source so similarly named articles differ by outlet.
  const title = typeof article.title === "string" ? article.title.trim() : "";
  const source =
    typeof article.source === "string" ? article.source.trim() : "";
  return `text:${title.toLowerCase()}|${source.toLowerCase()}`;
}
