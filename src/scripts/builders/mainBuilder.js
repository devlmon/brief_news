import { feedBuilder } from "./feedBuilder.js";
import { forYouBuilder } from "./forYouBuilder.js";
import { interestBuilder } from "./interestBuilder.js";

// Routes each section to its builder.
export function mainBuilder(section) {
  const mainElement = document.querySelector("#main-content");

  if (section === "feed") {
    feedBuilder(mainElement);
  } else if (section === "for-you") {
    // <- Work in progress
    forYouBuilder(mainElement);
  } else if (section === "interest") {
    // <- Work in progress
    interestBuilder(mainElement);
  }
}
