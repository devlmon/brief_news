import { escapeHtml, safeHttpUrl } from "../utils.mjs";

/** Renders one API article with a safe link and its available image. */
export function renderNewsCard(article, showImage = true) {
  const title = escapeHtml(article.title || "Untitled article");
  const summary = escapeHtml(article.summary || "No summary is available.");
  const articleUrl = safeHttpUrl(article.url);
  const imageUrl = safeHttpUrl(article.imageUrl);
  const source = escapeHtml(article.source || article.provider || "");
  const date = escapeHtml(article.date);
  const datetime = escapeHtml(article.datetime);
  const titleContent = articleUrl
    ? `<a href="${articleUrl}" target="_blank" rel="noopener noreferrer">${title}</a>`
    : title;
  const image =
    showImage && imageUrl
      ? `
      <div class="news-image">
        <img src="${imageUrl}" alt="${title}" loading="lazy" />
      </div>
    `
      : showImage
        ? `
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

  return `
    <article class="news-card">
      ${image}
      <div class="news-card-content">
        ${source ? `<p class="news-source">${source}</p>` : ""}
        <h2>${titleContent}</h2>
        <p class="news-summary">${summary}</p>
        <time datetime="${datetime}">${date}</time>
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
