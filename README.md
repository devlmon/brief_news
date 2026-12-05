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
- News from NewsAPI and Spaceflight API, normalized for use across the app.
- Local storage for viewed articles and favorites.

Planned screens: **Feed**, **For You**, and **News of Interest**.

## Modules

- **News Feed:** display stories and manage feed interactions.
- **News Search:** retrieve stories according to selected filters.
- **News of Interest:** save and manage favorites.
- **Personalized News:** find stories related to the reader's interests.
- **Shared Tools:** reusable functionality for other modules.

## Script organization

- `src/scripts/main.js` injects the shared header and footer, then calls the page builder.
- `src/scripts/builders/mainBuilder.js` selects the builder for the current section.
- `src/scripts/builders/feedBuilder.js` builds the feed and manages its loading behavior.
- `src/scripts/builders/forYouBuilder.js` and `interestBuilder.js` show placeholders.
- `src/scripts/modules/newsCache.mjs` reads and stores feed data and checks its age.
- `src/scripts/modules/getNews.mjs` requests and combines NewsAPI's weekly pages.
- `src/scripts/modules/main.mjs` renders the feed inside the page's main element.
- `src/scripts/utils.mjs` contains shared formatting and safety helpers.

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

## Development

Requires Node.js. Install dependencies and start the local development server:

```sh
npm install
npm run start
```

Useful checks:

```sh
npm run lint
npm run format
npm run build
```

## NewsAPI configuration

Add your NewsAPI key to the ignored `.env` file:

```env
NEWSAPI_KEY=your_newsapi_key
```

Run `npm run start` from the project root. The Vite server keeps the key
private and proxies NewsAPI's `/everything` endpoint. The app searches for
`news` across the previous seven days, requests all available pages, and
combines the normalized articles into one JSON result.

## Feed caching

The current NewsAPI step returns the previous seven days of stories as one
normalized JSON result. Cache reading, merging, and saving will be connected in
a later step. For You and News of Interest do not use the API feed yet.

The API endpoint is available while running `npm run start`. The production
build is static; deploying it requires a server-side endpoint with the same
behavior so the NewsAPI key remains private.
