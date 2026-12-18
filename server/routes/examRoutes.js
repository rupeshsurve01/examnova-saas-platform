const express = require("express");
const {
  createExam,
  archiveExam,
  restoreExam,
  deleteExam,
  getExamById,
  getTeacherWorkspaceCode,
  joinTeacherWorkspace,
  publishExam,
  updateExam,
  updateExamRetakeSettings,
  getAvailableExams,
  getCreatedExam,
  getArchivedExams,
} = require("../controllers/examController");
const { saveAnswers, submitExam } = require("../controllers/answerController");

const {
  addQuestions,
  importQuestions,
  getExamQuestions,
  updateQuestion,
  deleteQuestion
} = require("../controllers/questionController");

const {
  getStudentResult,
  getExamAttempts,
  getTeacherAttemptReview,
  startExam,
  getStudentExamAttempt,
  queueExamResultsExport,
  getExamResultsExportJobStatus,
} = require("../controllers/attemptController");

const router = express.Router();

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");


// ---------- LIST ROUTES FIRST ----------
router.get("/", protect, getAvailableExams);
router.get("/teacher/:teacherId", protect, authorize("teacher", "org_admin"), getCreatedExam);
router.get("/teacher/:teacherId/archived", protect, authorize("teacher", "org_admin"), getArchivedExams);
router.get("/workspace/code", protect, authorize("teacher"), getTeacherWorkspaceCode);
router.post("/workspace/join", protect, authorize("student"), joinTeacherWorkspace);
router.get("/:examId", protect, authorize("teacher", "org_admin"), getExamById);

// ---------- CREATE ----------
router.post("/create", protect, authorize("teacher", "org_admin"), createExam);

// ---------- EXAM ACTIONS ----------
router.patch("/:examId", protect, authorize("teacher", "org_admin"), updateExam);
router.patch("/:examId/archive", protect, authorize("teacher", "org_admin"), archiveExam);
router.patch("/:examId/restore", protect, authorize("teacher", "org_admin"), restoreExam);
router.patch("/:examId/publish", protect, authorize("teacher", "org_admin"), publishExam);
router.patch("/:examId/retake-settings", protect, authorize("teacher", "org_admin"), updateExamRetakeSettings);
router.delete("/:examId", protect, authorize("teacher", "org_admin"), deleteExam);
router.post("/:examId/start", protect, authorize("student"), startExam);
router.post("/:examId/submit", protect, authorize("student"), submitExam);
router.patch("/:examId/attempt/answers", protect, authorize("student"), saveAnswers);

// ---------- QUESTIONS ----------
router.post("/:examId/questions", protect, authorize("teacher", "org_admin"), addQuestions);
router.post("/:examId/questions/import", protect, authorize("teacher", "org_admin"), importQuestions);
router.get("/:examId/questions", protect, authorize("student", "teacher", "org_admin"), getExamQuestions);
router.get("/:examId/attempt", protect, authorize("student"), getStudentExamAttempt);
router.put("/questions/:questionId", protect, authorize("teacher", "org_admin"), updateQuestion);
router.delete("/questions/:questionId", protect, authorize("teacher", "org_admin"), deleteQuestion);

// ---------- RESULTS ----------
router.get("/attempts/:attemptId/result", protect, authorize("student"), getStudentResult);
router.get(
  "/:examId/attempts/:attemptId/review",
  protect,
  authorize("teacher", "org_admin"),
  getTeacherAttemptReview,
);
router.get("/exports/jobs/:jobId", protect, authorize("teacher", "org_admin"), getExamResultsExportJobStatus);
router.get("/:examId/attempts", protect, authorize("teacher", "org_admin"), getExamAttempts);
router.post("/:examId/attempts/export", protect, authorize("teacher", "org_admin"), queueExamResultsExport);

module.exports = router;
