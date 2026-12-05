export function renderFooter() {
  // This returns the footer HTML so that the caller can insert it into the page.
  return `
    <div class="footer-content">
      <p class="footer-project">Brief News - WDD330 Final Project</p>
      <p class="footer-author">Luis Eduardo Montenegro Llamozas</p>
      <p class="footer-copyright">&copy; ${new Date().getFullYear()}</p>
      <nav class="social-links" aria-label="Social media links">
        <a href="https://github.com/devlmon/" target="_blank" rel="noreferrer" aria-label="GitHub">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.2.8-.6v-2.1c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.2-1.7-1.2-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 .1.7 2.3 3.6 1.6.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.3-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.4 10.4 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.7 1.1 2.9 0 4.2-2.6 5.2-5.1 5.5.4.3.8 1 .8 2v3c0 .4.2.7.8.6A11.1 11.1 0 0 0 12 .9Z" />
          </svg>
          <span>GitHub</span>
        </a>
        <a href="https://www.linkedin.com/in/luismon7/" target="_blank" rel="noreferrer" aria-label="LinkedIn">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5.2 3.5a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM3.4 9h3.7v11.6H3.4zM9.2 9h3.5v1.6h.1A3.8 3.8 0 0 1 16.2 8c3.8 0 4.5 2.5 4.5 5.7v6.9H17v-6.1c0-1.5 0-3.4-2.1-3.4s-2.4 1.6-2.4 3.3v6.2H9.2z" />
          </svg>
          <span>LinkedIn</span>
        </a>
      </nav>
    </div>
  `;
}
