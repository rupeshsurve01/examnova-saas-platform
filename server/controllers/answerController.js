const { isObjectIdOrHexString } = require("mongoose");
const Attempt = require("../models/Attempt");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const { deadline, receipt, openRevision, validAnswers, finishAttempt } = require("../services/attemptAnswers");

async function persistAnswers(req, res, submitting) {
  try {
    const { examId } = req.params;
    const { answers, revision, attemptId } = req.body || {};
    if (!isObjectIdOrHexString(examId) ||
      ((!submitting || attemptId !== undefined) && !isObjectIdOrHexString(attemptId))) {
      return res.status(400).json({ message: "A valid exam and attempt are required" });
    }
    if (!submitting && (!Number.isSafeInteger(revision) || revision < 0)) {
      return res.status(400).json({ message: "A valid answer revision is required" });
    }

    const exam = await Exam.findById(examId);
    if (!exam) return res.status(404).json({ message: "Exam not found" });
    if (exam.isArchived || !exam.isPublished) {
      return res.status(403).json({ message: "Exam not available" });
    }
    // Older clients submit a full answer sheet without an attempt ID.
    const attempt = await Attempt.findOne({
      examId, studentId: req.user._id, ...(attemptId ? { _id: attemptId } : { submittedAt: null }),
    }).sort({ attemptNumber: -1, createdAt: -1 });
    if (!attempt) return res.status(404).json({ message: "Exam attempt not found" });

    const closed = (finished) => submitting
      ? res.status(200).json({ attemptId: finished.id, score: finished.score, message: "Exam submitted successfully" })
      : res.status(409).json({ code: "ATTEMPT_CLOSED", message: "This attempt has ended" });
    if (attempt.submittedAt) return closed(attempt);

    const questions = await Question.find({ examId }).select("options correctAnswer marks").lean();
    const now = new Date();
    const end = deadline(attempt, exam);
    const expired = now >= end;
    if (!expired && (!submitting || answers !== undefined || !attemptId) && !validAnswers(answers, questions)) {
      return res.status(400).json({ message: "Answers must contain valid, unique exam questions and options" });
    }
    if (!expired && revision !== undefined && revision !== (attempt.answerRevision || 0)) {
      return res.status(409).json({ code: "REVISION_CHANGED", ...receipt(attempt) });
    }

    if (expired || submitting) {
      const finalAnswers = expired || answers === undefined ? attempt.answers : answers;
      const finished = await finishAttempt(attempt, exam, questions, finalAnswers, expired ? end : now, req.user);
      if (finished) return closed(finished);
    } else {
      const saved = await Attempt.findOneAndUpdate(openRevision(attempt), {
        $set: { answers, answersSavedAt: now }, $inc: { answerRevision: 1 },
      }, { returnDocument: "after" });
      if (saved) return res.status(200).json(receipt(saved));
    }

    const latest = await Attempt.findById(attempt._id);
    if (!latest) return res.status(404).json({ message: "Exam attempt not found" });
    if (latest.submittedAt) return closed(latest);
    return res.status(409).json({ code: "REVISION_CHANGED", ...receipt(latest) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Unable to save exam answers" });
  }
}

const saveAnswers = (req, res) => persistAnswers(req, res, false);
const submitExam = (req, res) => persistAnswers(req, res, true);

module.exports = { saveAnswers, submitExam };
