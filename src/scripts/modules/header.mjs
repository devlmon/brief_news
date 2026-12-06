// This is where the data for each link is stored: destination, text, and icon.
const navigationItems = [
  {
    id: "feed",
    label: "Feed",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5h16v15H4zM8 8h8M8 12h8M8 16h5" /></svg>',
  },
  {
    id: "for-you",
    label: "For You",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>',
  },
  {
    id: "interest",
    label: "News of Interest",
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v17l-6-3.5L6 21zM9 8h6M9 12h6" /></svg>',
  },
];

export function renderHeader(currentPage) {
  // Here, a link is created for each section, and the currently open section is marked.
  const navigation = navigationItems
    .map(
      ({ id, label, icon }) => `
        <a class="nav-link" href="?page=${id}" aria-label="${label}" ${
          currentPage === id ? 'aria-current="page"' : ""
        }>
          ${icon}
          <span>${label}</span>
        </a>
      `,
    )
    .join("");

  // This returns the header HTML so that the caller can insert it into the page.
  return `
    <div class="header-content">
      <div class="brand">
        <a class="brand-link" href="?page=feed" aria-label="Brief News, home">
          <svg class="brand-logo" viewBox="0 0 48 48" role="img" aria-label="Brief News logo">
            <path d="M8 7h25a4 4 0 0 1 4 4v30H12a4 4 0 0 1-4-4z" />
            <path class="brand-logo-page" d="M14 14h16M14 20h16M14 26h10" />
            <path class="brand-logo-pen" d="m29 34 8-8 4 4-8 8-5 1z" />
          </svg>
          <span class="brand-title">
            <span class="brand-title-small">Brief News</span>
            <span class="brand-title-large">Brief News - WDD330 Final Project</span>
          </span>
        </a>
      </div>
      <nav class="site-navigation" aria-label="Main navigation">
        ${navigation}
      </nav>
    </div>
  `;
}
