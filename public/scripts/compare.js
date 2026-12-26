// Compare: two or three gods side by side. The facts are those of the pages
// of the gods: the script loads these pages, copies the parts it compares and
// numbers their source notes anew. It knows no mythology and no relation: the
// page carries the choices, the rows and all the words.
//
//   form[data-compare]     hidden until this script runs
//     data-root            the address before the value of every choice
//     data-note, data-back the words of the links to and from a note
//     select[name]         one choice; its value is the path of a god page
//     button[type=reset]   clears them
//   [data-status]          says what goes on: choose, loading, failed, shown
//   [data-comparison]      the comparison, with its words in `data-`
//     [data-title]         the names
//     [data-pairings]      which sources pair these gods, or that none does
//     [data-heads]         the gods: picture, name, mythology
//     [data-row=<part>]    a row; [data-cells] in it takes a cell for each god
//     [data-notes]         the source notes
//   [data-pair]            a pairing that a source makes: "<value> <value>"
//     [data-citations]     its sources
//   [data-without]         words for a page whose script does not run
//
// What it reads on a page of a god (src/components/pages/GodPage.astro):
// `h1`, `[data-part]` and in it `[data-id]`, `.note-mark a`, the notes.
import { followAddress, readAddress, writeAddress } from "./address.js";

/** Two changes of one choice within this time are one step for Back. */
const ONE_STEP = 1000;

const form = document.querySelector("form[data-compare]");
if (form !== null) start(form);

/** @param {HTMLFormElement} form */
function start(form) {
  const choices = [...form.querySelectorAll("select")];
  const clear = form.querySelector("button[type=reset]");
  const status = document.querySelector("[data-status]");
  const comparison = document.querySelector("[data-comparison]");
  const title = comparison.querySelector("[data-title]");
  const pairings = comparison.querySelector("[data-pairings]");
  const heads = comparison.querySelector("[data-heads]");
  const rows = [...comparison.querySelectorAll("[data-row]")];
  const noteList = comparison.querySelector("[data-notes]");
  const pairs = [...document.querySelectorAll("[data-pair]")];
  const words = comparison.dataset;
  const pageTitle = document.title;
  const list = new Intl.ListFormat(document.documentElement.lang);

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
        .then((text) => ({
          key,
          path,
          root: new DOMParser().parseFromString(text, "text/html"),
        }));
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

  const headOf = (god) => {
    const head = element("div", "compare-head");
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
    const parts = gods.map((god) =>
      god.root.querySelector(`[data-part="${row.dataset.row}"]`),
    );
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
      if (parts[index] === null) {
        cell.append(element("p", "compare-none", words.none));
      } else {
        const made = copy(god, parts[index]);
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
          names: list.format(owners.map((god) => god.label)),
          domains: labels.join(", "),
        }),
      ),
    );
    if (lines.length === 0) lines.push(element("p", "", words.noCommon));
    cells.before(element("div", "compare-common", ...lines));
  };

  /** For each two of the gods the source that pairs them, or that none does. */
  const pairingsOf = (gods) =>
    gods.flatMap((first, index) =>
      gods.slice(index + 1).map((second) => {
        const names = list.format([first.label, second.label]);
        const found = pairs.find((pair) => {
          const keys = pair.dataset.pair.split(" ");
          return keys.includes(first.key) && keys.includes(second.key);
        });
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
    const gods = pages.map((page) => {
      const place = page.root.querySelector(".god-pantheon");
      return {
        ...page,
        accent: page.root.documentElement.dataset.accent,
        name: page.root.querySelector("h1").textContent.trim(),
        mythology: place.textContent.trim(),
      };
    });
    // Two gods of two mythologies can have one name.
    for (const god of gods) {
      const twice = gods.filter(({ name }) => name === god.name).length > 1;
      god.label = twice ? `${god.name} (${god.mythology})` : god.name;
    }
    comparison.dataset.count = String(gods.length);
    noteList.replaceChildren();
    title.textContent = list.format(gods.map((god) => god.label));
    pairings.replaceChildren(...pairingsOf(gods));
    heads.replaceChildren(...gods.map(headOf));
    for (const row of rows) fillRow(row, gods);
    return title.textContent;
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
      comparison.hidden = true;
      document.title = pageTitle;
      say(status.dataset.choose);
      return;
    }
    // Said only when the pages do not come at once.
    const slow = setTimeout(() => {
      if (own === turn) say(status.dataset.loading);
    }, 300);
    let pages;
    try {
      pages = await Promise.all(keys.map(load));
    } catch {
      if (own !== turn) return;
      comparison.hidden = true;
      document.title = pageTitle;
      say(status.dataset.failed);
      return;
    } finally {
      clearTimeout(slow);
    }
    // Someone else was chosen in the meantime.
    if (own !== turn) return;
    const names = fillIn(pages);
    comparison.hidden = false;
    document.title = `${names} – ${pageTitle}`;
    say(fill(status.dataset.shown, { names }), true);
    if (goThere) title.focus();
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
  form.addEventListener("submit", (event) => event.preventDefault());
  for (const pair of pairs) {
    pair.querySelector("a").addEventListener("click", (event) => {
      followed = true;
      // The address is this one already: nothing would tell the page.
      if (event.currentTarget.hash === location.hash) {
        followed = false;
        event.preventDefault();
        title.focus();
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
