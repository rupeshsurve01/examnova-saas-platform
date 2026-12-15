import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { createAnswerDraft } from "../src/services/answerDraft.js";

function setup(overrides = {}) {
  const cache = new Map();
  const views = [];
  const options = {
    attempt: { _id: "first", attemptNumber: 1, answers: [] },
    questions: [{ _id: "q", options: ["A", "B"] }], legacyKey: "exam-student",
    storage: {
      getItem: key => cache.get(key), setItem: (key, value) => cache.set(key, value),
      removeItem: key => cache.delete(key),
    },
    onChange: view => views.push(view), onFinished() {}, ...overrides,
  };
  return { draft: createAnswerDraft(options), cache, views, options };
}

test("rapid edits stay pending until the matching answer is acknowledged", async () => {
  const requests = [];
  const { draft, views, cache } = setup({
    save: body => new Promise(resolve => requests.push({ body, resolve })),
  });
  draft.choose("q", 0);
  draft.choose("q", 1);
  assert.equal(requests.length, 1);
  assert.ok(!views.at(-1).savedAt);
  requests[0].resolve({ answers: requests[0].body.answers, revision: 1, savedAt: "first receipt" });
  await tick();
  assert.equal(requests[1].body.answers[0].selectedOption, 1);
  assert.equal(requests[1].body.revision, 1);
  assert.match(views.at(-1).status, /Sending/);
  requests[1].resolve({ answers: requests[1].body.answers, revision: 2, savedAt: "second receipt" });
  await tick();
  assert.equal(views.at(-1).savedAt, "second receipt");
  assert.match(views.at(-1).status, /received by ExamNova/);
  assert.equal(cache.size, 0);
});

test("offline changes survive reload and retry without leaking into a retake", async () => {
  const { draft, views, options } = setup({ save: async () => { throw Error("offline"); } });
  draft.choose("q", 0);
  await tick();
  assert.match(views.at(-1).status, /awaiting confirmation/);
  draft.dispose();
  const retake = createAnswerDraft({ ...options, attempt: { _id: "second", attemptNumber: 2 } });
  assert.deepEqual(views.at(-1).answers, {});
  retake.dispose();
  const resumed = createAnswerDraft({
    ...options, save: async body => ({ answers: body.answers, revision: 1, savedAt: "received" }),
  });
  assert.deepEqual(views.at(-1).answers, { q: 0 });
  await resumed.retry();
  assert.match(views.at(-1).status, /received by ExamNova/);
});

test("timeout locks offline edits and retries finalization using the saved attempt", async () => {
  let connected = false;
  let result;
  const { draft, views } = setup({
    save: async () => { throw Error("offline"); },
    submit: async body => {
      assert.deepEqual(body, { attemptId: "first", revision: 0, answers: [{ questionId: "q", selectedOption: 1 }] });
      if (!connected) throw Error("offline");
    },
    onFinished: id => { result = id; },
  });
  draft.choose("q", 1);
  await draft.complete(true);
  assert.equal(views.at(-1).locked, true);
  draft.choose("q", 0);
  assert.deepEqual(views.at(-1).answers, { q: 1 });
  connected = true;
  await draft.retry();
  assert.equal(result, "first");
});

test("a lost receipt is reconciled without overwriting other acknowledged answers", async () => {
  const requests = [];
  const { draft, views } = setup({
    save: async body => {
      requests.push(body);
      if (requests.length === 1) {
        throw { response: { data: {
          code: "REVISION_CHANGED", revision: 1, savedAt: "previous",
          answers: [{ questionId: "other", selectedOption: 0 }],
        } } };
      }
      return { answers: body.answers, revision: 2, savedAt: "latest" };
    },
  });
  draft.choose("q", 1);
  await tick();
  assert.equal(requests[1].revision, 1);
  assert.deepEqual(views.at(-1).answers, { other: 0, q: 1 });
  assert.equal(views.at(-1).savedAt, "latest");
});
