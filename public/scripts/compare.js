// Compare: two or three gods side by side. The facts are those of the pages
// of the gods: the script loads these pages, copies the parts it compares and
// numbers their source notes anew. It knows no mythology and no relation: the
// page carries the choices, the rows and all the words.
//
//   form[data-compare]     hidden until this script runs
//     data-root            the address before the value of every choice
//     data-note, data-back the words of the links to and from a note
//     data-short-words     as on the search page (search.js)
//     optgroup             a mythology; data-inside: its name in a phrase
//     select[name]         one choice; its value is the path of a god page
//     button[type=reset]   clears them
//   [data-status]          says what goes on: choose, loading, failed, shown
//   [data-retry]           after a failure: a button that tries again
//   [data-comparison]      the comparison, with its words in `data-`
//     [data-title]         the names
//     [data-pairings]      which sources pair these gods, or that none does
//     [data-heads]         the list of the gods: picture, name, mythology
//     [data-row=<part>]    a row; [data-cells] in it takes a cell for each god
//       data-whole         the part of a page that says, for this row too,
//                          that nothing is known
//       data-pairs         on the row of those a god is paired with
//     [data-notes]         the source notes
//   [data-pair]            a pairing that a source makes: "<value> <value>"
//     [data-citations]     its sources
//   [data-without]         words for a page whose script does not run
//
// What it reads on a page of a god (src/components/pages/GodPage.astro):
// `h1`, `[data-part]` and in it `[data-id]`, `.note-mark a`, the notes.
import { followAddress, readAddress, writeAddress } from "./address.js";
import { bindShortWords } from "./search-match.js";

/** Two changes of one choice within this time are one step for Back. */
const ONE_STEP = 1000;
/** How long "loading" stands at least before the same failure is said again. */
const HEARD = 500;

const form = document.querySelector("form[data-compare]");
if (form !== null) start(form);

/** @param {HTMLFormElement} form */
function start(form) {
  const choices = [...form.querySelectorAll("select")];
  const clear = form.querySelector("button[type=reset]");
  const status = document.querySelector("[data-status]");
  const retry = document.querySelector("[data-retry]");
  const comparison = document.querySelector("[data-comparison]");
  const title = comparison.querySelector("[data-title]");
  const pairings = comparison.querySelector("[data-pairings]");
  const heads = comparison.querySelector("[data-heads]");
  const rows = [...comparison.querySelectorAll("[data-row]")];
  const noteList = comparison.querySelector("[data-notes]");
  const pairs = [...document.querySelectorAll("[data-pair]")];
  const words = comparison.dataset;
  const pageTitle = document.title;
  const joined = new Intl.ListFormat(document.documentElement.lang);
  const shortWords = form.dataset.shortWords?.split(" ") ?? [];
  // No line ends with a short word, as in the texts of the built pages.
  const list = (names) => bindShortWords([joined.format(names)], shortWords)[0];

  /** The heading says what is shown; a reader who does not see it hears it. */
  const say = (text, heard = false) => {
    status.classList.toggle("visually-hidden", heard);
    if (status.textContent !== text) status.textContent = text;
  };
  // With functions, so that "$" in a name is only a "$".
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
  const element = (name, className, ...content) => {
    const made = document.createElement(name);
    if (className !== "") made.className = className;
    made.append(...content);
    return made;
  };

  const loaded = new Map();
  /** The page of a god; after a failure the next choice tries again. */
  const load = (key) => {
    if (!loaded.has(key)) {
      const path = `${form.dataset.root}${key}/`;
      const page = fetch(path)
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.text();
        })
        .then((text) => {
          const root = new DOMParser().parseFromString(text, "text/html");
          const name = root.querySelector("h1")?.textContent.trim();
          const place = root.querySelector(".god-pantheon");
          // Something answered that is not the page: a network that asks for
          // a login first.
          if (!name || place === null)
            throw new Error(`${path} is no god page`);
          return {
            key,
            path,
            root,
            name,
            mythology: place.textContent.trim(),
            accent: root.documentElement.dataset.accent,
          };
        });
      page.catch(() => loaded.delete(key));
      loaded.set(key, page);
    }
    return loaded.get(key);
  };

  /** Copies a part of a page; its notes go to the end of the list of notes. */
  const copy = (god, part) => {
    const made = document.importNode(part, true);
    for (const link of made.querySelectorAll('a[href^="#"]')) {
      const id = link.getAttribute("href").slice(1);
      const note =
        link.closest(".note-mark") === null
          ? null
          : god.root.getElementById(id);
      if (note === null) {
        // A place on the page of the god, such as another version of a story.
        link.href = `${god.path}#${id}`;
        continue;
      }
      const number = noteList.children.length + 1;
      const own = document.importNode(note, true);
      own.id = `note_${number}`;
      const back = own.querySelector(".note-back");
      back.href = `#note_mark_${number}`;
      back.ariaLabel = `${form.dataset.back}: ${form.dataset.note} ${number}`;
      noteList.append(own);
      link.id = `note_mark_${number}`;
      link.href = `#note_${number}`;
      link.ariaLabel = `${form.dataset.note} ${number}`;
      link.textContent = String(number);
    }
    return made;
  };

  const partOf = (god, name) => god.root.querySelector(`[data-part="${name}"]`);

  const headOf = (god) => {
    // An item of a list: two gods of one name are told apart by what stands
    // in the item with the link.
    const head = element("li", "compare-head");
    head.dataset.accent = god.accent;
    const art = element("div", "god-card-art");
    const image = god.root.querySelector(".god .image img");
    if (image !== null) {
      const own = document.importNode(image, true);
      own.sizes = "(min-width: 40rem) 18rem, 45vw";
      own.removeAttribute("fetchpriority");
      art.append(own);
    }
    const link = element("a", "", god.name);
    link.href = god.path;
    const name = element("p", "compare-head-name", link);
    head.append(art, name, element("p", "muted", god.mythology));
    const made = god.root.querySelector(".god .image .ai-label");
    if (made !== null)
      head.append(element("p", "", document.importNode(made, true)));
    const original = god.root.querySelector(
      '[data-part="original"] .name-form',
    );
    if (original !== null)
      head.append(element("p", "compare-original", copy(god, original)));
    // Not known: the words of the page, with the name of the part.
    const unknown = partOf(god, "original");
    if (original === null && unknown?.querySelector(".not-known")) {
      head.append(element("div", "compare-original", copy(god, unknown)));
    }
    return head;
  };

  /** Which domains stand on more than one page, by the gods who share them. */
  const commonOf = (gods) => {
    const shared = new Map();
    for (const god of gods) {
      for (const item of god.root.querySelectorAll(
        '[data-part="domains"] [data-id]',
      )) {
        const { id } = item.dataset;
        const known = shared.get(id) ?? { label: item.dataset.label, gods: [] };
        known.gods.push(god);
        shared.set(id, known);
      }
    }
    const groups = new Map();
    for (const [id, { label, gods: owners }] of shared) {
      if (owners.length < 2) continue;
      const key = owners.map((god) => god.key).join(" ");
      const group = groups.get(key) ?? { owners, labels: [], ids: [] };
      group.labels.push(label);
      group.ids.push(id);
      groups.set(key, group);
    }
    return [...groups.values()].sort(
      (a, b) => b.owners.length - a.owners.length,
    );
  };

  const fillRow = (row, gods) => {
    const parts = gods.map((god) => partOf(god, row.dataset.row));
    row.hidden = parts.every((part) => part === null);
    row.querySelector(".compare-common")?.remove();
    const cells = row.querySelector("[data-cells]");
    cells.replaceChildren();
    if (row.hidden) return;
    const common = row.dataset.row === "domains" ? commonOf(gods) : [];
    const ids = new Set(common.flatMap((group) => group.ids));
    gods.forEach((god, index) => {
      const cell = element(
        "div",
        "compare-cell",
        element("p", "compare-name", god.label),
      );
      cell.dataset.accent = god.accent;
      const known =
        row.dataset.pairs !== undefined &&
        gods.some((other) => other !== god && pairOf(god, other));
      const part =
        parts[index] ?? (known ? null : partOf(god, row.dataset.whole));
      if (part === null) {
        cell.append(
          element(
            "p",
            "compare-none",
            known ? words.pairedByOther : words.none,
          ),
        );
      } else {
        const made = copy(god, part);
        for (const item of made.querySelectorAll("[data-id]")) {
          item.classList.toggle("compare-shared", ids.has(item.dataset.id));
        }
        cell.append(...(made.matches("p, ul") ? [made] : [...made.childNodes]));
      }
      cells.append(cell);
    });
    if (row.dataset.row !== "domains") return;
    const lines = common.map(({ owners, labels }) =>
      element(
        "p",
        "",
        fill(owners.length === gods.length ? words.common : words.commonSome, {
          names: list(owners.map((god) => god.label)),
          domains: labels.join(", "),
        }),
      ),
    );
    if (lines.length === 0) lines.push(element("p", "", words.noCommon));
    cells.before(element("div", "compare-common", ...lines));
  };

  /** The pantheon of a god, as the list of choices groups them. */
  const groupOf = ({ key }) =>
    [...choices[0].options].find(({ value }) => value === key).parentElement;
  const pairOf = (first, second) =>
    pairs.find((pair) => {
      const keys = pair.dataset.pair.split(" ");
      return keys.includes(first.key) && keys.includes(second.key);
    });

  /**
   * For each two gods of two mythologies the source that pairs them, or that
   * the pages have no such pair.
   */
  const pairingsOf = (gods) =>
    gods.flatMap((first, index) =>
      gods.slice(index + 1).flatMap((second) => {
        const names = list([first.label, second.label]);
        const found = pairOf(first, second);
        // Gods of one mythology are no counterparts: nothing to say.
        if (found === undefined && groupOf(first) === groupOf(second))
          return [];
        if (found === undefined)
          return element("li", "", fill(words.notPaired, { names }));
        const citations = found
          .querySelector("[data-citations]")
          .cloneNode(true);
        citations.className = "";
        return element(
          "li",
          "",
          `${fill(words.paired, { names })} `,
          citations,
        );
      }),
    );

  const fillIn = (pages) => {
    const gods = pages.map((page) => ({ ...page }));
    // Two gods of two mythologies can have one name.
    for (const god of gods) {
      const twice = gods.filter(({ name }) => name === god.name).length > 1;
      god.label = twice
        ? `${god.name} (${groupOf(god).dataset.inside})`
        : god.name;
    }
    comparison.dataset.count = String(gods.length);
    noteList.replaceChildren();
    title.textContent = list(gods.map((god) => god.label));
    pairings.replaceChildren(...pairingsOf(gods));
    pairings.hidden = pairings.children.length === 0;
    heads.replaceChildren(...gods.map(headOf));
    for (const row of rows) fillRow(row, gods);
    return title.textContent;
  };

  /**
   * Hides the comparison or the button. What is hidden loses the focus: true
   * when it had it, so that the reader is given another place.
   */
  const hide = (part) => {
    const held = part.contains(document.activeElement);
    part.hidden = true;
    return held;
  };

  let turn = 0;
  /** True when a link was followed: the reader goes on at the comparison. */
  let followed = false;
  const show = async () => {
    turn += 1;
    const own = turn;
    const keys = choices.map(({ value }) => value).filter(Boolean);
    clear.hidden = keys.length === 0;
    // Nobody is compared with themselves.
    for (const choice of choices) {
      for (const option of choice.options) {
        option.disabled =
          option.value !== "" &&
          !option.selected &&
          keys.includes(option.value);
      }
    }
    const goThere = followed;
    followed = false;
    if (keys.length < 2) {
      const held = [hide(retry), hide(comparison)].includes(true);
      if (held) choices[0].focus();
      document.title = pageTitle;
      say(status.dataset.choose);
      return;
    }
    // Said only when the pages do not come at once, or after a failure: words
    // that do not change are not read out again.
    const again = !retry.hidden;
    if (again) say(status.dataset.loading);
    const heard = new Promise((resolve) => {
      setTimeout(resolve, again ? HEARD : 0);
    });
    const slow = setTimeout(() => {
      if (own === turn) say(status.dataset.loading);
    }, 300);
    let pages;
    try {
      pages = await Promise.all(keys.map(load));
    } catch {
      await heard;
      if (own !== turn) return;
      const held = hide(comparison);
      document.title = pageTitle;
      say(status.dataset.failed);
      retry.hidden = false;
      if (held) retry.querySelector("button").focus();
      return;
    } finally {
      clearTimeout(slow);
    }
    // Someone else was chosen in the meantime.
    if (own !== turn) return;
    const names = fillIn(pages);
    // The button stays while the pages load, so the reader may have come to
    // it, or left it, since.
    const atRetry = hide(retry);
    comparison.hidden = false;
    document.title = `${names} – ${pageTitle}`;
    say(fill(status.dataset.shown, { names }), true);
    if (goThere || atRetry) title.focus();
  };

  const readChoices = () => {
    const taken = new Set();
    for (const choice of choices) {
      const wanted = readAddress(choice.name);
      // Someone the list does not have, or has given already, is no choice.
      const known =
        !taken.has(wanted) &&
        [...choice.options].some(({ value }) => value === wanted);
      choice.value = known ? wanted : "";
      taken.add(wanted);
    }
  };
  const write = (step) => {
    writeAddress(
      Object.fromEntries(choices.map(({ name, value }) => [name, value])),
      { step },
    );
  };

  const nothing = { choice: undefined, time: 0 };
  let last = nothing;
  form.addEventListener("change", (event) => {
    const time = Date.now();
    // The arrow keys can run through the choices of a closed list.
    const sameStep =
      event.target === last.choice && time - last.time < ONE_STEP;
    last = { choice: event.target, time };
    void show();
    write(!sameStep);
  });
  form.addEventListener("reset", (event) => {
    event.preventDefault();
    last = nothing;
    for (const choice of choices) choice.value = "";
    void show();
    write(true);
    // The button is gone now; the keyboard goes on from the first choice.
    choices[0]?.focus();
  });
  retry.querySelector("button").addEventListener("click", () => {
    // Safari gives a clicked button no focus. With it, the reader goes on at
    // the comparison, unless they have left the button before the pages come.
    retry.querySelector("button").focus();
    void show();
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  for (const pair of pairs) {
    pair.querySelector("a").addEventListener("click", (event) => {
      // These open the link somewhere else.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
        return;
      followed = true;
      // The address is this one already: nothing else would tell the page.
      if (event.currentTarget.hash === location.hash) {
        event.preventDefault();
        void show();
      }
    });
  }
  followAddress(() => {
    // After Back the next change is a step of its own.
    last = nothing;
    readChoices();
    void show();
  });
  form.hidden = false;
  for (const without of document.querySelectorAll("[data-without]")) {
    without.hidden = true;
  }
}
