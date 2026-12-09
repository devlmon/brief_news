import { getNews } from "../modules/getNews.mjs";
import { getArticleTags } from "../modules/articleOrganization.mjs";
import {
  getInterestNews,
  isNewsFavorite,
} from "../modules/interestStorage.mjs";
import {
  howOldAreTheNews,
  getNewsCache,
  saveNewsCache,
  updateCachedNews,
} from "../modules/newsCache.mjs";
import {
  activateFavoriteButtons,
  activateLoadMoreButton,
  buildArticle,
  imageFallBack,
} from "../utils.mjs";

// Track containers that already listen for favorite changes within this builder.
const personalizedFavoriteContainers = new WeakSet();
const MAX_ARTICLES_PER_SOURCE = 10;

/** Normalizes a category or media-outlet label for automatic matching. */
function normalizePersonalLabel(value) {
  // Ignore missing values and normalize casing and punctuation consistently.
  if (typeof value !== "string") return "";
  return (
    value
      // Break accented letters into base letters and marks so accents do not block a match.
      .normalize("NFKD")
      // Remove the separate accent marks left by Unicode normalization.
      .replace(/[\u0300-\u036f]/g, "")
      // Compare lowercase words and turn punctuation into spaces.
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
  );
}

/** Reads explicit category labels exactly as the Feed filter represents them. */
function getPersonalizedCategories(article) {
  // The API request returns only world news, so this category cannot personalize results.
  return new Set(
    getArticleTags(article)
      // Apply the same cleanup to article tags and favorite tags.
      .map(normalizePersonalLabel)
      // Ignore empty labels and "world", which every API result shares.
      .filter((category) => category && category !== "world"),
  );
}

/** Reads the media-outlet label used by the Feed source filter. */
function getPersonalizedSource(article) {
  // Provider names are fallbacks, not media outlets, when source metadata is missing.
  const provider = normalizePersonalLabel(article.provider);
  return (
    [article.source, article.source_name, article.source_id, article.news_site]
      // Normalize each provider-specific field before checking it.
      .map(normalizePersonalLabel)
      // Choose the first usable media label that is not just the provider name.
      .find((source) => source && source !== provider) || ""
  );
}

/** Builds For You from automatic category and media-outlet matches. */
export async function forYouBuilder(mainElement) {
  // Read favorites before fetching or rendering news because they define this page.
  const favoriteArticles = getInterestNews();

  // Stop immediately when the user has not saved any favorite stories.
  if (favoriteArticles.length === 0) {
    mainElement.innerHTML = `
      <section class="news-page feed-page" aria-labelledby="page-title">
        <h1 id="page-title">For You</h1>
        <p class="feed-empty" role="status">
          You have not saved any favorite stories yet. Save a story to personalize your news.
        </p>
      </section>
    `;
    return;
  }

  // Collect category and media-outlet labels from every saved favorite.
  const favoriteCategories = new Set(
    // Collect categories from every favorite and combine them into one unique set.
    favoriteArticles.flatMap((article) => [
      ...getPersonalizedCategories(article),
    ]),
  );
  const favoriteSources = new Set(
    favoriteArticles
      // Extract each favorite's media outlet and discard favorites without one.
      .map((article) => getPersonalizedSource(article))
      .filter(Boolean),
  );

  // Get the same shared feed cache used by the regular Feed page.
  let cachedNews = getNewsCache();

  // Set the same Load More state used by the Feed builder.
  let shouldOfferLoadMore = false;

  // Fetch and cache articles when no feed cache exists.
  if (!cachedNews) {
    cachedNews = await getNews();
    saveNewsCache(cachedNews);
  } else {
    // Apply the same 24-hour refresh and 1-hour Load More rules as Feed.
    switch (howOldAreTheNews(cachedNews)) {
      case "more-than-24": {
        const newCachedNews = await getNews();
        updateCachedNews(newCachedNews);
        cachedNews = getNewsCache();
        break;
      }
      case "more-than-1": {
        shouldOfferLoadMore = true;
        break;
      }
    }
  }

  // Keep cache-backed articles unchanged while selecting only category matches.
  const articles = Array.isArray(cachedNews?.articles)
    ? cachedNews.articles
    : [];

  // Match by category or source, then cap each source while preserving feed order.
  const articleCountsBySource = new Map();
  // filter keeps the original feed order and only returns stories that pass all checks.
  const personalizedArticles = articles.filter((article) => {
    const articleCategories = getPersonalizedCategories(article);
    // A category matches when at least one of the article's labels is also a favorite label.
    const categoryMatches = [...articleCategories].some((category) =>
      favoriteCategories.has(category),
    );
    const sourceMatches = favoriteSources.has(getPersonalizedSource(article));

    // OR semantics let a preferred media outlet or subject personalize For You.
    if (!categoryMatches && !sourceMatches) return false;

    // Group unlabeled stories by provider so missing source names cannot bypass the cap.
    const sourceKey =
      getPersonalizedSource(article) ||
      normalizePersonalLabel(article.provider) ||
      "unknown";
    // Missing source metadata is grouped by provider; fully missing data shares one fallback.
    const sourceCount = articleCountsBySource.get(sourceKey) ?? 0;
    // Reject the story before incrementing when this source has reached its limit.
    if (sourceCount >= MAX_ARTICLES_PER_SOURCE) return false;

    // Count only accepted stories so each source receives up to the configured maximum.
    articleCountsBySource.set(sourceKey, sourceCount + 1);
    return true;
  });

  // Build cards with images and the current favorite state for each matching story.
  const articleCards = personalizedArticles
    // Pass the saved favorites so the card's initial button state is accurate.
    .map((article) =>
      buildArticle(article, true, isNewsFavorite(article, favoriteArticles)),
    )
    .join("");

  // Render no-card and no-match states instead of an empty-looking news list.
  let pageStatus = "";
  if (personalizedArticles.length === 0) {
    // Keep an empty news list understandable by explaining why it has no cards.
    pageStatus = `
      <p class="feed-empty" role="status">
        No news stories match the categories in your favorite stories.
      </p>
    `;
  }

  // Render the same fixed Load More control when the cache permits another request.
  const loadMoreButton = shouldOfferLoadMore
    ? `
      <button
        class="load-more-button load-more-button--fixed"
        type="button"
      >
        Load More
      </button>
      <p class="feed-load-more-status" role="status" aria-live="polite"></p>
    `
    : "";

  // Insert the personalized page without the Feed filter button or filter dialog.
  mainElement.innerHTML = `
    <section
      class="news-page feed-page${shouldOfferLoadMore ? " has-load-more" : ""}"
      aria-labelledby="page-title"
    >
      <h1 id="page-title">For You</h1>
      ${pageStatus}
      <div class="news-list">${articleCards}</div>
      ${loadMoreButton}
    </section>
  `;

  imageFallBack(mainElement);

  // Enable favorite toggles from the personalized cards.
  activateFavoriteButtons(mainElement);

  // Refresh this view after a favorite changes so category-based results stay current.
  if (!personalizedFavoriteContainers.has(mainElement)) {
    // Remember this container so rerendering does not register duplicate listeners.
    personalizedFavoriteContainers.add(mainElement);
    mainElement.addEventListener("click", (event) => {
      // Wait until the delegated favorite handler updates storage before rebuilding.
      if (event.target.closest(".like-button")) {
        setTimeout(() => forYouBuilder(mainElement), 0);
      }
    });
  }

  // Activate the regular Load More behavior only when it is offered.
  if (shouldOfferLoadMore) {
    activateLoadMoreButton(mainElement, getNews, updateCachedNews);
  }
}
