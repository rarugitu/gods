// The search page. The index is one file per language, made by the build and
// loaded when the first word is typed; everything runs in the browser and
// nothing that is typed leaves it or is stored in it. The page says what to use without scripts.
//
//   form[data-search]      hidden until this script runs
//     data-index           the address of the index
//     data-root            the address of the site, before every path of it
//     data-short-words     the words of the language that no line ends with,
//                          with spaces between them; absent when it has none
//   [data-status]          says what goes on, in the words of its `data-`
//                          attributes: loading, failed, count, none
//   [data-results]         the list the results are put into
//   template[data-result]  one result
//   [data-lists]           the lists to use instead, hidden by results
//   [data-without]         words for a page whose script does not run
import { followAddress, readAddress, writeAddress } from "./address.js";
import { bindShortWords, find, prepare } from "./search-match.js";

const NAME = "q";
/** How long to wait for the next letter before searching, in milliseconds. */
const PAUSE = 150;

const form = document.querySelector("form[data-search]");
if (form !== null) start(form);

/** @param {HTMLFormElement} form */
function start(form) {
  const input = form.elements.namedItem(NAME);
  const status = document.querySelector("[data-status]");
  const results = document.querySelector("[data-results]");
  const template = document.querySelector("template[data-result]");
  const lists = document.querySelector("[data-lists]");
  const root = form.dataset.root.replace(/\/$/, "");
  const shortWords = form.dataset.shortWords?.split(" ") ?? [];
  const bound = (text) => bindShortWords([text], shortWords)[0];

  let loading;
  const load = () => {
    loading ??= fetch(form.dataset.index)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then(prepare);
    // After a failure the next search tries again.
    loading.catch(() => {
      loading = undefined;
    });
    return loading;
  };

  const say = (words) => {
    if (status.textContent !== words) status.textContent = words;
  };

  /** One result: its name, what it is, and where the text matched. */
  const item = ({ entry, snippet }) => {
    const element = template.content.cloneNode(true);
    const link = element.querySelector("a");
    link.href = root + entry.path;
    link.textContent = bound(entry.name);
    const about = element.querySelector("[data-about]");
    if (entry.about.length > 0) {
      about.textContent = bound(entry.about.join(" · "));
    } else about.remove();
    const place = element.querySelector("[data-snippet]");
    if (snippet === null) {
      place.remove();
      return element;
    }
    const label = place.querySelector("[data-label]");
    if (snippet.label !== "") {
      label.textContent = bound(`${snippet.label}: `);
    } else label.remove();
    const words = document.createElement("span");
    if (snippet.lang !== "") words.lang = snippet.lang;
    // Words in another language than the page's have rules of their own.
    const texts = bindShortWords(
      snippet.pieces.map((piece) => piece.text),
      snippet.lang === "" ? shortWords : [],
    );
    snippet.pieces.forEach((piece, index) => {
      if (piece.match) {
        const mark = document.createElement("mark");
        mark.textContent = texts[index];
        words.append(mark);
      } else words.append(texts[index]);
    });
    place.append(words);
    return element;
  };

  let turn = 0;
  const show = async () => {
    turn += 1;
    const own = turn;
    const query = input.value.trim();
    if (query === "") {
      say("");
      results.replaceChildren();
      lists.hidden = false;
      return;
    }
    let index;
    try {
      const waiting = load();
      // Said only when the index does not come at once.
      const slow = setTimeout(() => {
        if (own === turn) say(status.dataset.loading);
      }, 300);
      index = await waiting.finally(() => clearTimeout(slow));
    } catch {
      if (own !== turn) return;
      results.replaceChildren();
      say(status.dataset.failed);
      lists.hidden = false;
      return;
    }
    // Something else was typed in the meantime.
    if (own !== turn) return;
    const found = find(index, query);
    results.replaceChildren(...found.map(item));
    lists.hidden = found.length > 0;
    say(
      (found.length > 0 ? status.dataset.count : status.dataset.none)
        // With a function, so that "$" in the words is only a "$".
        .replace("{count}", () => String(found.length))
        .replace("{query}", () => query),
    );
  };

  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Each letter would be a step for Back: the address is only replaced.
      writeAddress({ [NAME]: input.value.trim() }, { step: false });
      void show();
    }, PAUSE);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearTimeout(timer);
    writeAddress({ [NAME]: input.value.trim() }, { step: false });
    void show();
  });
  followAddress(() => {
    input.value = readAddress(NAME);
    void show();
  });
  form.hidden = false;
  for (const element of document.querySelectorAll("[data-without]")) {
    element.hidden = true;
  }
}
