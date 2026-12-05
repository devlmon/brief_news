/** Shows the placeholder until saved news is implemented. */
export function interestBuilder(mainElement) {
  mainElement.innerHTML = `
    <section class="news-page interest-page" aria-labelledby="page-title">
      <h1 id="page-title">News of Interest</h1>
      <p class="feed-empty" role="status">This section is not available yet.</p>
    </section>
  `;
}
