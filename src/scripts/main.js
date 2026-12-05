// Load the global styles and the renderers/builders used to assemble the page.
import "../styles/main.css";
import { renderFooter } from "./modules/footer.mjs";
import { renderHeader } from "./modules/header.mjs";
import { mainBuilder } from "./builders/mainBuilder.js";

// Read the requested section from the URL. Default to Feed.
const requestedSection = new URLSearchParams(window.location.search).get(
  "page",
);
const sections = ["feed", "for-you", "interest"];
const section = sections.includes(requestedSection) ? requestedSection : "feed";

// Keep the browser tab title in sync with the selected section.
const sectionTitles = {
  feed: "Feed",
  "for-you": "For You",
  interest: "News of Interest",
};

// Inject the shared header and footer, then build the selected main section.
document.querySelector("#site-header").innerHTML = renderHeader(section);
document.querySelector("#site-footer").innerHTML = renderFooter();
document.title = `${sectionTitles[section]} | Brief News`;
mainBuilder(section);
