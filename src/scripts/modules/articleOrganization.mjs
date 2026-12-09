// Ignore common English words so small wording changes do not hide matching news.
const ignoredWords = new Set([
  "a",
  "about",
  "after",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "before",
  "but",
  "by",
  "for",
  "from",
  "has",
  "have",
  "in",
  "into",
  "is",
  "it",
  "its",
  "of",
  "on",
  "or",
  "the",
  "their",
  "this",
  "to",
  "was",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
]);

// Convert either provider's article schema into one stable server response shape.
export function normalizeArticle(article, provider, retrievedAt) {
  // Read author data from either provider and reduce it to a display-ready string.
  // Nullish coalescing keeps valid empty or false-like API values distinct from missing fields.
  const creators = article.creator ?? article.authors ?? article.author ?? "";
  // Provider APIs may describe one author as text or many authors as strings/objects.
  const author = Array.isArray(creators)
    ? creators
        // Keep string names and read the name property from author objects.
        .map((creator) =>
          typeof creator === "string" ? creator : creator?.name,
        )
        // Remove missing names so the final list has no blank entries.
        .filter(Boolean)
        // Present multiple author names as one readable string.
        .join(", ")
    : typeof creators === "string"
      ? creators
      : "";

  // Resolve images, source labels, and article text from either provider schema.
  const imageUrl =
    article.imageUrl ??
    article.image_url ??
    article.media?.image_url ??
    article.urlToImage ??
    "";
  // Some providers return a source name as text; others return it in an object.
  const sourceLabel =
    (typeof article.source === "string"
      ? article.source
      : (article.source?.name ??
        article.source_name ??
        article.source_id ??
        article.news_site)) ?? provider;
  const source = sourceLabel || provider;
  const content =
    article.content === "ONLY AVAILABLE IN PAID PLANS"
      ? ""
      : (article.content ?? "");

  // Keep only valid publication dates; retrieval time remains a separate field.
  const publishedAt = [
    article.publishedAt,
    article.published_at,
    article.pubDate,
  ].find(
    // Ignore non-strings, whitespace-only values, and dates JavaScript cannot parse.
    (value) =>
      typeof value === "string" &&
      value.trim() &&
      Number.isFinite(Date.parse(value)),
  );

  // Return common field names while retaining duplicate and provider identity.
  return {
    id: article.id ?? "",
    provider,
    duplicate: article.duplicate === true,
    author,
    title: article.title ?? "",
    content,
    summary:
      article.meta_description ??
      article.description ??
      article.summary ??
      article.ai?.summary ??
      content,
    url: article.url ?? article.link ?? "",
    image_url: imageUrl,
    source,
    tags: getArticleTags(article),
    publishedAt: publishedAt ?? null,
    retrievedAt,
  };
}

// Return one copy of each story while preferring the record with richer details.
export function deduplicateArticles(articles) {
  // Keep the accepted articles in a list so their display order remains stable.
  const uniqueArticles = [];

  // Examine each API or cache entry against articles already accepted.
  for (const article of articles) {
    // Ignore malformed entries but keep flagged stories available for group comparison.
    if (!article || typeof article !== "object") {
      continue;
    }

    // Find an existing article that represents the same underlying story.
    const duplicateIndex = uniqueArticles.findIndex((existingArticle) =>
      areDuplicateArticles(existingArticle, article),
    );

    // Keep this article when no existing record matches it.
    if (duplicateIndex === -1) {
      uniqueArticles.push(article);
      continue;
    }

    // Prefer an unflagged record, then use detail quality to choose between equivalent copies.
    if (shouldReplaceArticle(uniqueArticles[duplicateIndex], article)) {
      // Replace in place so the duplicate keeps its position in the result list.
      uniqueArticles[duplicateIndex] = article;
    }
  }

  // Return the stable list after all known duplicate copies have been compared.
  return uniqueArticles;
}

// Order articles by when the server received them, newest first and stably on ties.
export function sortArticlesByRetrievalDate(articles) {
  // Map adds sortable timestamps and original positions, then the final map returns the articles only.
  // Keep original order when retrieval timestamps tie or are absent.
  return articles
    .map((article, index) => ({
      article,
      index,
      retrievedAt: getRetrievalTime(article),
    }))
    .sort((first, second) => {
      if (first.retrievedAt === second.retrievedAt) {
        return first.index - second.index;
      }

      // Subtracting in this order sorts newest retrieval timestamps first.
      return second.retrievedAt - first.retrievedAt;
    })
    .map(({ article }) => article);
}

// Treat invalid or missing retrieval timestamps as older than valid timestamps.
function getRetrievalTime(article) {
  return getValidRetrievalTime(article) ?? Number.NEGATIVE_INFINITY;
}

// Return a valid retrieval timestamp or null when the article has none.
function getValidRetrievalTime(article) {
  // Date.parse returns NaN when the field is empty or not a recognized date.
  const retrievedAt = Date.parse(article?.retrievedAt ?? "");
  // Use null for invalid dates so callers can distinguish them from timestamp zero.
  return Number.isFinite(retrievedAt) ? retrievedAt : null;
}

// Read the first valid publication timestamp supported by either provider.
function getPublicationTime(article) {
  // Check normalized and raw API field names without trusting malformed records.
  const publicationDates = [
    article?.publishedAt,
    article?.published_at,
    article?.pubDate,
  ];

  // Ignore missing or invalid values so another supported field can still be used.
  for (const publicationDate of publicationDates) {
    if (typeof publicationDate !== "string" || !publicationDate.trim()) {
      continue;
    }

    const publicationTime = Date.parse(publicationDate);
    if (Number.isFinite(publicationTime)) {
      return publicationTime;
    }
  }

  // Missing publication dates sort after every valid timestamp.
  return Number.NEGATIVE_INFINITY;
}

// Choose the best record in a duplicate group without discarding isolated flagged articles.
function shouldReplaceArticle(existingArticle, candidateArticle) {
  // Prefer the record retrieved first whenever both timestamps are comparable.
  const existingRetrievedAt = getValidRetrievalTime(existingArticle);
  const candidateRetrievedAt = getValidRetrievalTime(candidateArticle);
  // Earlier retrieval time wins because it usually represents the provider's primary record.
  if (
    existingRetrievedAt !== null &&
    candidateRetrievedAt !== null &&
    existingRetrievedAt !== candidateRetrievedAt
  ) {
    return candidateRetrievedAt < existingRetrievedAt;
  }

  // Prefer a timestamped record when only one duplicate has a valid retrieval time.
  if (existingRetrievedAt === null && candidateRetrievedAt !== null) {
    return true;
  }
  if (existingRetrievedAt !== null && candidateRetrievedAt === null) {
    return false;
  }

  // Prefer a record with a valid publication time over an undated duplicate.
  const existingHasPublicationTime = Number.isFinite(
    getPublicationTime(existingArticle),
  );
  const candidateHasPublicationTime = Number.isFinite(
    getPublicationTime(candidateArticle),
  );
  if (existingHasPublicationTime !== candidateHasPublicationTime) {
    return candidateHasPublicationTime;
  }

  // Keep NewsData.io's unflagged representative when both copies are present.
  if (
    existingArticle.duplicate === true &&
    candidateArticle.duplicate === false
  ) {
    return true;
  }

  // Do not replace an unflagged representative with a flagged copy.
  if (
    existingArticle.duplicate === false &&
    candidateArticle.duplicate === true
  ) {
    return false;
  }

  // If neither copy has a decisive provider flag, prefer the record with more details.
  return articleQuality(candidateArticle) > articleQuality(existingArticle);
}

// Compare IDs, canonical URLs, headlines, article text, tags, and image identity.
export function areDuplicateArticles(firstArticle, secondArticle) {
  // Treat matching IDs as conclusive only when both records came from one provider.
  if (
    firstArticle.id &&
    secondArticle.id &&
    firstArticle.id === secondArticle.id &&
    firstArticle.provider &&
    firstArticle.provider === secondArticle.provider
  ) {
    return true;
  }

  // A canonical URL match identifies the same page despite tracking parameters.
  const firstUrl = canonicalizeUrl(firstArticle.url ?? firstArticle.link);
  const secondUrl = canonicalizeUrl(secondArticle.url ?? secondArticle.link);
  if (firstUrl && firstUrl === secondUrl) {
    return true;
  }

  // Calculate headline overlap after punctuation, casing, and common words are removed.
  const titleSimilarity = textSimilarity(
    firstArticle.title,
    secondArticle.title,
  );

  // Identical normalized headlines are a strong duplicate signal across publishers.
  if (
    titleSimilarity === 1 &&
    normalizeText(firstArticle.title) &&
    normalizeText(secondArticle.title)
  ) {
    return true;
  }

  // Compare descriptions and available body text without paid-plan placeholders.
  const contentSimilarity = textSimilarity(
    articleText(firstArticle),
    articleText(secondArticle),
  );

  // Compare labels as supporting evidence rather than treating shared categories as duplicates.
  const tagSimilarity = setSimilarity(
    new Set(getArticleTags(firstArticle).map(normalizeText)),
    new Set(getArticleTags(secondArticle).map(normalizeText)),
  );

  // Compare image URLs after removing query strings commonly used for transformations or tracking.
  const firstImage = canonicalizeUrl(
    firstArticle.imageUrl ??
      firstArticle.image_url ??
      firstArticle.media?.image_url,
    true,
  );
  const secondImage = canonicalizeUrl(
    secondArticle.imageUrl ??
      secondArticle.image_url ??
      secondArticle.media?.image_url,
    true,
  );
  const sameImage = Boolean(firstImage && firstImage === secondImage);

  // Several weaker signals are combined below so one shared tag alone is not enough.
  // Similar headlines plus overlapping text usually identify syndicated copies.
  if (titleSimilarity >= 0.72 && contentSimilarity >= 0.35) {
    return true;
  }

  // A matching image and tags can confirm headlines that have been lightly rewritten.
  if (titleSimilarity >= 0.65 && sameImage && tagSimilarity >= 0.35) {
    return true;
  }

  // Strong text overlap is enough when the headlines also share meaningful terms.
  if (titleSimilarity >= 0.55 && contentSimilarity >= 0.65) {
    return true;
  }

  // Long descriptions that closely match remain useful when one headline changed more.
  return contentSimilarity >= 0.85 && titleSimilarity >= 0.3;
}

// Extract comparable labels from both providers' different tag and event schemas.
export function getArticleTags(article) {
  // Collect the fields commonly used for categories, keywords, launches, and events.
  const tagFields = [
    article.keyword,
    article.keywords,
    article.category,
    article.categories,
    article.tags,
    article.launches,
    article.events,
  ];

  // Flatten nested labels, normalize them, and remove repeated or empty values.
  return [
    ...new Set(
      // flatMap handles nested arrays; normalizeText makes equivalent labels match.
      tagFields.flatMap(flattenLabels).map(normalizeText).filter(Boolean),
    ),
  ];
}

// Turn an article's available textual fields into one comparable text sample.
function articleText(article) {
  // Gather fields that can contain article text or a provider-generated summary.
  const textFields = [
    article.content,
    article.meta_description,
    article.description,
    article.summary,
    article.ai?.summary,
  ];

  // Remove empty values and NewsData.io's paid-plan placeholder before comparison.
  return textFields
    .filter(
      (value) =>
        typeof value === "string" &&
        value.trim() &&
        !/^only available in .* plans?$/i.test(value.trim()),
    )
    .join(" ");
}

// Score records so duplicate groups retain the most useful version for the page.
function articleQuality(article) {
  // Count textual length without allowing one unusually long body to dominate.
  const textLength = Math.min(articleText(article).trim().length / 250, 4);

  // Reward core fields that improve a news card or help identify it in the cache.
  return (
    // A title is especially useful for display and duplicate matching.
    (article.title ? 2 : 0) +
    textLength +
    // URLs, images, tags, and authors add useful card or matching details.
    (article.url || article.link ? 1 : 0) +
    (article.imageUrl || article.image_url || article.media?.image_url
      ? 1.5
      : 0) +
    (getArticleTags(article).length ? 1 : 0) +
    (article.creator || article.author || article.authors ? 0.5 : 0)
  );
}

// Normalize URLs while preserving meaningful article query parameters.
function canonicalizeUrl(value, ignoreQuery = false) {
  // An absent or non-string value cannot be used as URL evidence.
  if (typeof value !== "string" || !value.trim()) {
    return "";
  }

  // Parse absolute HTTP URLs before comparing their host, path, and optional query.
  try {
    const url = new globalThis.URL(value);
    // A www prefix, letter case, and trailing slash do not change page identity.
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.toLowerCase().replace(/\/+$/, "");

    // Keep article identifiers but remove common tracking-only query parameters.
    const queryParameters = ignoreQuery
      ? []
      : [...url.searchParams.entries()]
          .filter(
            // Drop known tracking keys but keep query values that may identify an article.
            ([name]) =>
              !/^utm_/i.test(name) &&
              !["fbclid", "gclid", "mc_cid", "mc_eid"].includes(
                name.toLowerCase(),
              ),
          )
          .sort(
            // Sort query pairs so different parameter order gives the same URL key.
            ([firstName, firstValue], [secondName, secondValue]) =>
              firstName.localeCompare(secondName) ||
              firstValue.localeCompare(secondValue),
          );
    const query = queryParameters.length
      ? `?${new globalThis.URLSearchParams(queryParameters)}`
      : "";

    // Return the stable URL identity, omitting image transformation parameters when requested.
    return `${host}${path}${query}`;
  } catch {
    // If a provider gives a non-absolute URL, compare its normalized text instead.
    return normalizeText(value);
  }
}

// Normalize punctuation, accents, and casing before token comparisons.
function normalizeText(value) {
  // Ignore absent or non-string fields instead of turning them into misleading text.
  if (typeof value !== "string") {
    return "";
  }

  // Split accented letters, remove their marks, lowercase the text, and replace punctuation with spaces.
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Compare two strings using the Dice coefficient over meaningful word tokens.
function textSimilarity(firstValue, secondValue) {
  // Convert each string into a set so repeated words do not inflate similarity.
  const firstTokens = getTokens(firstValue);
  const secondTokens = getTokens(secondValue);

  // Empty samples provide no evidence that two articles are the same.
  return setSimilarity(firstTokens, secondTokens);
}

// Tokenize normalized text and omit common words that add little identifying value.
function getTokens(value) {
  // Normalize first so punctuation and letter casing do not affect the token set.
  const normalized = normalizeText(value);

  // Return the distinct informative words from the normalized text.
  return new Set(
    normalized
      .split(" ")
      // Single-character and common words are too weak to identify a story.
      .filter((word) => word.length > 1 && !ignoredWords.has(word)),
  );
}

// Compute overlap between two sets, returning zero if either one is empty.
function setSimilarity(firstSet, secondSet) {
  // Empty metadata cannot support a duplicate decision.
  if (!firstSet.size || !secondSet.size) {
    return 0;
  }

  // Count the tokens or labels shared by both article records.
  let sharedCount = 0;
  // Count each shared token once because both inputs are sets.
  for (const value of firstSet) {
    if (secondSet.has(value)) {
      sharedCount += 1;
    }
  }

  // The Dice coefficient tolerates small additions or removals between publishers.
  // Divide by the total set sizes to produce a 0-to-1 Dice similarity score.
  return (2 * sharedCount) / (firstSet.size + secondSet.size);
}

// Read simple labels and common name/title fields from nested provider metadata.
function flattenLabels(value) {
  // A plain string is already a useful label.
  if (typeof value === "string") {
    return [value];
  }

  // Recurse through arrays because API tags may be strings or nested objects.
  if (Array.isArray(value)) {
    return value.flatMap(flattenLabels);
  }

  // Extract only descriptive keys from objects, not IDs or arbitrary metadata.
  if (value && typeof value === "object") {
    // Only these descriptive fields are meaningful across the supported API schemas.
    return ["name", "title", "slug", "type"].flatMap((key) =>
      flattenLabels(value[key]),
    );
  }

  // Ignore values that do not provide a comparable label.
  return [];
}
