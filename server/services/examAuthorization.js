const Exam = require("../models/Exam");

const canManageExam = (exam, user) => {
  if (user?.role === "org_admin") {
    return Boolean(
      exam.organizationId && user.organizationId &&
      exam.organizationId.equals(user.organizationId),
    );
  }

  return user?.role === "teacher" && Boolean(exam.createdBy?.equals(user._id));
};

const getAuthorizedExam = async (examId, user) => {
  const exam = await Exam.findById(examId);

  if (!exam) {
    return { status: 404, body: { message: "Exam not found" } };
  }

  if (!canManageExam(exam, user)) {
    return {
      status: 403,
      body: { message: "Unauthorized to modify this exam" },
    };
  }

  return { exam };
};

module.exports = { canManageExam, getAuthorizedExam };
