import { formatDate } from "../utils.mjs";

export async function getNews() {
  // Requests NewsAPI and SpaceflightAPI articles published during the previous seven days.
  // Save the time when the API requests are about to start.
  const retrievedAt = new Date().toISOString();

  // Request articles from both APIs at the same time.
  const [newsAPIData, spaceflightAPIData] = await Promise.all([
    callNewsAPI(),
    callSpaceflightAPI(),
  ]);

  // Combine and normalize both sets of articles into one cache structure.
  // Each article keeps only these shared fields:
  // title, summary, url, imageUrl, source, author, publishedAt, datetime, and date.
  const cache = {
    articles: mergeNews(newsAPIData, spaceflightAPIData),
    retrievedAt,
  };

  // Return the unified cache structure for builders to use and save.
  return cache;
}

function mergeNews(newsAPIData, spaceflightAPIData) {
  // Combines articles from both APIs and maps their fields to shared names.
  return [...newsAPIData.articles, ...spaceflightAPIData.results].map(
    normalizeArticle,
  );
}

function normalizeArticle(article) {
  // Converts the fields of an article from either API into a shared structure for the feed.
  // Both APIs use one of these two names for the publication date.
  const publishedAt = article.publishedAt ?? article.published_at ?? "";

  // NewsAPI returns source.name; Spaceflight returns news_site.
  const sourceName = article.source?.name ?? article.news_site ?? "";

  // Convert Spaceflight's author list into the same text field as NewsAPI.
  const author =
    article.author ||
    article.authors
      ?.map((articleAuthor) => articleAuthor.name)
      .filter(Boolean)
      .join(", ") ||
    "";

  return {
    // Store all author names under one shared field.
    author,
    // Both APIs call the article title "title".
    title: article.title ?? "",
    // NewsAPI uses description; Spaceflight uses summary.
    summary: article.description ?? article.summary ?? article.content ?? "",
    // Both APIs call the article link "url".
    url: article.url ?? "",
    // NewsAPI uses urlToImage; Spaceflight uses image_url.
    imageUrl: article.urlToImage ?? article.image_url ?? "",
    // Store the publisher name in one field.
    source: sourceName,
    // Store the publication timestamp under a shared name.
    publishedAt,
    // Provide the machine-readable date used by the article card.
    datetime: publishedAt,
    // Provide the human-readable date used by the article card.
    date: formatDate(publishedAt),
  };
}

async function callNewsAPI() {
  // Request to the NewsAPI to get articles published during the previous seven days.
  // Calculate the start date for the seven-day search window.
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const from = oneWeekAgo.toISOString().split("T")[0];

  // Use the server proxy so the NewsAPI key stays out of the browser.
  const query = new URLSearchParams({ from, language: "en" });

  try {
    // Fetch the JSON data from the server proxy, which calls NewsAPI.
    const response = await fetch(`/api/news?${query}`, {
      headers: { Accept: "application/json" },
    });
    const responseText = await response.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(
        `NewsAPI endpoint returned an invalid response (HTTP ${response.status}).`,
      );
    }

    // If the request was unsuccessful, throw an error so the catch block can log it.
    if (!response.ok || data?.status === "error") {
      throw new Error(
        data?.message ??
          data?.error ??
          `NewsAPI request failed with HTTP ${response.status}.`,
      );
    }
    if (!Array.isArray(data?.articles)) {
      throw new Error("NewsAPI response did not contain an articles array.");
    }

    // Return the parsed JSON data if the request was successful.
    return data;
  } catch (error) {
    // Log network or JSON parsing errors instead of building a failure result.
    console.error("Could not retrieve NewsAPI articles:", error);
    return { articles: [] };
  }
}

async function callSpaceflightAPI() {
  // Requests Spaceflight News API articles published during the previous seven days.
  // Calculate the start date for the seven-day search window.
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const from = oneWeekAgo.toISOString();

  // Add the publication date and maximum page size to the request URL.
  const query = new URLSearchParams({
    published_at_gte: from,
    limit: "100",
  });

  try {
    // Fetch the articles published since the start of the weekly window.
    const response = await fetch(
      `https://api.spaceflightnewsapi.net/v4/articles/?${query}`,
      { headers: { Accept: "application/json" } },
    );
    const data = await response.json();

    // Throw API errors so the catch block can log them in one place.
    if (!response.ok) {
      throw new Error(
        data?.detail ??
          data?.message ??
          `Spaceflight News API request failed with HTTP ${response.status}.`,
      );
    }

    // Return the parsed JSON if the request was successful.
    return data;
  } catch (error) {
    // Log network or JSON parsing errors instead of building a failure result.
    console.error("Could not retrieve Spaceflight News API articles:", error);
    return { results: [] };
  }
}
