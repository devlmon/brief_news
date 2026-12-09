# Brief News

## WDD 330 · Final Web Application Proposal

Brief News is a quick, simple way to catch up on current events through short,
vertical news summaries. Readers can follow links to explore stories in more
detail.

## Audience and planned features

Designed for people with limited time who want an engaging way to stay informed.
The application is planned to include:

- A continuously updating feed with topic filters.
- Favorites and a personalized feed based on saved stories.
- News from NewsData.io and Spaceflight API, normalized for use across the app.
- Local storage for viewed articles and favorites.

Planned screens: **Feed**, **For You**, and **News of Interest**.

## Modules

- **News Feed:** displays cached stories, supports favorites, and offers feed updates.
- **Feed Filters:** filters the loaded feed by media outlet, date, and category; it
  does not send a separate search request. An empty-result message appears when
  no stories match, while the filter controls remain available.
- **News of Interest:** displays saved favorite stories and lets readers remove
  them from favorites.
- **News for You:** recommends cached stories matching the categories or
  media outlets of saved favorites.
- **News API:** the server fetches NewsData.io and Spaceflight News API data,
  normalizes and deduplicates results, and returns partial results if the
  Spaceflight API is unavailable.
- **Browser Storage:** keeps the feed cache and saved favorites in local storage.
- **Shared Tools:** provides article rendering, safe links, date formatting,
  image fallbacks, and shared page elements.

## Script organization

- `src/scripts/main.js` reads the requested section, injects the shared header
  and footer, and starts the page builder.
- `src/scripts/builders/mainBuilder.js` selects the builder for the current
  section.
- `src/scripts/builders/feedBuilder.js` loads or refreshes cached stories,
  renders the Feed, and adds its filters.
- `src/scripts/builders/forYouBuilder.js` builds recommendations from favorite
  categories and media outlets.
- `src/scripts/builders/interestBuilder.js` renders and manages saved favorites.
- `src/scripts/modules/filter.mjs` creates the Feed filter dialog and applies
  selected filters to the rendered articles.
- `src/scripts/modules/getNews.mjs` requests the combined `/api/news` response
  and normalizes its articles for the client.
- `src/scripts/modules/newsCache.mjs` reads, updates, and checks the age of the
  feed cache in local storage.
- `src/scripts/modules/interestStorage.mjs` stores and retrieves favorites in
  local storage.
- `src/scripts/modules/articleOrganization.mjs` normalizes article metadata,
  sorts stories, and identifies duplicates.
- `src/scripts/utils.mjs` renders article cards and provides shared formatting,
  URL-safety, favorite, and image-fallback helpers.
- `src/scripts/modules/header.mjs` and `footer.mjs` render shared page elements.
- `server.mjs` provides `/api/news` and serves the production build.

## Visual identity

| Element         | Specification             |
| --------------- | ------------------------- |
| Primary color   | `#453f78`                 |
| Secondary color | `#6290c3`                 |
| Neutral color   | `#eff6e0`                 |
| Headings        | Inter                     |
| Body            | Inter Tight               |
| Icon concept    | Newspaper with an ink pen |

## Timeline

- **Week 5:** finalize wireframes, set up the project structure, and test API responses.
- **Week 6:** build the page structure and styling, then implement search, feed,
  favorites, and personalization.
- **Week 7:** refine the design and animations, test, and fix issues.

## Challenges

Balancing project deadlines with other responsibilities will be challenging.
Personalization and favorites may require extra care when handling API data and
memory. Effective time management will be important to complete the project on
schedule.

## Project planning

[View the project plan on Trello](https://trello.com/b/3jQhW9HQ/wdd-330-final-project-team-04).

## Web Page

[Render](https://brief-news-app.onrender.com/).