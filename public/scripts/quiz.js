// A quiz: rounds of ten questions, one at a time, each with its answer
// straight away. The page holds every question with its answer and can be
// read without this script; the script copies its parts and puts the round in
// their place. It knows no mythology and no language: the page carries all the
// words. Nothing is stored and nothing is sent: a round ends with the page.
//
//   [data-quiz]            what the round takes the place of, with its words
//                          in `data-`: place, frame, right, wrong, …
//     [data-question]      a question, with its level in `data-level`
//       [data-level-name]  the word for that level
//       h2                 the question itself
//       [data-option]      an option; `data-solution` on the right one
//       [data-answer]      the explanation, the source and the links
//         [data-read]      the links to the pages it is about
//       [data-art]         the picture of a page it is about, with `data-path`,
//                          the address of that page, and its [data-name]
//     [data-other]         the link to the other quizzes
import { byLevel, drawRound, shuffled } from "./quiz-round.js";

const PLACE_ID = "quiz_place";
const LETTERS = "ABCD";
/** Within this time after a change a tap was meant for what stood there before. */
const UNSEEN = 500;

const root = document.querySelector("[data-quiz]");
if (root !== null) start(root);

/** With a function, so that "$" in a value is only a "$". */
function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (whole, name) =>
    String(values[name] ?? whole),
  );
}

function element(name, className, ...content) {
  const made = document.createElement(name);
  if (className !== "") made.className = className;
  made.append(...content);
  return made;
}

function button(text, action, className = "quiz-button") {
  const made = element("button", className, ...text);
  made.type = "button";
  made.addEventListener("click", action);
  return made;
}

/** Words with a mark before them that the styles draw: a tick or a cross. */
const marked = (right, text) =>
  element("span", `quiz-mark ${right ? "quiz-right" : "quiz-wrong"}`, text);

/** @param {HTMLElement} root */
function start(root) {
  const words = root.dataset;
  const questions = [...root.querySelectorAll("[data-question]")].map(
    (element) => ({ element, level: element.dataset.level }),
  );
  const other = root.querySelector("[data-other]");
  /** How often each question was asked since the page was opened. */
  const asked = new Map();

  const partOf = (question, selector) =>
    question.element.querySelector(selector)?.cloneNode(true) ?? null;
  const solutionOf = (question) =>
    question.element.querySelector("[data-solution]").textContent.trim();
  const levelName = (question) =>
    question.element.querySelector("[data-level-name]").textContent.trim();

  /**
   * When what stands under the pointer was last changed, all of it: on the
   * clock of the events, so a tap made while a slow device was drawing is
   * older.
   */
  let changed = 0;

  /** Shows a part of the round in the place of the one before. */
  const show = (section, heading, moves) => {
    root.replaceChildren(section);
    root.dataset.ready = "";
    if (moves) {
      heading.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
      // Large text and a small window: the header would fill it.
      if (heading.getBoundingClientRect().bottom > window.innerHeight) {
        section.scrollIntoView();
      }
    }
    changed = performance.now();
  };

  /** One mark for each question; the words are in the verdict and the result. */
  const progress = (round, answers, now) =>
    element(
      "div",
      "quiz-progress",
      ...round.map((_question, index) => {
        const mark = element("span", "");
        const answer = answers[index];
        mark.dataset.state =
          answer !== undefined
            ? answer.right
              ? "right"
              : "wrong"
            : index === now
              ? "now"
              : "open";
        return mark;
      }),
    );

  const play = (moves) => {
    ask(drawRound(questions, asked), [], moves);
  };

  /** The next question of a round: the first that has no answer yet. */
  const ask = (round, answers, moves) => {
    const index = answers.length;
    const question = round[index];
    const last = index === round.length - 1;

    const place = element(
      "p",
      "quiz-level",
      fill(words.place, { number: index + 1, total: round.length }),
      " · ",
      levelName(question),
    );
    place.id = PLACE_ID;
    const heading = partOf(question, "h2");
    heading.tabIndex = -1;
    heading.setAttribute("aria-describedby", PLACE_ID);
    const bar = progress(round, answers, index);
    const art = partOf(question, "[data-art]");
    const frame = element("div", "quiz-frame", element("p", "", words.frame));
    // One picture is fetched ahead, so that it is there with the answer.
    if (art !== null) art.querySelector("img").loading = "eager";

    const options = shuffled([
      ...question.element.querySelectorAll("[data-option]"),
    ]).map((option, position) => {
      const right = option.dataset.solution !== undefined;
      const text = option.textContent.trim();
      const made = button(
        [
          element("span", "quiz-letter", LETTERS[position] ?? ""),
          " ",
          element("span", "", text),
        ],
        () => choose(made),
        "quiz-option",
      );
      return { button: made, right, text };
    });
    const group = element(
      "div",
      "quiz-options",
      ...options.map((option) => option.button),
    );
    group.setAttribute("role", "group");
    group.setAttribute("aria-labelledby", heading.id);
    const section = element(
      "section",
      "quiz-question",
      place,
      bar,
      heading,
      group,
      ...(art === null ? [] : [frame]),
    );

    const choose = (chosen) => {
      if (section.dataset.answered !== undefined) return;
      section.dataset.answered = "";
      const own = options.find((option) => option.button === chosen);
      const given = [
        ...answers,
        { level: question.level, right: own.right, text: own.text },
      ];
      for (const option of options) {
        option.button.setAttribute("aria-disabled", "true");
        const wrong = option === own && !option.right;
        option.button.dataset.state = option.right
          ? "right"
          : wrong
            ? "wrong"
            : "rest";
        if (option.right) {
          option.button.append(" ", marked(true, words.rightAnswer));
        } else if (wrong) {
          option.button.append(" ", marked(false, words.yourAnswer));
        }
      }
      bar.replaceWith(progress(round, given, index));

      // The heading takes the focus, so it says all that is new.
      const verdict = element(
        "h3",
        "quiz-verdict",
        own.right ? words.right : words.wrong,
      );
      if (!own.right) {
        verdict.append(
          element(
            "span",
            "visually-hidden",
            `. ${words.rightAnswer}: ${solutionOf(question)}`,
          ),
        );
      }
      verdict.tabIndex = -1;
      const answer = partOf(question, "[data-answer]");
      answer.prepend(verdict);
      answer.append(
        element(
          "p",
          "quiz-next",
          button([last ? words.finish : words.next], () =>
            last ? finish(round, given) : ask(round, given, true),
          ),
        ),
      );
      group.after(answer);
      if (art !== null) {
        frame.replaceChildren(art);
        frame.dataset.hung = "";
      }
      verdict.focus({ preventScroll: true });
      // As much of the answer as fits, but never past its beginning.
      const box = answer.getBoundingClientRect();
      const below = box.bottom + 16 - window.innerHeight;
      if (below > 0) window.scrollBy({ top: Math.min(below, box.top - 16) });
      changed = performance.now();
    };

    show(section, heading, moves);
  };

  const finish = (round, answers) => {
    const right = answers.filter((answer) => answer.right).length;
    const heading = element(
      "h2",
      "quiz-score",
      element("span", "", fill(words.score, { right, total: round.length })),
      " ",
      element("small", "", words.scoreText),
    );
    heading.tabIndex = -1;

    const levels = element("dl", "quiz-levels");
    for (const { level, ...counts } of byLevel(answers)) {
      const name = levelName(round.find((item) => item.level === level));
      levels.append(
        element(
          "div",
          "",
          element("dt", "", name),
          element("dd", "", fill(words.score, counts)),
        ),
      );
    }

    const next = element(
      "p",
      "quiz-next",
      button([words.again], () => play(true)),
    );
    if (other !== null) {
      other.className = "quiz-button quiz-second";
      next.append(other);
    }

    const missed = element("ul", "quiz-missed");
    const hall = element("ul", "quiz-hall");
    round.forEach((question, index) => {
      const answer = answers[index];
      if (!answer.right) {
        const links = partOf(question, "[data-read]");
        missed.append(
          element(
            "li",
            "",
            element(
              "h4",
              "quiz-missed-question",
              ...partOf(question, "h2").childNodes,
            ),
            element(
              "p",
              "",
              marked(false, `${words.yourAnswer}: ${answer.text}`),
            ),
            element(
              "p",
              "",
              marked(true, `${words.rightAnswer}: ${solutionOf(question)}`),
            ),
            ...(links === null ? [] : [links]),
          ),
        );
      }
      const art = partOf(question, "[data-art]");
      if (art === null) return;
      const link = element(
        "a",
        "",
        art.querySelector("[data-name]").textContent,
      );
      link.href = art.dataset.path;
      const label = art.querySelector(".ai-label");
      hall.append(
        element(
          "li",
          "",
          element("div", "quiz-hall-art", art.querySelector("img")),
          element("p", "quiz-hall-name", link),
          element(
            "p",
            "",
            marked(answer.right, answer.right ? words.right : words.wrong),
          ),
          ...(label === null ? [] : [label]),
        ),
      );
    });

    const section = element(
      "section",
      "quiz-result",
      heading,
      progress(round, answers, -1),
      element("h3", "visually-hidden", words.byLevel),
      levels,
      next,
    );
    if (missed.childElementCount > 0) {
      section.append(element("h3", "", words.missed), missed);
    }
    if (hall.childElementCount > 0) {
      section.append(element("h3", "", words.round), hall);
    }
    show(section, heading, true);
  };

  // The script came late, and the reader is at the list already.
  if (
    root.querySelector("details[open]") !== null ||
    root.contains(document.activeElement)
  ) {
    return;
  }
  // Every click changes what is under the pointer, so the second click of a
  // double click would hit something the reader has not seen. A browser counts
  // the clicks of a mouse; Safari on a phone may give two single taps, so taps
  // are kept apart by time.
  let tapped = false;
  root.addEventListener(
    "pointerdown",
    (event) => {
      tapped = event.pointerType !== "mouse";
    },
    { capture: true },
  );
  root.addEventListener(
    "click",
    (event) => {
      const unseen =
        tapped && event.detail > 0 && event.timeStamp - changed < UNSEEN;
      if (event.detail < 2 && !unseen) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  play(false);
}
