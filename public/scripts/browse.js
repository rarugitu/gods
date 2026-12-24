// The filters of the list of all gods. The page holds the whole list and
// works without this script; the script shows the controls and hides what
// does not fit them. It knows no mythology and no domain: the controls and
// the items carry them.
//
//   form[data-filters]     hidden until this script runs
//     select[name]         one filter; its name is its name in the address
//     button[type=reset]   clears them
//     [data-count]         says how many are shown: "Shown: {shown} of {total}"
//   [data-item]            an item, with `data-<filter>`: its values, spaced
//   [data-group]           a part of the list, hidden when nothing in it fits
//   [data-none]            what to say when nothing fits
//   [data-without]         words for a page whose script does not run
import { followAddress, readAddress, writeAddress } from "./address.js";

/** Two changes of one filter within this time are one step for Back. */
const ONE_STEP = 1000;

const form = document.querySelector("form[data-filters]");
if (form !== null) start(form);

/** @param {HTMLFormElement} form */
function start(form) {
  const filters = [...form.querySelectorAll("select")];
  const clear = form.querySelector("button[type=reset]");
  const count = form.querySelector("[data-count]");
  const none = document.querySelector("[data-none]");
  const groups = [...document.querySelectorAll("[data-group]")];
  const items = [...document.querySelectorAll("[data-item]")].map(
    (element) => ({
      element,
      values: new Map(
        filters.map(({ name }) => [
          name,
          (element.getAttribute(`data-${name}`) ?? "").split(" "),
        ]),
      ),
    }),
  );

  /** Whether an item fits every filter but one, or every filter. */
  const fits = (item, except) =>
    filters.every(
      (filter) =>
        filter === except ||
        filter.value === "" ||
        item.values.get(filter.name).includes(filter.value),
    );

  const show = () => {
    let shown = 0;
    for (const item of items) {
      const visible = fits(item);
      item.element.hidden = !visible;
      if (visible) shown += 1;
    }
    for (const group of groups) {
      group.hidden = group.querySelector("[data-item]:not([hidden])") === null;
    }
    // Each choice says how many it would show beside the other filters.
    for (const filter of filters) {
      const possible = items.filter((item) => fits(item, filter));
      for (const option of filter.options) {
        if (option.value === "") continue;
        const number = possible.filter((item) =>
          item.values.get(filter.name).includes(option.value),
        ).length;
        option.dataset.label ??= option.text;
        option.text = `${option.dataset.label} (${number})`;
        option.disabled = number === 0 && !option.selected;
      }
    }
    const filtered = filters.some((filter) => filter.value !== "");
    clear.hidden = !filtered;
    none.hidden = shown > 0;
    const words = count.dataset.count
      .replace("{shown}", String(shown))
      .replace("{total}", String(items.length));
    if (count.textContent !== words) count.textContent = words;
  };

  const readFilters = () => {
    for (const filter of filters) {
      const wanted = readAddress(filter.name);
      // A value the list does not have is no filter.
      filter.value = [...filter.options].some(({ value }) => value === wanted)
        ? wanted
        : "";
    }
  };

  const nothing = { filter: undefined, time: 0 };
  let last = nothing;
  form.addEventListener("change", (event) => {
    const time = Date.now();
    // The arrow keys can run through the choices of a closed list.
    const sameStep =
      event.target === last.filter && time - last.time < ONE_STEP;
    last = { filter: event.target, time };
    show();
    writeAddress(
      Object.fromEntries(filters.map(({ name, value }) => [name, value])),
      { step: !sameStep },
    );
  });
  form.addEventListener("reset", (event) => {
    event.preventDefault();
    last = nothing;
    for (const filter of filters) filter.value = "";
    show();
    writeAddress(Object.fromEntries(filters.map(({ name }) => [name, ""])), {
      step: true,
    });
    // The button is gone now; the keyboard goes on from the first filter.
    filters[0]?.focus();
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  followAddress(() => {
    // After Back the next change is a step of its own.
    last = nothing;
    readFilters();
    show();
  });
  form.hidden = false;
  for (const element of document.querySelectorAll("[data-without]")) {
    element.hidden = true;
  }
}
