const assert = require("node:assert/strict");
const { test } = require("node:test");
const { Types: { ObjectId } } = require("mongoose");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const Attempt = require("../models/Attempt");
const {
  getExamById, updateExam, publishExam, updateExamRetakeSettings,
  archiveExam, restoreExam, deleteExam,
} = require("../controllers/examController");
const {
  getExamQuestions, addQuestions, updateQuestion, deleteQuestion,
} = require("../controllers/questionController");

const examEdit = {
  title: "Revised exam", description: "Final assessment", duration: 45,
  totalMarks: 10, examCode: "FINAL", allowRetakes: true, maxAttempts: 2,
  isPublished: true,
};
const questionEdit = {
  questionText: "Revised question", options: ["A", "B"], correctAnswer: 0, marks: 1,
};

function setup(t) {
  const exam = new Exam({ title: "Original", organizationId: new ObjectId(), createdBy: new ObjectId() });
  const question = new Question({ examId: exam._id, questionText: "Original question" });
  const admin = { _id: new ObjectId(), role: "org_admin", organizationId: new ObjectId() };
  const params = { examId: exam.id, questionId: question.id };
  t.mock.method(Exam, "findById", (id) => exam._id.equals(id) ? exam : null);
  t.mock.method(Question, "findById", (id) => question._id.equals(id) ? question : null);
  t.mock.method(Exam, "findOne", () => null);
  t.mock.method(exam, "save", async () => exam);
  t.mock.method(question, "save", async () => question);
  t.mock.method(question, "deleteOne", async () => {});
  t.mock.method(Question, "create", async (fields) => new Question(fields));
  return { exam, question, admin, params };
}

async function invoke(handler, user, params, body = {}) {
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
  await handler({ user, params, body }, res);
  return res;
}

test("a college admin can edit another author's exam and questions in the same college", async (t) => {
  const { exam, question, admin, params } = setup(t);
  admin.organizationId = new ObjectId(exam.organizationId.toString());

  assert.equal((await invoke(updateExam, admin, params, examEdit)).statusCode, 200);
  assert.equal(exam.title, examEdit.title);
  assert.equal(exam.save.mock.callCount(), 1);
  assert.equal((await invoke(addQuestions, admin, params, questionEdit)).statusCode, 201);
  assert.equal(Question.create.mock.calls[0].arguments[0].examId, exam.id);
  assert.equal((await invoke(updateQuestion, admin, params, questionEdit)).statusCode, 200);
  assert.equal(question.questionText, questionEdit.questionText);
  assert.equal(question.save.mock.callCount(), 1);
  assert.equal((await invoke(deleteQuestion, admin, params)).statusCode, 200);
  assert.equal(question.deleteOne.mock.callCount(), 1);
});

test("a different college is forbidden across exam and question management", async (t) => {
  const { exam, question, admin, params } = setup(t);
  t.mock.method(Attempt, "countDocuments", () => 0);
  t.mock.method(Attempt, "find", () => ({ select: () => [] }));
  t.mock.method(Question, "find", () => [question]);
  t.mock.method(Question, "deleteMany", async () => {});
  t.mock.method(Exam, "findByIdAndDelete", async () => {});

  for (const handler of [
    getExamById, updateExam, publishExam, updateExamRetakeSettings, archiveExam,
    restoreExam, deleteExam, getExamQuestions, addQuestions, updateQuestion, deleteQuestion,
  ]) {
    const res = await invoke(handler, admin, params, { ...examEdit, ...questionEdit });
    assert.equal(res.statusCode, 403, handler.name);
  }
  for (const write of [
    exam.save, question.save, question.deleteOne, Question.create,
    Question.deleteMany, Exam.findByIdAndDelete,
  ]) {
    assert.equal(write.mock.callCount(), 0);
  }
});

test("admin ownership cannot override a college mismatch or missing college", async (t) => {
  const { exam, admin, params } = setup(t);
  exam.createdBy = admin._id;
  const collegeId = exam.organizationId;
  for (const [examCollege, adminCollege] of [
    [collegeId, admin.organizationId], [collegeId, null], [null, collegeId], [null, null],
  ]) {
    exam.organizationId = examCollege;
    admin.organizationId = adminCollege;
    assert.equal((await invoke(updateExam, admin, params, examEdit)).statusCode, 403);
  }
  assert.equal(exam.save.mock.callCount(), 0);
});

test("teacher editing remains limited to their own exams, including unassigned exams", async (t) => {
  const { exam, params } = setup(t);
  const teacher = { role: "teacher", _id: new ObjectId(), organizationId: exam.organizationId };
  assert.equal((await invoke(updateExam, teacher, params, examEdit)).statusCode, 403);
  assert.equal((await invoke(addQuestions, teacher, params, questionEdit)).statusCode, 403);
  exam.organizationId = undefined;
  teacher._id = exam.createdBy;
  assert.equal((await invoke(updateExam, teacher, params, examEdit)).statusCode, 200);
  assert.equal((await invoke(addQuestions, teacher, params, questionEdit)).statusCode, 201);
});

test("adding a question to a missing exam returns 404 before creation", async (t) => {
  const { admin } = setup(t);
  const res = await invoke(addQuestions, admin, { examId: new ObjectId().toString() }, questionEdit);
  assert.equal(res.statusCode, 404);
  assert.equal(Question.create.mock.callCount(), 0);
});
