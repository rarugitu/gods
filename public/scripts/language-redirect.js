// Sends a visitor of the bare address to the site in their browser's
// language, or in the default language when none of the site's languages
// fits. The page works without this script: it lists the languages as links.
//
// The page passes the addresses in the script tag:
//   data-languages   JSON, language code → address of its start page
//   data-default     code of the default language
(() => {
  const script = document.currentScript;
  if (!script) return;

  let addresses;
  try {
    addresses = JSON.parse(script.dataset.languages ?? "{}");
  } catch {
    return;
  }

  const codes = Object.keys(addresses);
  const wanted = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  // The whole tag first (`pt-BR`), then its language part (`pt`).
  const match = (tag) => {
    const lower = String(tag ?? "").toLowerCase();
    if (!lower) return undefined;
    const primary = lower.split("-")[0];
    return (
      codes.find((code) => code.toLowerCase() === lower) ??
      codes.find((code) => code.toLowerCase() === primary)
    );
  };

  let chosen;
  for (const tag of wanted) {
    chosen = match(tag);
    if (chosen) break;
  }

  const target = addresses[chosen ?? script.dataset.default];
  if (typeof target === "string" && target) {
    // `replace` keeps the bare address out of the history, so the Back
    // button does not bounce the visitor forward again.
    location.replace(target);
  }
})();
