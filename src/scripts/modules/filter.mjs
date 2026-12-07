import { getArticleTags } from "./articleOrganization.mjs";
import { formatDate } from "../utils.mjs";

// These keys are shared by the article data, checkboxes, and matching logic.
const filterGroups = [
  { key: "source", label: "Media outlet" },
  { key: "date", label: "Date" },
  { key: "category", label: "Category" },
];

function getArticleFilterData(article) {
  // Support both timestamp fields used by current and older cached articles.
  const publishedAt = article.publishedAt ?? article.datetime ?? "";

  // Use the same source, date, and category fields displayed by each article card.
  return {
    source: article.source || article.provider || "Unknown source",
    date: article.date || formatDate(publishedAt),
    category: getArticleTags(article),
  };
}

function getFilterOptions(articles, key) {
  // Convert category arrays into individual options while keeping scalar values intact.
  const values = articles.flatMap((article) => {
    const value = getArticleFilterData(article)[key];
    return Array.isArray(value) ? value : value ? [value] : [];
  });

  // Deduplicate labels and put dates newest-first; other values are alphabetical.
  return [...new Set(values)].sort((first, second) => {
    if (key === "date") {
      return Date.parse(second) - Date.parse(first);
    }

    return first.localeCompare(second);
  });
}

function createFilterGroup(group, articles) {
  // A fieldset gives each filter group an accessible label and independent options.
  const fieldset = document.createElement("fieldset");
  fieldset.className = "news-filter-group";
  fieldset.dataset.filterGroup = group.key;

  const legend = document.createElement("legend");
  legend.textContent = group.label;
  fieldset.append(legend);

  const options = getFilterOptions(articles, group.key);
  if (options.length === 0) {
    // Keep the group visible even when the cache has no values for it.
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "news-filter-empty";
    emptyMessage.textContent = "No options available.";
    fieldset.append(emptyMessage);
    return fieldset;
  }

  const optionList = document.createElement("div");
  optionList.className = "news-filter-options";

  // Using a label makes the full option row clickable and associates text with its checkbox.
  for (const option of options) {
    const label = document.createElement("label");
    label.className = "news-filter-option";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = option;
    checkbox.dataset.filterGroup = group.key;

    const text = document.createElement("span");
    text.textContent = option;

    label.append(checkbox, text);
    optionList.append(label);
  }

  fieldset.append(optionList);
  return fieldset;
}

function getSelectedFilters(dialog) {
  // Return a set for every group so an empty set consistently means "no restriction".
  return new Map(
    filterGroups.map(({ key }) => [
      key,
      new Set(
        [
          ...dialog.querySelectorAll(
            `input[data-filter-group="${key}"]:checked`,
          ),
        ].map((checkbox) => checkbox.value),
      ),
    ]),
  );
}

function matchesFilters(articleData, selectedFilters) {
  // A selected source/date/category must match, while multiple selections in one group are alternatives.
  for (const { key } of filterGroups) {
    const selected = selectedFilters.get(key);
    if (selected.size === 0) continue;

    // Articles can belong to multiple categories, so any selected category is a match.
    const articleValues = Array.isArray(articleData[key])
      ? articleData[key]
      : [articleData[key]];
    if (!articleValues.some((value) => selected.has(value))) return false;
  }

  return true;
}

/** Adds cache-backed filters to the rendered feed without modifying the cache. */
export function addFilter(mainElement, cachedNews) {
  // The rendered cards follow the same order as the cache's article list.
  const articles = Array.isArray(cachedNews?.articles)
    ? cachedNews.articles
    : [];
  const articleCards = [
    ...mainElement.querySelectorAll(".news-list .news-card"),
  ];

  const openButton = document.createElement("button");
  openButton.className = "news-filter-button";
  openButton.type = "button";
  // ARIA attributes announce that this button opens the associated dialog.
  openButton.setAttribute("aria-label", "Open filters");
  openButton.setAttribute("aria-haspopup", "dialog");
  openButton.setAttribute("aria-controls", "news-filter-dialog");
  openButton.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8"></circle>
      <path d="m16 16 5 5"></path>
    </svg>
  `;

  const dialog = document.createElement("dialog");
  dialog.className = "news-filter-dialog";
  dialog.id = "news-filter-dialog";
  // Connect the dialog's visible heading to its accessible name.
  dialog.setAttribute("aria-labelledby", "news-filter-title");

  const heading = document.createElement("h2");
  heading.id = "news-filter-title";
  heading.textContent = "Filter news";

  const closeButton = document.createElement("button");
  closeButton.className = "news-filter-close";
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close filters");
  closeButton.textContent = "×";

  const groups = document.createElement("div");
  groups.className = "news-filter-groups";
  for (const group of filterGroups) {
    groups.append(createFilterGroup(group, articles));
  }

  const actions = document.createElement("div");
  actions.className = "news-filter-actions";

  const clearButton = document.createElement("button");
  clearButton.className = "news-filter-clear";
  clearButton.type = "button";
  clearButton.textContent = "Clear filters";

  actions.append(clearButton);
  dialog.append(closeButton, heading, groups, actions);
  mainElement.append(openButton, dialog);

  const applyFilters = () => {
    const selectedFilters = getSelectedFilters(dialog);
    // Pair each card with its cached article and hide non-matching cards in place.
    articleCards.forEach((card, index) => {
      const articleData = getArticleFilterData(articles[index] ?? {});
      card.classList.toggle(
        "hide",
        !matchesFilters(articleData, selectedFilters),
      );
    });
  };

  // The native dialog supports keyboard dismissal; clicking its backdrop also closes it.
  openButton.addEventListener("click", () => dialog.showModal());
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("change", applyFilters);
  clearButton.addEventListener("click", () => {
    // Reset every checkbox and reapply the empty selection to show all articles.
    dialog
      .querySelectorAll('input[type="checkbox"]:checked')
      .forEach((checkbox) => {
        checkbox.checked = false;
      });
    applyFilters();
  });

  // Apply once on setup so cards start in sync with the filter state.
  applyFilters();
}
