// A script of the site's own. It loads only from the site, and it may send
// the visitor to another site as a hyperlink does.
const scan = "https://archive.org/details/some-book";
fetch("/gods/search-index.json");
fetch("https://example.org/gods/search-index.json");
import("./filters.js");
document.querySelector("a.scan").href = scan;
window.open("https://archive.org/details/some-book");
