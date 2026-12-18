const Question = require("../models/Question");
const Exam = require("../models/Exam"); 
const Attempt = require("../models/Attempt");
const StudentWorkspaceAccess = require("../models/StudentWorkspaceAccess");
const { canManageExam, getAuthorizedExam } = require("../services/examAuthorization");

const addQuestions = async (req, res) => {
  try {
    const { examId } = req.params;
    const { questionText, options, correctAnswer, marks } = req.body;

    if (
      !examId ||
      !questionText ||
      !options ||
      correctAnswer === undefined ||
      !marks
    ) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const authorization = await getAuthorizedExam(examId, req.user);
    if (authorization.status) {
      return res.status(authorization.status).json(authorization.body);
    }

    const question = await Question.create({
      examId,
      questionText,
      options,
      correctAnswer,
      marks,
    });

    res.status(201).json({
      message: "Question added successfully",
      question,
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Server Error" });
  }
};

const questionKey = question => JSON.stringify([question.questionText, ...question.options]);

const importQuestions = async (req, res) => {
  try {
    const { examId } = req.params;
    const authorization = await getAuthorizedExam(examId, req.user);
    if (authorization.status) {
      return res.status(authorization.status).json(authorization.body);
    }
    if (authorization.exam.isPublished || authorization.exam.isArchived || await Attempt.exists({ examId })) {
      return res.status(409).json({ message: "Only active drafts without student attempts can receive imports." });
    }
    const questions = req.body?.questions;
    if (!Array.isArray(questions) || !questions.length || questions.length > 100) {
      return res.status(400).json({ message: "Import between 1 and 100 questions." });
    }

    const batch = [];
    const keys = new Set();
    for (const item of questions) {
      const { questionText, options, correctAnswer, marks } = item || {};
      if (
        typeof questionText !== "string" || !questionText.trim() ||
        !Array.isArray(options) || options.length !== 4 ||
        options.some(value => typeof value !== "string" || !value.trim()) ||
        !Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer > 3 ||
        !Number.isSafeInteger(marks) || marks < 1
      ) {
        return res.status(400).json({ message: "Check the fields in question " + (batch.length + 1) + "." });
      }
      const row = { examId, questionText: questionText.trim(), options: options.map(v => v.trim()), correctAnswer, marks };
      const key = questionKey(row);
      if (new Set(row.options).size !== 4 || keys.has(key)) {
        return res.status(400).json({ message: "Remove duplicate questions or options before importing." });
      }
      keys.add(key);
      batch.push(row);
    }
    // Recheck existing questions in case another editor saved them or a response was lost.
    const matching = await Question.find({ examId, questionText: { $in: batch.map(q => q.questionText) } })
      .select("questionText options").lean();
    if (matching.some(row => keys.has(questionKey(row)))) {
      return res.status(409).json({ message: "Some questions already exist. Refresh the draft and check the list." });
    }
    const inserted = await Question.insertMany(batch);
    return res.status(201).json({ questions: inserted });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Could not confirm the import. Refresh the draft before retrying." });
  }
};

const getExamQuestions = async (req, res) => {
  try {
    const { examId } = req.params;
    const isTeacherView = ["teacher", "org_admin"].includes(req.user?.role);

    if (!examId) {
      return res.status(400).json({ message: "ExamId required" });
    }

    const exam = await Exam.findById(examId);

    if (!exam) {
      return res.status(404).json({ message: "Exam not found" });
    }

    if (exam.isArchived) {
      return res.status(403).json({ message: "Exam not available" });
    }

    if (isTeacherView && !canManageExam(exam, req.user)) {
      return res.status(403).json({ message: "Unauthorized to view this exam" });
    }

    if (!exam.isPublished && !isTeacherView) {
      return res.status(403).json({ message: "Exam not available yet" });
    }

    if (!isTeacherView) {
      const workspaceAccess = await StudentWorkspaceAccess.findOne({
        studentId: req.user._id,
        teacherId: exam.createdBy,
      });
      const existingAttempt = !workspaceAccess && await Attempt.exists({
        studentId: req.user._id,
        examId,
      });

      if (!workspaceAccess && !existingAttempt) {
        return res.status(403).json({
          message:
            "Join this teacher workspace with the workspace code before accessing this exam",
        });
      }
    }

    const questionsQuery = Question.find({ examId });

    if (!isTeacherView) {
      questionsQuery.select("-correctAnswer");
    }

    const questions = await questionsQuery;

    if (questions.length === 0) {
      return res
        .status(404)
        .json({ message: "No questions found for this exam" });
    }

    res.status(200).json({ questions });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Server Error" });
  }
};

const getAuthorizedQuestion = async (questionId, user) => {
  const question = await Question.findById(questionId);

  if (!question) {
    return { status: 404, body: { message: "Question not found" } };
  }

  const exam = await Exam.findById(question.examId);

  if (!exam) {
    return { status: 404, body: { message: "Associated exam not found" } };
  }

  if (!canManageExam(exam, user)) {
    return {
      status: 403,
      body: { message: "Unauthorized to modify this question" },
    };
  }

  return { question, exam };
};

const updateQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { questionText, options, correctAnswer, marks } = req.body;

    if (
      !questionId ||
      !questionText ||
      !options ||
      correctAnswer === undefined ||
      !marks
    ) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const authorization = await getAuthorizedQuestion(questionId, req.user);

    if (authorization.status) {
      return res.status(authorization.status).json(authorization.body);
    }

    const { question } = authorization;

    question.questionText = questionText;
    question.options = options;
    question.correctAnswer = correctAnswer;
    question.marks = marks;

    await question.save();

    res.status(200).json({ message: "Question updated successfully", question });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Server Error" });
  } 
};

const deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;

    if (!questionId) {
      return res.status(400).json({ message: "QuestionId required" });
    }

    const authorization = await getAuthorizedQuestion(questionId, req.user);

    if (authorization.status) {
      return res.status(authorization.status).json(authorization.body);
    }

    const { question } = authorization;

    await question.deleteOne();

    res.status(200).json({ message: "Question deleted successfully" });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Server Error" });   
  }
};

module.exports = { addQuestions, importQuestions, getExamQuestions, updateQuestion, deleteQuestion };
