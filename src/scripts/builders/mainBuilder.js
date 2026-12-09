import { feedBuilder } from "./feedBuilder.js";
import { forYouBuilder } from "./forYouBuilder.js";
import { interestBuilder } from "./interestBuilder.js";

/**
 * Finds the page's main container and runs the builder for the selected section.
 * The builders are responsible for fetching or reading data and rendering that section.
 */
export function mainBuilder(section) {
  // All page sections are rendered inside the same main element.
  const mainElement = document.querySelector("#main-content");

  // Build the general news feed.
  if (section === "feed") {
    feedBuilder(mainElement);
  } else if (section === "for-you") {
    // Build recommendations from categories and sources in saved favorites.
    forYouBuilder(mainElement);
  } else if (section === "interest") {
    // Build the list of articles the user has saved.
    interestBuilder(mainElement);
  }
}
