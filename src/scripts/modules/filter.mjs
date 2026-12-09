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
    // Keep an explicit fallback so every article can be compared consistently.
    source: article.source || article.provider || "Unknown source",
    // The cache may already have a formatted date, otherwise format its timestamp.
    date: article.date || formatDate(publishedAt),
    // Tags are an array because an article can belong to multiple categories.
    category: getArticleTags(article),
  };
}

function getFilterOptions(articles, key) {
  // Convert category arrays into individual options while keeping scalar values intact.
  const values = articles.flatMap((article) => {
    const value = getArticleFilterData(article)[key];
    // Flatten category arrays; wrap one source/date string so all options are collected.
    return Array.isArray(value) ? value : value ? [value] : [];
  });

  // Deduplicate labels and put dates newest-first; other values are alphabetical.
  // Set removes repeated choices before sorting them for the dialog.
  return [...new Set(values)].sort((first, second) => {
    if (key === "date") {
      // Parse displayable dates into numbers so newer dates sort before older dates.
      return Date.parse(second) - Date.parse(first);
    }

    return first.localeCompare(second);
  });
}

function createFilterGroup(group, articles) {
  // A fieldset gives each filter group an accessible label and independent options.
  const fieldset = document.createElement("fieldset");
  // The key links this visible group to article data and its checkboxes.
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
    // Store the group key so selected values can be gathered by category.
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
        // Find checked inputs only in this group, then keep their option values.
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
    // With no selection in a group, that group does not limit the results.
    if (selected.size === 0) continue;

    // Articles can belong to multiple categories, so any selected category is a match.
    const articleValues = Array.isArray(articleData[key])
      ? articleData[key]
      : [articleData[key]];
    // If this article matches no selected value for this group, reject it.
    if (!articleValues.some((value) => selected.has(value))) return false;
  }

  // Passing every group means the article satisfies all active filter groups.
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

  // Build controls with DOM methods so labels and accessible attributes stay explicit.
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
  // Generate one checkbox group for each supported kind of article metadata.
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
  // Put the completed dialog together before adding it to the page.
  dialog.append(closeButton, heading, groups, actions);
  mainElement.append(openButton, dialog);

  // Keep the empty-state element available so it can be added or removed as filters change.
  let emptyMessage = null;
  const newsList = mainElement.querySelector(".news-list");

  const applyFilters = () => {
    const selectedFilters = getSelectedFilters(dialog);
    // Only show the filtered empty state when at least one filter is selected.
    const hasActiveFilters = [...selectedFilters.values()].some(
      (selected) => selected.size > 0,
    );
    let matchingArticleCount = 0;

    // Pair each card with its cached article and hide non-matching cards in place.
    // The shared index is valid because cards were rendered in cache order.
    articleCards.forEach((card, index) => {
      const articleData = getArticleFilterData(articles[index] ?? {});
      const matches = matchesFilters(articleData, selectedFilters);
      card.classList.toggle("hide", !matches);
      if (matches) matchingArticleCount += 1;
    });

    // Show an accessible message for an empty filtered result without disabling the controls.
    if (hasActiveFilters && matchingArticleCount === 0) {
      if (!emptyMessage) {
        emptyMessage = document.createElement("p");
        emptyMessage.className = "feed-empty";
        emptyMessage.setAttribute("role", "status");
        emptyMessage.textContent =
          "No news is available for the selected filters.";
        newsList.append(emptyMessage);
      }
    } else if (emptyMessage) {
      // Remove the message as soon as the current filters produce visible articles.
      emptyMessage.remove();
      emptyMessage = null;
    }
  };

  // The native dialog supports keyboard dismissal; clicking its backdrop also closes it.
  // showModal() makes the dialog modal, while close() restores the page behind it.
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
