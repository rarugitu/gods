// The state of a page in its address, so that a filtered list or a search can
// be linked to and the Back button returns to it. It stands behind the "#"
// (`#q=words`): a browser never sends that part to the server, so nobody but
// the reader learns what is looked for. Nothing is stored anywhere else. The
// links of the language switch carry the state over to the other languages.

/** The values in the address; null when it names a place in the page (`#main`). */
function values() {
  const fragment = location.hash.slice(1);
  if (fragment !== "" && !fragment.includes("=")) return null;
  return new URLSearchParams(fragment);
}

/**
 * @param {string} name
 * @returns {string} "" when the address does not hold it.
 */
export function readAddress(name) {
  return values()?.get(name) ?? "";
}

/** The fragment of the state shown now, with its "#"; "" for none. */
let current = "";

function carryOver() {
  for (const link of document.querySelectorAll("header a[hreflang]")) {
    link.hash = current;
  }
}

/**
 * Writes the state into the address; an empty value is left out.
 * @param {Record<string, string>} state
 * @param {{ step: boolean }} options `step`: Back returns to the address before.
 */
export function writeAddress(state, { step }) {
  const filled = Object.entries(state).filter(([, value]) => value !== "");
  const fragment = String(new URLSearchParams(filled));
  const next = fragment === "" ? "" : `#${fragment}`;
  if (next !== current) {
    const address = location.pathname + location.search + next;
    if (step) history.pushState(null, "", address);
    else history.replaceState(null, "", address);
  }
  current = next;
  carryOver();
}

/**
 * Shows the state of the address, now and whenever Back, Forward or a link
 * changes it.
 * @param {() => void} show
 */
export function followAddress(show) {
  const follow = () => {
    if (values() === null) {
      // The skip link led to a place in the page: what is shown stays, and
      // so does its address.
      history.replaceState(
        null,
        "",
        location.pathname + location.search + current,
      );
      return;
    }
    current = location.hash;
    carryOver();
    show();
  };
  window.addEventListener("popstate", () => {
    // Back from a place in the page, such as a source note: what is shown is
    // right already, and showing it anew would take the focus away.
    if (location.hash !== current) follow();
  });
  if (values() === null) show();
  else follow();
}
