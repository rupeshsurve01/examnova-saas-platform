const test = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
const { importQuestions } = require("../controllers/questionController");
const Exam = require("../models/Exam");
const Attempt = require("../models/Attempt");
const Question = require("../models/Question");

const exam = { _id: new Types.ObjectId(), createdBy: new Types.ObjectId(), organizationId: new Types.ObjectId() };
const teacher = { _id: exam.createdBy, role: "teacher" };
const question = { questionText: "2 + 3", options: ["4", "5", "6", "7"], correctAnswer: 1, marks: 2 };

function setup(t, settings = {}) {
  t.mock.method(Exam, "findById", async () => ({ ...exam, ...settings.exam }));
  t.mock.method(Attempt, "exists", async () => settings.started || null);
  t.mock.method(Question, "find", query => {
    assert.equal(query.examId, String(exam._id));
    return { select: () => ({ lean: async () => settings.existing || [] }) };
  });
  const insert = t.mock.method(Question, "insertMany", async rows => rows);
  async function run(questions, user = teacher) {
    const req = { params: { examId: String(exam._id) }, user, body: { questions } };
    return importQuestions(req, {
      status(code) { this.code = code; return this; },
      json(data) { return { code: this.code, ...data }; },
    });
  }
  return { insert, run };
}

test("a teacher can import a draft in a single write, ignoring client ownership fields", async t => {
  const { insert, run } = setup(t);
  const result = await run([{ ...question, examId: "other", _id: "forged" }, { ...question, questionText: "3 + 2" }]);
  assert.equal(result.code, 201);
  assert.equal(insert.mock.callCount(), 1);
  assert.deepEqual(result.questions[0], { ...question, examId: String(exam._id) });
  assert.equal(result.questions.length, 2);
});

test("unauthorized teachers, students and administrators outside the organization cannot import", async t => {
  const { run, insert } = setup(t);
  for (const role of ["student", "teacher", "org_admin"]) {
    const other = { role, _id: new Types.ObjectId(), organizationId: new Types.ObjectId() };
    assert.equal((await run([question], other)).code, 403);
  }
  assert.equal(insert.mock.callCount(), 0);
  assert.equal((await run([question], { role: "org_admin", organizationId: exam.organizationId })).code, 201);
});

test("invalid batches are rejected before writing any questions", async t => {
  const { run, insert } = setup(t);
  for (const invalid of [null, [], Array(101).fill(question), [question, question],
    [question, { ...question, marks: -2 }], [{ ...question, options: ["A", "A", "B", "C"] }],
    [{ ...question, correctAnswer: 4 }], [{ ...question, questionText: " " }]]) {
    assert.equal((await run(invalid)).code, 400);
  }
  assert.equal(insert.mock.callCount(), 0);
});

for (const [reason, settings] of Object.entries({
  published: { exam: { isPublished: true } },
  archived: { exam: { isArchived: true } },
  started: { started: true },
  duplicate: { existing: [question] },
})) {
  test("reject import without writing when " + reason, async t => {
    const { run, insert } = setup(t, settings);
    assert.equal((await run([question])).code, 409);
    assert.equal(insert.mock.callCount(), 0);
  });
}
