import { getNews } from "../modules/getNews.mjs";
import { addFilter } from "../modules/filter.mjs";
import {
  howOldAreTheNews,
  getNewsCache,
  saveNewsCache,
  updateCachedNews,
} from "../modules/newsCache.mjs";
import {
  activateLoadMoreButton,
  buildMainHTML,
  imageFallBack,
} from "../utils.mjs";

export async function feedBuilder(mainElement) {
  // Here is building the feed section of the page. It will use cached news if available,
  // or fetch new news if the cache is missing or stale.

  // Get the cache
  let cachedNews = getNewsCache();

  // Set a flag to determine if the user should be offered a "Load More" button to continue scrolling.
  let shouldOfferLoadMore = false;

  if (!cachedNews) {
    // If the cache is missing, fetch new stories and save them to the cache.
    cachedNews = await getNews();
    saveNewsCache(cachedNews);
  } else {
    switch (howOldAreTheNews(cachedNews)) {
      case "more-than-24": {
        // If the cache is a day old, fetch new stories and add them to the cache.
        const newCachedNews = await getNews();
        updateCachedNews(newCachedNews);
        cachedNews = getNewsCache();
        break;
      }
      case "more-than-1": {
        // If the cache is more than a hour old, offer the user a "Load More" button to fetch additional stories.
        shouldOfferLoadMore = true;
        break;
      }
    }
  }
  // Build the feed section of the page using the cached news.
  buildMainHTML(mainElement, cachedNews, shouldOfferLoadMore);
  imageFallBack(mainElement);
  // Add filters to the feed section of the page.
  addFilter(mainElement, cachedNews);

  if (shouldOfferLoadMore) {
    // If the user should be offered a "Load More" button, activate it and set up the event listener to fetch additional stories when clicked.
    activateLoadMoreButton(mainElement, getNews, updateCachedNews);
  }
}
