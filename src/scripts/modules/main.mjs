import { renderArticle as renderNewsCard } from "../builders/feedBuilder.js";
import { escapeHtml } from "../utils.mjs";

// Show an error first, or a progress message while existing stories update.
function renderFeedStatus(options, hasArticles) {
  if (options.errorMessage) {
    return `<p class="feed-error" role="alert">${escapeHtml(options.errorMessage)}</p>`;
  }

  if (options.loading && hasArticles) {
    return '<p class="feed-status" role="status">Updating stories...</p>';
  }

  return "";
}

// Explain why the feed is empty without nesting several conditions in the HTML.
function renderEmptyState(options, hasArticles) {
  if (hasArticles) return "";
  if (options.loading) {
    return '<p class="feed-empty" role="status">Loading stories...</p>';
  }
  if (options.errorMessage) {
    return '<p class="feed-empty" role="status">Stories could not be loaded.</p>';
  }

  return '<p class="feed-empty" role="status">No stories are available right now.</p>';
}

// Offer a retry only after an error that the user can try to resolve.
function renderRetryButton(retryable) {
  if (!retryable) return "";
  return '<button class="load-more-button" type="button" data-action="retry">Try again</button>';
}

// Show pagination only when there are stories and another page is available.
function renderLoadMoreButton(showLoadMore, hasArticles, loading) {
  if (!showLoadMore || !hasArticles) return "";

  const label = loading ? "Loading..." : "Load More";
  const disabled = loading ? "disabled" : "";
  return `<button class="load-more-button" type="button" data-action="load-more" ${disabled}>${label}</button>`;
}

/** Builds and inserts the feed HTML inside the page's main element. */
export function buildMain(mainElement, articles, options = {}) {
  const hasArticles = articles.length > 0;
  const status = renderFeedStatus(options, hasArticles);
  const emptyState = renderEmptyState(options, hasArticles);
  const retryButton = renderRetryButton(options.retryable);
  const loadMoreButton = renderLoadMoreButton(
    options.showLoadMore,
    hasArticles,
    options.loading,
  );

  // Keep the page layout here; article markup is handled by the shared renderer.
  mainElement.innerHTML = `
    <section class="news-page feed-page" aria-labelledby="page-title">
      <h1 id="page-title">Feed</h1>
      ${status}
      <div class="news-list">
        ${articles.map((article) => renderNewsCard(article)).join("")}
      </div>
      ${emptyState}
      ${retryButton}
      ${loadMoreButton}
    </section>
  `;
}
