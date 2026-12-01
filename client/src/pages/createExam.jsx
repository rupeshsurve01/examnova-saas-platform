import { useMemo, useState } from "react";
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
  const { user, logout } = useAuth();

  const [formData, setFormData] = useState(() => ({
    ...createInitialForm(),
    examCode: generateExamCode(),
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const examSummary = useMemo(
    () => [
      {
        label: "Duration",
        value: `${formData.duration || "0"} min`,
      },
      {
        label: "Total Marks",
        value: formData.totalMarks || "0",
      },
      {
        label: "Status",
        value: "Draft",
      },
      {
        label: "Attempts",
        value: formData.allowRetakes
          ? `${formData.maxAttempts || "1"} allowed`
          : "Single attempt",
      },
    ],
    [formData.allowRetakes, formData.duration, formData.maxAttempts, formData.totalMarks],
  );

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
    <div className="teacher-page-shell">
      <section className="page-header teacher-hero">
        <div>
          <span className="teacher-kicker">Step 1 of 3 · Exam details</span>
          <h1 className="page-title">Create exam</h1>
          <p className="page-subtitle">
            Define the exam details here, then continue to the question
            builder to add the full paper and publish it for students.
          </p>
        </div>

        <div className="teacher-badge-card">
          <p className="stat-label">Exam Code</p>
          <p className="teacher-badge-value">{formData.examCode || "Pending"}</p>
          <p className="section-subtitle">
            Share this code later with students after the exam is fully ready.
          </p>
        </div>

        <div className="stats-grid">
          {examSummary.map((item) => (
            <div key={item.label} className="stat-box teacher-stat-box">
              <p className="stat-label">{item.label}</p>
              <p className="stat-value">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="teacher-page-section grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-[var(--muted)]">
              {user?.name ? `Logged in as ${user.name}` : "Teacher workspace"}
            </div>
            <button
              type="button"
              onClick={() => navigate("/teacher")}
              className="secondary-button"
            >
              Back to Dashboard
            </button>
          </div>

          <div>
            <h2 className="section-title">Exam details</h2>
            <p className="section-subtitle">
              Add the core information teachers and students will rely on
              before any questions are written.
            </p>
          </div>

          {errorMessage ? (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          ) : null}

          <form onInvalid={event => {
            const { name, validationMessage } = event.target;
            setFieldErrors(current => ({ ...current, [name]: validationMessage }));
          }} onSubmit={handleSubmit} className="form-grid mt-6">
            <div>
              <label htmlFor="title" className="field-label">
                Exam Title
              </label>
              <input
                id="title"
                name="title" required aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? "title-error" : undefined}
                type="text"
                className="form-input"
                placeholder="Midterm Mathematics Assessment"
                value={formData.title}
                onChange={handleChange}
                disabled={submitting}
              />
                {fieldErrors.title && <small className="field-error" id="title-error">{fieldErrors.title}</small>}
            </div>

            <div>
              <label htmlFor="description" className="field-label">
                Description
              </label>
              <textarea
                id="description"
                name="description" required aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "description-error" : undefined}
                rows="5"
                className="form-input resize-y"
                placeholder="Summarize the scope, audience, or instructions for this exam"
                value={formData.description}
                onChange={handleChange}
                disabled={submitting}
              />
                {fieldErrors.description && <small className="field-error" id="description-error">{fieldErrors.description}</small>}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="duration" className="field-label">
                  Duration (minutes)
                </label>
                <input
                  id="duration"
                  name="duration" required aria-invalid={Boolean(fieldErrors.duration)} aria-describedby={fieldErrors.duration ? "duration-error" : undefined}
                  type="number"
                  min="1"
                  className="form-input"
                  placeholder="60"
                  value={formData.duration}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.duration && <small className="field-error" id="duration-error">{fieldErrors.duration}</small>}
              </div>

              <div>
                <label htmlFor="totalMarks" className="field-label">
                  Total Marks
                </label>
                <input
                  id="totalMarks"
                  name="totalMarks" required aria-invalid={Boolean(fieldErrors.totalMarks)} aria-describedby={fieldErrors.totalMarks ? "totalMarks-error" : undefined}
                  type="number"
                  min="1"
                  className="form-input"
                  placeholder="100"
                  value={formData.totalMarks}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.totalMarks && <small className="field-error" id="totalMarks-error">{fieldErrors.totalMarks}</small>}
              </div>
            </div>

            <div className="rounded-2xl border border-[#d7e4fb] bg-[#f8fbff] p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label htmlFor="allowRetakes" className="field-label mb-0">
                    Allow Retakes
                  </label>
                  <p className="section-subtitle mt-1">
                    Enable this if students should be allowed to attempt the
                    same exam more than once.
                  </p>
                </div>
                <label className="flex items-center gap-3 text-sm font-semibold text-[var(--text)]">
                  <input
                    id="allowRetakes"
                    name="allowRetakes"
                    type="checkbox"
                    checked={formData.allowRetakes}
                    onChange={handleChange}
                    disabled={submitting}
                  />
                  Allow
                </label>
              </div>

              <div className="mt-4 md:max-w-xs">
                <label htmlFor="maxAttempts" className="field-label">
                  Maximum Attempts
                </label>
                <input
                  id="maxAttempts"
                  name="maxAttempts" required aria-invalid={Boolean(fieldErrors.maxAttempts)} aria-describedby={fieldErrors.maxAttempts ? "maxAttempts-error" : undefined}
                  type="number"
                  min="1"
                  className="form-input"
                  value={formData.maxAttempts}
                  onChange={handleChange}
                  disabled={submitting || !formData.allowRetakes}
                />
                {fieldErrors.maxAttempts && <small className="field-error" id="maxAttempts-error">{fieldErrors.maxAttempts}</small>}
              </div>
            </div>

            <div>
              <label htmlFor="examCode" className="field-label">
                Exam Code
              </label>
              <div className="flex flex-col gap-3 md:flex-row">
                <input
                  id="examCode"
                  name="examCode" required aria-invalid={Boolean(fieldErrors.examCode)} aria-describedby={fieldErrors.examCode ? "examCode-error" : undefined}
                  type="text"
                  className="form-input"
                  placeholder="EXAM-AB12"
                  value={formData.examCode}
                  onChange={handleChange}
                  disabled={submitting}
                />
                {fieldErrors.examCode && <small className="field-error" id="examCode-error">{fieldErrors.examCode}</small>}
                <button
                  type="button"
                  onClick={() =>
                    setFormData((current) => ({
                      ...current,
                      examCode: generateExamCode(),
                    }))
                  }
                  className="secondary-button whitespace-nowrap"
                  disabled={submitting}
                >
                  Generate Code
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                className="primary-button"
                disabled={submitting}
              >
                {submitting ? "Saving draft…" : "Save draft and add questions"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={handleReset}
                disabled={submitting}
              >
                Reset Form
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-6">
          <div className="panel p-6">
            <h2 className="section-title">Draft preview</h2>
            <p className="section-subtitle mt-2">
              A quick snapshot of the exam configuration you are about to
              create.
            </p>

            <div className="exam-card teacher-exam-card mt-5">
              <div className="teacher-card-top">
                <div>
                  <h3 className="section-title">
                    {formData.title.trim() || "Untitled exam"}
                  </h3>
                  <p className="section-subtitle">
                    {formData.description.trim() ||
                      "Your exam description will appear here once entered."}
                  </p>
                </div>
                <span className="teacher-code-pill">
                  {formData.examCode || "No code"}
                </span>
              </div>

              <div className="exam-card-meta mt-5">
                <div className="meta-row">
                  <span>Duration</span>
                  <strong>{formData.duration || "0"} minutes</strong>
                </div>
                <div className="meta-row">
                  <span>Total Marks</span>
                  <strong>{formData.totalMarks || "0"}</strong>
                </div>
                <div className="meta-row">
                  <span>Publish Status</span>
                  <strong>Draft</strong>
                </div>
                <div className="meta-row">
                  <span>Retakes</span>
                  <strong>
                    {formData.allowRetakes
                      ? `${formData.maxAttempts || "1"} attempts`
                      : "Single attempt only"}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default CreateExam;
