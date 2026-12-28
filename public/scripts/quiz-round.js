// How a round of a quiz is put together and counted. It touches no page, so
// that it can be tested on its own (tests/unit/quiz-round.test.ts). What was
// asked is remembered by the caller, for as long as the page is open.

/** How many questions of each level a round has, from easy to hard. */
export const ROUND = [
  ["easy", 4],
  ["medium", 3],
  ["hard", 3],
];

const LEVELS = ROUND.map(([level]) => level);
const LENGTH = ROUND.reduce((total, [, count]) => total + count, 0);

/**
 * The items in a random order.
 *
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} random
 * @returns {T[]}
 */
export function shuffled(items, random = Math.random) {
  const left = [...items];
  for (let i = left.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [left[i], left[j]] = [left[j], left[i]];
  }
  return left;
}

/**
 * The questions of the next round, from easy to hard: at random, but first
 * those that were asked least often. A level with too few questions is made up
 * for by the others, so a round is shorter only when the whole quiz is.
 *
 * @template {{ level: string }} T
 * @param {readonly T[]} questions
 * @param {Map<T, number>} asked how often each was asked; this round is added
 * @param {() => number} random
 * @returns {T[]}
 */
export function drawRound(questions, asked, random = Math.random) {
  const times = (question) => asked.get(question) ?? 0;
  const waiting = shuffled(questions, random).sort(
    (a, b) => times(a) - times(b),
  );
  const drawn = new Set(
    ROUND.flatMap(([level, count]) =>
      waiting.filter((question) => question.level === level).slice(0, count),
    ),
  );
  for (const question of waiting) {
    if (drawn.size >= LENGTH) break;
    drawn.add(question);
  }
  for (const question of drawn) asked.set(question, times(question) + 1);
  return LEVELS.flatMap((level) =>
    [...drawn].filter((question) => question.level === level),
  );
}

/**
 * The result of a round, level by level; a level that was not asked is left
 * out.
 *
 * @param {readonly { level: string, right: boolean }[]} answers
 * @returns {{ level: string, right: number, total: number }[]}
 */
export function byLevel(answers) {
  return LEVELS.map((level) => {
    const own = answers.filter((answer) => answer.level === level);
    return {
      level,
      right: own.filter((answer) => answer.right).length,
      total: own.length,
    };
  }).filter(({ total }) => total > 0);
}
