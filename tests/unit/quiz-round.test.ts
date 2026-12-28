// How a round of a quiz is drawn and counted (public/scripts/quiz-round.js).
// The script is run as the browser gets it.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ROUND,
  byLevel,
  drawRound,
  shuffled,
} from "../../public/scripts/quiz-round.js";
import { QUIZ_LEVELS, loadContent } from "../../tools/lib/content.ts";

interface Asked {
  readonly id: string;
  readonly level: string;
}

/** Random numbers that are the same in every run of the test. */
function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const questions = (easy: number, medium: number, hard: number): Asked[] =>
  Object.entries({ hard, easy, medium }).flatMap(([level, count]) =>
    Array.from({ length: count }, (_, i) => ({ id: `${level}-${i}`, level })),
  );

const levels = (round: readonly Asked[]): string =>
  round.map(({ level }) => level[0]).join("");

test("the round knows the levels of the content, from easy to hard", () => {
  assert.deepEqual(
    ROUND.map(([level]) => level),
    [...QUIZ_LEVELS],
  );
});

test("a round has ten questions, from easy to hard, none of them twice", () => {
  const all = questions(12, 12, 12);
  for (let seed = 1; seed <= 200; seed += 1) {
    const round = drawRound(all, new Map(), dice(seed));
    assert.equal(levels(round), "eeeemmmhhh");
    assert.equal(new Set(round).size, 10);
  }
});

test("the questions of a round and their order are random", () => {
  const all = questions(12, 12, 12);
  const first = new Set<string>();
  const seen = new Set<string>();
  for (let seed = 1; seed <= 200; seed += 1) {
    const round = drawRound(all, new Map(), dice(seed));
    first.add(round[0]?.id ?? "");
    for (const { id } of round) seen.add(id);
  }
  assert.equal(first.size, 12, "every easy question can be the first");
  assert.equal(seen.size, 36, "every question is asked in some round");
});

test("a new round takes the questions that were not asked yet", () => {
  const all = questions(12, 12, 12);
  for (let seed = 1; seed <= 50; seed += 1) {
    const asked = new Map<Asked, number>();
    const random = dice(seed);
    const rounds = [1, 2, 3].map(() => drawRound(all, asked, random));
    assert.equal(new Set(rounds.flat()).size, 30);
    // After that come those that were asked least often.
    for (let i = 0; i < 9; i += 1) drawRound(all, asked, random);
    const counts = (level: string) =>
      all
        .filter((question) => question.level === level)
        .map((question) => asked.get(question) ?? 0);
    for (const { level } of all) {
      const own = counts(level);
      assert.ok(Math.max(...own) - Math.min(...own) <= 1, level);
    }
  }
});

test("a quiz with fewer questions than two rounds repeats only what it must", () => {
  const all = questions(6, 6, 6);
  for (let seed = 1; seed <= 50; seed += 1) {
    const asked = new Map<Asked, number>();
    const random = dice(seed);
    const first = drawRound(all, asked, random);
    const second = drawRound(all, asked, random);
    assert.equal(levels(second), "eeeemmmhhh");
    // Two easy ones were left, and three of each other level.
    assert.equal(second.filter((item) => first.includes(item)).length, 2);
  }
});

test("a level with too few questions is made up for by the others", () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const round = drawRound(questions(12, 12, 1), new Map(), dice(seed));
    assert.equal(round.length, 10);
    assert.match(levels(round), /^e{4,6}m{3,5}h$/);
  }
});

test("a quiz of three questions has a round of three, again and again", () => {
  const all = questions(1, 1, 1);
  const asked = new Map<Asked, number>();
  for (let i = 0; i < 3; i += 1) {
    assert.equal(levels(drawRound(all, asked, dice(i + 1))), "emh");
  }
  assert.deepEqual(drawRound([], new Map(), dice(1)), []);
});

test("a shuffled list has the same items, each in any place, and leaves the first alone", () => {
  const items = ["a", "b", "c", "d"];
  const places = new Set<string>();
  const random = dice(7);
  for (let i = 0; i < 400; i += 1) {
    const mixed = shuffled(items, random);
    assert.deepEqual([...mixed].sort(), items);
    places.add(mixed.join(""));
  }
  assert.equal(places.size, 24);
  assert.deepEqual(items, ["a", "b", "c", "d"]);
});

test("the result is counted level by level, without the levels that were not asked", () => {
  assert.deepEqual(
    byLevel([
      { level: "easy", right: true },
      { level: "easy", right: false },
      { level: "hard", right: true },
    ]),
    [
      { level: "easy", right: 1, total: 2 },
      { level: "hard", right: 1, total: 1 },
    ],
  );
  assert.deepEqual(byLevel([]), []);
});

test("every quiz of the site gives a full round, from easy to hard", () => {
  const { quizzes } = loadContent(process.cwd());
  assert.ok(quizzes.size > 0);
  for (const quiz of quizzes.values()) {
    const round = drawRound(quiz.questions, new Map(), dice(3));
    assert.equal(levels(round), "eeeemmmhhh", quiz.key);
  }
});
