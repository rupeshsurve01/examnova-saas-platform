const Attempt = require("../models/Attempt");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const { getIo } = require("../socket");

function deadline(attempt, exam) {
  return new Date(attempt.startedAt.getTime() + exam.duration * 60_000);
}

function receipt(attempt) {
  return {
    answers: attempt.answers.map(({ questionId, selectedOption }) => ({ questionId, selectedOption })),
    revision: attempt.answerRevision || 0,
    savedAt: attempt.answersSavedAt,
  };
}

function openRevision(attempt) {
  // Attempts started before autosave have no stored revision until their first save.
  return {
    _id: attempt._id, studentId: attempt.studentId, examId: attempt.examId,
    submittedAt: null, answerRevision: attempt.answerRevision || { $in: [null, 0] },
  };
}

function validAnswers(answers, questions) {
  if (!Array.isArray(answers) || answers.length > questions.length) return false;
  const options = new Map(questions.map(q => [String(q._id ?? q.id), q.options.length]));
  const seen = new Set();
  return answers.every(answer => {
    if (!answer || !options.has(answer.questionId) || seen.has(answer.questionId)) return false;
    seen.add(answer.questionId);
    return Number.isInteger(answer.selectedOption) && answer.selectedOption >= 0 &&
      answer.selectedOption < options.get(answer.questionId);
  });
}

async function finishAttempt(attempt, exam, questions, answers, submittedAt, student) {
  const selections = new Map(answers.map(a => [String(a.questionId), a.selectedOption]));
  const score = questions.reduce((total, q) =>
    total + (selections.get(String(q._id ?? q.id)) === q.correctAnswer ? q.marks : 0), 0);
  const finished = await Attempt.findOneAndUpdate(openRevision(attempt), {
    $set: { answers, score, submittedAt },
  }, { returnDocument: "after" });
  if (finished) {
    getIo()?.to(`teacher:${exam.createdBy}`).emit("student-submitted-exam", {
      examId: exam.id, examTitle: exam.title, studentId: String(attempt.studentId),
      studentName: student?.name || student?.email || `Student ${attempt.studentId}`,
      attemptId: attempt.id, attemptNumber: attempt.attemptNumber, score, submittedAt,
    });
  }
  return finished;
}

// Recheck open attempts after a restart, even when the student's browser never reconnects.
async function finishExpiredAttempts() {
  const now = new Date();
  const due = Attempt.aggregate([
    { $match: { submittedAt: null } },
    { $lookup: { from: Exam.collection.name, localField: "examId", foreignField: "_id", as: "exam" } },
    { $unwind: "$exam" },
    { $match: { $expr: { $lte: [
      { $add: ["$startedAt", { $multiply: ["$exam.duration", 60000] }] }, now,
    ] } } },
    { $project: { _id: 1 } },
  ]).cursor();
  for await (const { _id } of due) {
    const attempt = await Attempt.findOne({ _id, submittedAt: null });
    if (!attempt) continue;
    const exam = await Exam.findById(attempt.examId);
    if (!exam || deadline(attempt, exam) > now) continue;
    const questions = await Question.find({ examId: exam._id });
    await finishAttempt(attempt, exam, questions, attempt.answers, deadline(attempt, exam));
  }
}

module.exports = { deadline, receipt, openRevision, validAnswers, finishAttempt, finishExpiredAttempts };
