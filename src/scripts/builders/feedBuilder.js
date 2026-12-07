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

  // Refresh and persist new stories before reloading when the user requests more news.
  if (shouldOfferLoadMore) {
    const loadMoreButton = mainElement.querySelector(
      ".load-more-button--fixed",
    );
    const loadMoreStatus = mainElement.querySelector(".feed-load-more-status");

    loadMoreButton?.addEventListener("click", async () => {
      loadMoreButton.disabled = true;
      loadMoreButton.textContent = "Loading...";
      loadMoreStatus.textContent = "Updating news...";

      try {
        const newCachedNews = await getNews();
        updateCachedNews(newCachedNews);
        window.location.reload();
      } catch (error) {
        // Keep the failure visible and allow the user to retry the refresh.
        console.error("Could not load more news:", error);
        loadMoreButton.disabled = false;
        loadMoreButton.textContent = "Load More";
        loadMoreStatus.textContent =
          "News could not be updated. Please try again.";
      }
    });
  }
}

export function feedHTML(mainElement, cachedNews, shouldOfferLoadMore) {
  // Use cached articles only when the cache contains a valid article array.
  const articles = Array.isArray(cachedNews?.articles)
    ? cachedNews.articles
    : [];

  // Convert every article into its card markup, then combine the cards into one string.
  // Pass only the article so map's index does not override the image option.
  const articleCards = articles
    .map((article) => renderArticle(article))
    .join("");

  // Include the Load More button only when shouldOfferLoadMore is true.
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

  // Replace the main element's contents with the feed heading, cards, and optional button.
  mainElement.innerHTML = `
    <section
      class="news-page feed-page${shouldOfferLoadMore ? " has-load-more" : ""}"
      aria-labelledby="page-title"
    >
      <h1 id="page-title">Feed</h1>
      <div class="news-list">${articleCards}</div>
      ${loadMoreButton}
    </section>
  `;
}

export function renderArticle(article, showImage = true) {
  // Renders one API article with a safe link and its available image.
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

  // Display the article image, or an accessible illustration when no image is available.
  const image = showImage
    ? imageUrl
      ? `<div class="news-image"><img src="${imageUrl}" alt="${title}" loading="lazy" /></div>`
      : `
      <div class="news-image" role="img" aria-label="Illustration: ${title}">
        <svg viewBox="0 0 640 300" aria-hidden="true">
          <rect width="640" height="300" fill="#dce8f4" />
          <circle cx="485" cy="82" r="42" fill="#f3c969" />
          <path d="M0 235 156 112l103 93 111-126 270 221H0z" fill="#6290c3" />
          <path d="m0 264 190-94 133 65 124-103 193 111v57H0z" fill="#453f78" />
        </svg>
      </div>
    `
    : "";

  // Return the complete article card with its image, details, and Like button.
  return `
    <article class="news-card">
      ${image}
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
          data-like-title="${title}"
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
