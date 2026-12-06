/** Shows the placeholder until personalized news is implemented. */
export function forYouBuilder(mainElement) {
  mainElement.innerHTML = `
    <section class="news-page feed-page" aria-labelledby="page-title">
      <h1 id="page-title">For You</h1>
      <p class="feed-empty" role="status">This section is not available yet.</p>
    </section>
  `;
}
