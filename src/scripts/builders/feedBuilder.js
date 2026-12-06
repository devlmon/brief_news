import { getNews } from "../modules/getNews.mjs";
import {
  howOldAreTheNews,
  getNewsCache,
  saveNewsCache,
  updateCachedNews,
} from "../modules/newsCache.mjs";
import { escapeHtml, formatDate, safeHttpUrl } from "../utils.mjs";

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
  // Build the feed section of the page using the cached news and the "Load More" flag.
  feedHTML(mainElement, cachedNews, shouldOfferLoadMore);
}

export function feedHTML(mainElement, cachedNews, shouldOfferLoadMore) {
  // Use cached articles only when the cache contains a valid article array.
  const articles = Array.isArray(cachedNews?.articles)
    ? cachedNews.articles
    : [];

  // Convert every article into its card markup, then combine the cards into one string.
  const articleCards = articles.map(renderArticle).join("");

  // Include the Load More button only when shouldOfferLoadMore is true.
  const loadMoreButton = shouldOfferLoadMore
    ? '<button class="load-more-button" type="button">Load More</button>'
    : "";

  // Replace the main element's contents with the feed heading, cards, and optional button.
  mainElement.innerHTML = `
    <section class="news-page feed-page" aria-labelledby="page-title">
      <h1 id="page-title">Feed</h1>
      <div class="news-list">${articleCards}</div>
      ${loadMoreButton}
    </section>
  `;
}

function renderArticle(article) {
  // Escape article text before inserting it into HTML.
  const title = escapeHtml(article.title || "Untitled article");

  // Allow only safe HTTP or HTTPS links for the article and its image.
  const articleUrl = safeHttpUrl(article.url);
  const imageUrl = safeHttpUrl(article.imageUrl);

  // Use readable fallback text when the API omits article details.
  const summary = escapeHtml(article.summary || "No summary is available.");
  const author = escapeHtml(article.author || "Unknown author");
  const source = escapeHtml(
    article.source || article.provider || "Unknown source",
  );

  // Read the publication timestamp from either supported date field.
  const publishedAt = article.publishedAt ?? article.datetime ?? "";

  // Prefer the preformatted date, otherwise format the timestamp for display.
  const date = escapeHtml(
    article.date || formatDate(publishedAt) || "Date unavailable",
  );

  // Make the title a link when the article has a safe URL.
  const linkedTitle = articleUrl
    ? `<a href="${articleUrl}" target="_blank" rel="noopener noreferrer">${title}</a>`
    : title;

  // Display the article image, or an accessible placeholder when no image is available.
  const image = imageUrl
    ? `<img src="${imageUrl}" alt="${title}" loading="lazy" />`
    : `<div role="img" aria-label="Image unavailable: ${title}"></div>`;

  // Return the complete article card with its image, details, and Like button.
  return `
    <article class="news-card">
      <div class="news-image">${image}</div>
      <div class="news-card-content">
        <h2>${linkedTitle}</h2>
        <p class="news-summary">${summary}</p>
        <p class="news-author">${author}</p>
        <time datetime="${escapeHtml(publishedAt)}">${date}</time>
        <p class="news-source">${source}</p>
        <button
          class="like-button"
          type="button"
          aria-label="Like: ${title}"
          aria-pressed="false"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.8 8.7c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" />
          </svg>
          <span class="visually-hidden">Like</span>
        </button>
      </div>
    </article>
  `;
}
