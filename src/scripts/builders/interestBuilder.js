import {
  getInterestNews,
  isNewsFavorite,
} from "../modules/interestStorage.mjs";
import { activateFavoriteButtons, buildArticle } from "../utils.mjs";

/** Builds the News of Interest page from the articles saved as favorites. */
export function interestBuilder(mainElement) {
  // Read the complete saved articles before deciding which page state to show.
  const favoriteArticles = getInterestNews();

  // Show an accessible empty state when the user has not saved any stories.
  if (favoriteArticles.length === 0) {
    mainElement.innerHTML = `
      <section class="news-page interest-page" aria-labelledby="page-title">
        <h1 id="page-title">News of Interest</h1>
        <p class="feed-empty" role="status">You have not saved any favorite stories yet.</p>
      </section>
    `;
    return;
  }

  // Render each favorite without an image and preserve its saved button state.
  const articleCards = favoriteArticles
    .map((article) =>
      buildArticle(article, false, isNewsFavorite(article, favoriteArticles)),
    )
    .join("");

  // Insert the compact, wrapping favorite-news collection into the page.
  mainElement.innerHTML = `
    <section class="news-page interest-page" aria-labelledby="page-title">
      <h1 id="page-title">News of Interest</h1>
      <div class="news-list">${articleCards}</div>
    </section>
  `;

  // Allow the user to toggle favorite state without reloading the page.
  activateFavoriteButtons(mainElement);
}
