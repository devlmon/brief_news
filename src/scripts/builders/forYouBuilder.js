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
} from "../utils.mjs";

// Track containers that already listen for favorite changes within this builder.
const personalizedFavoriteContainers = new WeakSet();

/** Builds the personalized For You news page from the user's favorite categories. */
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

  // Collect every normalized category found in the user's favorite stories.
  const favoriteCategories = new Set(
    favoriteArticles.flatMap((article) => getArticleTags(article)),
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

  // Include an article only when at least one of its categories matches favorites.
  const personalizedArticles = articles.filter((article) => {
    const articleCategories = getArticleTags(article);
    return articleCategories.some((category) =>
      favoriteCategories.has(category),
    );
  });

  // Build cards with images and the current favorite state for each matching story.
  const articleCards = personalizedArticles
    .map((article) =>
      buildArticle(article, true, isNewsFavorite(article, favoriteArticles)),
    )
    .join("");

  // Render no-card and no-match states instead of an empty-looking news list.
  let pageStatus = "";
  if (personalizedArticles.length === 0) {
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

  // Enable favorite toggles from the personalized cards.
  activateFavoriteButtons(mainElement);

  // Refresh this view after a favorite changes so category-based results stay current.
  if (!personalizedFavoriteContainers.has(mainElement)) {
    personalizedFavoriteContainers.add(mainElement);
    mainElement.addEventListener("click", (event) => {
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
