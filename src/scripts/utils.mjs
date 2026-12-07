import {
  getInterestNews,
  isNewsFavorite,
  toggleInterestNews,
} from "./modules/interestStorage.mjs";

// Track initialized containers so page navigation never adds duplicate handlers.
const favoriteButtonContainers = new WeakSet();

/** Adds the refresh handler to the feed's Load More button. */
export function activateLoadMoreButton(mainElement, getNews, updateCachedNews) {
  // Find the controls rendered with the feed so their state can reflect the refresh.
  const loadMoreButton = mainElement.querySelector(".load-more-button--fixed");
  const loadMoreStatus = mainElement.querySelector(".feed-load-more-status");

  // Refresh when the user requests more news.
  loadMoreButton?.addEventListener("click", async () => {
    loadMoreButton.disabled = true;
    loadMoreButton.textContent = "Loading...";
    loadMoreStatus.textContent = "Updating news...";

    const newCachedNews = await getNews();
    updateCachedNews(newCachedNews);
    window.location.reload();
  });
}

/** Escapes API-provided text before placing it inside HTML. */
export function escapeHtml(value) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => entities[character],
  );
}

/** Allows only HTTP and HTTPS URLs from external data. */
export function safeHttpUrl(value) {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? escapeHtml(url.href)
      : "";
  } catch {
    return "";
  }
}

/** Formats an API timestamp as an English date in UTC. */
export function formatDate(value) {
  if (!value || Number.isNaN(Date.parse(value))) return "";

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function buildMainHTML(mainElement, cachedNews, shouldOfferLoadMore) {
  // Use cached articles only when the cache contains a valid article array.
  const articles = Array.isArray(cachedNews?.articles)
    ? cachedNews.articles
    : [];

  // Read favorites once so every feed card starts with its correct pressed state.
  const favoriteArticles = getInterestNews();

  // Convert every article into its card markup, then combine the cards into one string.
  // Pass only the article so map's index does not override the image option.
  const articleCards = articles
    .map((article) =>
      buildArticle(article, true, isNewsFavorite(article, favoriteArticles)),
    )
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

  // Enable favorite toggling after the feed cards are inserted.
  activateFavoriteButtons(mainElement);
}

/** Adds one delegated click listener for favorite buttons in a page container. */
export function activateFavoriteButtons(mainElement) {
  // Avoid attaching another listener when the user navigates between page builders.
  if (favoriteButtonContainers.has(mainElement)) return;
  favoriteButtonContainers.add(mainElement);

  // Handle clicks on each card's favorite button, including clicks on its icon.
  mainElement.addEventListener("click", (event) => {
    const button = event.target.closest(".like-button");
    if (!button || !mainElement.contains(button)) return;

    // Restore the article object and toggle its saved state in local storage.
    const article = JSON.parse(button.dataset.article);
    const isFavorite = toggleInterestNews(article);

    // Keep the button's accessibility state and label synchronized with storage.
    button.setAttribute("aria-pressed", String(isFavorite));
    button.setAttribute(
      "aria-label",
      `${isFavorite ? "Remove from" : "Add to"} favorites: ${article.title || "Untitled article"}`,
    );
    button.querySelector(".visually-hidden").textContent = isFavorite
      ? "Remove from favorites"
      : "Add to favorites";
  });
}

/** Renders one API article with its details, optional image, and favorite button. */
export function buildArticle(
  article,
  showImage = true,
  isFavoriteArticle = isNewsFavorite(article),
) {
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

  // Keep the article data on its favorite button so toggling works on either page.
  const serializedArticle = escapeHtml(JSON.stringify(article));

  // Return the complete article card with its details and current favorite state.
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
          aria-label="${isFavoriteArticle ? "Remove from" : "Add to"} favorites: ${title}"
          aria-pressed="${isFavoriteArticle}"
          data-article="${serializedArticle}"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.8 8.7c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" />
          </svg>
          <span class="visually-hidden">${isFavoriteArticle ? "Remove from favorites" : "Add to favorites"}</span>
        </button>
      </div>
    </article>
  `;
}
