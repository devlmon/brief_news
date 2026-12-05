/** Escapes API-provided text before placing it inside HTML. */
export function escapeHtml(value) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => entities[character],
  );
}

/** Allows only HTTP and HTTPS URLs from external data. */
export function safeHttpUrl(value) {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? escapeHtml(url.href)
      : "";
  } catch {
    return "";
  }
}

/** Formats an API timestamp as an English date in UTC. */
export function formatDate(value) {
  if (!value || Number.isNaN(Date.parse(value))) return "";

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(value));
}

/** Returns the first non-empty string, or an empty string if none exists. */
export function firstAvailableText(...values) {
  return (
    values.find((value) => typeof value === "string" && value.trim()) ?? ""
  );
}

/** Converts thrown errors and other thrown values into readable text. */
export function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
