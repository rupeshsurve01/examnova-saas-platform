import ExamDetails from "../components/ExamDetails";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
});

const generateExamCode = () =>
  `EXAM-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now()
    .toString()
    .slice(-3)}`;

function CreateExam() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [formData, setFormData] = useState(() => ({
    ...createInitialForm(),
    examCode: generateExamCode(),
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFieldErrors(current => ({ ...current, [name]: "" }));
    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "allowRetakes" && !checked ? { maxAttempts: "1" } : {}),
    }));
  };

  const handleReset = () => {
    setFieldErrors({});
    setFormData({
      ...createInitialForm(),
      examCode: generateExamCode(),
    });
    setErrorMessage("");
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
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage("");

      const response = await API.post("/exams/create", payload);
      navigate("/add-questions", {
        state: {
          examId: response.data.exam._id,
        },
      });
    } catch (error) {
      const message = error.response?.data?.message;

      if (message === "Unauthorized") {
        logout();
        navigate("/");
        return;
      }

      if (message === "Exam code already exists") setFieldErrors({ examCode: message });
      setErrorMessage(message || "Unable to create this exam.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ExamDetails formData={formData} handleChange={handleChange} handleSubmit={handleSubmit}
      submitting={submitting} errorMessage={errorMessage}
      fieldErrors={fieldErrors} setFieldErrors={setFieldErrors} handleReset={handleReset}
      onGenerate={() => {
        setFieldErrors(current => ({ ...current, examCode: "" }));
        setFormData(current => ({ ...current, examCode: generateExamCode() }));
      }} />
  );
}

export default CreateExam;
