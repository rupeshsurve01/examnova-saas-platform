const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");
const examRoutes = require("../routes/examRoutes");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const User = require("../models/User");
const Attempt = require("../models/Attempt");
const WorkspaceAccess = require("../models/StudentWorkspaceAccess");
const { finishExpiredAttempts, validAnswers } = require("../services/attemptAnswers");

test("drafts accept option zero and reject invalid choices and duplicate questions", () => {
  const questions = [{ id: "q1", options: ["one", "two"] }, { id: "q2", options: ["one", "two"] }];
  const answer = { questionId: "q1", selectedOption: 0 };
  assert.ok(validAnswers([answer], questions));
  for (const invalid of [null, [null], [answer, answer], [{ ...answer, questionId: "other" }],
    [{ ...answer, selectedOption: 2 }], [{ ...answer, selectedOption: -1 }], [{ ...answer, selectedOption: "0" }]]) {
    assert.equal(validAnswers(invalid, questions), false);
  }
});

// Opt in with EXAMNOVA_TEST_LOCAL_MONGO=1 and a MongoDB instance on localhost.
test("an interrupted exam is graded from acknowledged answers and appears in teacher results", {
  skip: process.env.EXAMNOVA_TEST_LOCAL_MONGO !== "1" && "requires local MongoDB",
}, async (t) => {
  const dbName = "examnova_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect("mongodb://127.0.0.1:27017", { dbName, serverSelectionTimeoutMS: 3000 });
  t.after(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });
  process.env.JWT_SECRET = randomUUID();
  const app = express();
  app.use(express.json());
  app.use("/exams", examRoutes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));

  const [student, peer, teacher] = await User.create(["student", "student", "teacher"].map((role, i) => ({
    name: role + i, email: role + i + "@example.test", role, password: "fixture",
  })));
  const exam = await Exam.create({
    title: "Practice", description: "Offline test", examCode: "TEST", totalMarks: 4,
    duration: 10, isPublished: true, createdBy: teacher._id,
  });
  const question = await Question.create({
    examId: exam._id, questionText: "Select A", options: ["A", "B"], correctAnswer: 0, marks: 4,
  });
  const attempt = await Attempt.create({ examId: exam._id, studentId: student._id });
  const base = `http://127.0.0.1:${server.address().port}/exams/${exam.id}`;
  async function request(path, method, actor, body) {
    const token = jwt.sign({ id: actor.id }, process.env.JWT_SECRET);
    const response = await fetch(base + path, {
      method, headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }

  const draft = { attemptId: attempt.id, revision: 0, answers: [{ questionId: question.id, selectedOption: 0 }] };
  const save = (actor, body) => request("/attempt/answers", "PATCH", actor, body);
  assert.equal((await save(peer, draft)).status, 404);
  assert.equal((await save(teacher, draft)).status, 403);
  const ack = await save(student, draft);
  assert.equal(ack.status, 200);
  assert.equal(ack.data.revision, 1);
  assert.ok(Date.parse(ack.data.savedAt));
  const resume = await request("/attempt", "GET", student);
  assert.equal(resume.data.answers[0].selectedOption, 0);
  assert.ok(!resume.data.submittedAt);
  const stale = { ...draft, answers: [{ questionId: question.id, selectedOption: 1 }] };
  assert.equal((await save(student, stale)).data.code, "REVISION_CHANGED");

  // No client request occurs between the deadline and teacher review.
  await Attempt.updateOne({ _id: attempt._id }, { startedAt: new Date(Date.now() - 11 * 60_000) });
  await finishExpiredAttempts();
  await finishExpiredAttempts();
  const review = await request(`/attempts/${attempt.id}/review`, "GET", teacher);
  assert.equal(review.status, 200);
  assert.ok(review.data.submittedAt);
  assert.equal(review.data.score, 4);
  assert.equal(review.data.reviewQuestions[0].selectedOption, 0);
  assert.equal((await save(student, stale)).data.code, "ATTEMPT_CLOSED");

  const retake = await Attempt.create({ examId: exam._id, studentId: student._id, attemptNumber: 2 });
  assert.equal((await request("/submit", "POST", student, stale)).data.score, 4);
  assert.deepEqual((await Attempt.findById(retake.id)).answers.toObject(), []);
  const next = { ...draft, attemptId: retake.id };
  const results = await Promise.all([save(student, next), save(student, next)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const submission = await request("/submit", "POST", student, { attemptId: retake.id, revision: 1 });
  assert.equal(submission.data.score, 4);
  assert.equal((await save(student, next)).data.code, "ATTEMPT_CLOSED");

  // A late final request can arrive before the expiry worker runs.
  await WorkspaceAccess.create({ studentId: peer._id, teacherId: teacher._id });
  const starts = await Promise.all(Array.from({ length: 6 }, () => request("/start", "POST", peer, {})));
  assert.equal(starts.filter(r => r.status === 201).length, 1);
  assert.equal(starts.filter(r => r.status === 400 && r.data.message === "Exam already started").length, 5);
  assert.equal(new Set(starts.map(r => r.data.attempt._id)).size, 1);
  assert.equal(await Attempt.countDocuments({ examId: exam._id, studentId: peer._id }), 1);
  const late = await Attempt.findById(starts[0].data.attempt._id);
  assert.equal((await save(peer, { ...draft, attemptId: late.id })).status, 200);
  await Attempt.updateOne({ _id: late._id }, { startedAt: new Date(Date.now() - 11 * 60_000) });
  const lateSubmission = await request("/submit", "POST", peer, { ...stale, attemptId: late.id, revision: 1 });
  assert.equal(lateSubmission.data.score, 4);
  assert.equal((await Attempt.findById(late.id)).answers[0].selectedOption, 0);
});
