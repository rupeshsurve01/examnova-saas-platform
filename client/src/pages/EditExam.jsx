import ExamDetails from "../components/ExamDetails";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const createInitialForm = () => ({
  title: "",
  description: "",
  duration: "60",
  totalMarks: "100",
  examCode: "",
  allowRetakes: false,
  maxAttempts: "1",
  isPublished: false,
});

function EditExam() {
  const navigate = useNavigate();
  const { examId } = useParams();
  const { logout } = useAuth();

  const [formData, setFormData] = useState(createInitialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [originalExam, setOriginalExam] = useState(null);
  const [attemptInsights, setAttemptInsights] = useState({
    totalAttempts: 0,
    uniqueStudents: 0,
    maxAttemptNumber: 0,
  });

  useEffect(() => {
    const fetchExam = async () => {
      try {
        setLoading(true);
        setErrorMessage("");
        const response = await API.get(`/exams/${examId}`);
        const exam = response.data;

        setOriginalExam({
          title: exam.title || "",
          description: exam.description || "",
          duration: Number(exam.duration || 60),
          totalMarks: Number(exam.totalMarks || 100),
          examCode: exam.examCode || "",
          allowRetakes: Boolean(exam.allowRetakes),
          maxAttempts: Number(exam.maxAttempts || 1),
          isPublished: Boolean(exam.isPublished),
        });
        setAttemptInsights(
          exam.attemptInsights || {
            totalAttempts: 0,
            uniqueStudents: 0,
            maxAttemptNumber: 0,
          },
        );
        setFormData({
          title: exam.title || "",
          description: exam.description || "",
          duration: String(exam.duration || "60"),
          totalMarks: String(exam.totalMarks || "100"),
          examCode: exam.examCode || "",
          allowRetakes: Boolean(exam.allowRetakes),
          maxAttempts: String(exam.maxAttempts || 1),
          isPublished: Boolean(exam.isPublished),
        });
      } catch (error) {
        const message = error.response?.data?.message;

        if (message === "Unauthorized") {
          logout();
          navigate("/");
          return;
        }

        setErrorMessage(message || "Unable to load this exam.");
      } finally {
        setLoading(false);
      }
    };

    if (examId) {
      fetchExam();
    }
  }, [examId, logout, navigate]);

  const handleChange = (event) => {
    setSuccessMessage("");
    const { name, value, type, checked } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "allowRetakes" && !checked ? { maxAttempts: "1" } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      duration: Number(formData.duration),
      totalMarks: Number(formData.totalMarks),
      examCode: formData.examCode.trim().toUpperCase(),
      allowRetakes: formData.allowRetakes,
      maxAttempts: formData.allowRetakes ? Number(formData.maxAttempts) : 1,
      isPublished: formData.isPublished,
    };

    if (
      !payload.title ||
      !payload.description ||
      !payload.examCode ||
      Number.isNaN(payload.duration) ||
      payload.duration <= 0 ||
      Number.isNaN(payload.totalMarks) ||
      payload.totalMarks <= 0 ||
      Number.isNaN(payload.maxAttempts) ||
      payload.maxAttempts <= 0
    ) {
      setErrorMessage(
        "Enter a title, description, exam code, and valid positive numbers for duration, total marks, and allowed attempts.",
      );
      setSuccessMessage("");
      return;
    }

    const riskyChanges = [];
    const hasAttemptHistory = attemptInsights.totalAttempts > 0;

    if (hasAttemptHistory && originalExam) {
      if (payload.duration !== originalExam.duration) {
        riskyChanges.push("duration");
      }

      if (payload.totalMarks !== originalExam.totalMarks) {
        riskyChanges.push("total marks");
      }

      if (payload.allowRetakes !== originalExam.allowRetakes) {
        riskyChanges.push("retake policy");
      }

      if (payload.maxAttempts !== originalExam.maxAttempts) {
        riskyChanges.push("maximum attempts");
      }

      if (payload.maxAttempts < attemptInsights.maxAttemptNumber) {
        riskyChanges.push(
          `maximum attempts below the already recorded attempt count (${attemptInsights.maxAttemptNumber})`,
        );
      }
    }

    if (hasAttemptHistory && riskyChanges.length > 0) {
      const warningMessage = `This exam already has ${attemptInsights.totalAttempts} recorded attempts from ${attemptInsights.uniqueStudents} student${attemptInsights.uniqueStudents === 1 ? "" : "s"}.\n\nYou are changing: ${riskyChanges.join(", ")}.\n\nDo you want to save these changes anyway?`;

      if (!window.confirm(warningMessage)) {
        return;
      }
    }

    try {
      setSubmitting(true);
      setErrorMessage("");
      setSuccessMessage("");

      const response = await API.patch(`/exams/${examId}`, payload);
      const updatedExam = response.data.exam;
      setOriginalExam({
        title: updatedExam.title || "",
        description: updatedExam.description || "",
        duration: Number(updatedExam.duration || 60),
        totalMarks: Number(updatedExam.totalMarks || 100),
        examCode: updatedExam.examCode || "",
        allowRetakes: Boolean(updatedExam.allowRetakes),
        maxAttempts: Number(updatedExam.maxAttempts || 1),
        isPublished: Boolean(updatedExam.isPublished),
      });
      setSuccessMessage("Exam updated successfully.");
    } catch (error) {
      const message = error.response?.data?.message;
      setErrorMessage(message || "Unable to update this exam.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p role="status">Loading exam…</p>;
  if (!originalExam) return <p role="alert" className="error">{errorMessage || "Exam unavailable."}</p>;

  return (
    <ExamDetails formData={formData} handleChange={handleChange} handleSubmit={handleSubmit}
      submitting={submitting} errorMessage={errorMessage}
      examId={examId} attemptInsights={attemptInsights} successMessage={successMessage} />
  );
}

export default EditExam;
