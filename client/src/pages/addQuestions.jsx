import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import ConfirmAction from "../components/ConfirmAction";
import QuestionImport from "../components/QuestionImport";
import { Message, Records, Search, Status } from "../components/Records";
import { useEffect, useRef, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const optionLabels = ["A", "B", "C", "D"];

const createEmptyForm = () => ({
  questionText: "",
  options: ["", "", "", ""],
  correctAnswer: "",
  marks: "1",
});

function AddQuestions() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(
    location.state?.examId || "",
  );
  const [questions, setQuestions] = useState([]);
  const [formData, setFormData] = useState(createEmptyForm);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(false);
  const review = useRef(null);
  const [publishing, setPublishing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [editingQuestionId, setEditingQuestionId] = useState(null);

  useEffect(() => {
    const fetchTeacherExams = async () => {
      if (!user?.id) {
        setLoadingExams(false);
        setErrorMessage("Please log in again to manage your exams.");
        return;
      }

      try {
        setLoadingExams(true);
        setErrorMessage("");
        const response = await API.get(`/exams/teacher/${user.id}`);
        setExams(response.data || []);
      } catch (error) {
        const message = error.response?.data?.message;

        if (message === "Exams Not Found") {
          setExams([]);
        } else if (message === "Unauthorized") {
          logout();
          navigate("/");
          return;
        } else {
          setErrorMessage(message || "Unable to load your exams.");
        }
      } finally {
        setLoadingExams(false);
      }
    };

    fetchTeacherExams();
  }, [logout, navigate, user?.id]);

  useEffect(() => {
    if (exams.length === 0) {
      return;
    }

    const hasSelectedExam = exams.some((exam) => exam._id === selectedExamId);

    if (!selectedExamId || !hasSelectedExam) {
      setSelectedExamId(exams[0]._id);
    }
  }, [exams, location.state?.examId, selectedExamId]);

  useEffect(() => {
    let current = true;
    const fetchQuestions = async () => {
      if (!selectedExamId) {
        setQuestions([]);
        return;
      }

      try {
        setLoadingQuestions(true);
        setErrorMessage("");
        const response = await API.get(`/exams/${selectedExamId}/questions`);
        if (!current) return;
        setQuestions(response.data.questions || []);
      } catch (error) {
        const message = error.response?.data?.message;

        if (!current) return;
        setQuestions([]);
        if (message === "No questions found for this exam") {
          setQuestions([]);
        } else {
          setErrorMessage(message || "Unable to load questions for this exam.");
        }
      } finally {
        if (current) setLoadingQuestions(false);
      }
    };

    fetchQuestions();
    return () => { current = false; };
  }, [selectedExamId]);

  const selectedExam = useMemo(
    () => exams.find((exam) => exam._id === selectedExamId),
    [exams, selectedExamId],
  );

  const totalQuestionMarks = useMemo(() => questions.reduce(
    (sum, question) => sum + Number(question.marks || 0), 0,
  ), [questions]);

  const handleFieldChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleOptionChange = (index, value) => {
    setFormData((current) => {
      const updatedOptions = [...current.options];
      updatedOptions[index] = value;

      return {
        ...current,
        options: updatedOptions,
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedExamId) {
      setErrorMessage("Choose an exam before adding questions.");
      return;
    }

    const trimmedQuestion = formData.questionText.trim();
    const trimmedOptions = formData.options.map((option) => option.trim());
    const emptyOption = trimmedOptions.some((option) => !option);
    const marks = Number(formData.marks);

    if (!trimmedQuestion) {
      setErrorMessage("Question text is required.");
      return;
    }

    if (!optionLabels.includes(formData.correctAnswer)) {
      setErrorMessage("Select the correct answer.");
      return;
    }

    if (emptyOption) {
      setErrorMessage("All four answer options are required.");
      return;
    }

    if (Number.isNaN(marks) || marks <= 0) {
      setErrorMessage("Marks must be greater than zero.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage("");
      setSuccessMessage("");

      const response = editingQuestionId
        ? await API.put(`/exams/questions/${editingQuestionId}`, {
            questionText: trimmedQuestion,
            options: trimmedOptions,
            correctAnswer: optionLabels.indexOf(formData.correctAnswer),
            marks,
          })
        : await API.post(`/exams/${selectedExamId}/questions`, {
            questionText: trimmedQuestion,
            options: trimmedOptions,
            correctAnswer: optionLabels.indexOf(formData.correctAnswer),
            marks,
          });

      if (editingQuestionId) {
        setQuestions((current) =>
          current.map((question) =>
            question._id === editingQuestionId ? response.data.question : question,
          ),
        );
        setSuccessMessage("Question updated successfully.");
        setEditingQuestionId(null);
      } else {
        setQuestions((current) => [...current, response.data.question]);
        setSuccessMessage("Question added successfully.");
      }

      setFormData(createEmptyForm());
      setQuery("");
      requestAnimationFrame(focusPrompt);
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message ||
          (editingQuestionId
            ? "Unable to update this question."
            : "Unable to add this question."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    setDeleting(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      await API.delete(`/exams/questions/${questionId}`);

      setQuestions((current) =>
        current.filter((question) => question._id !== questionId),
      );

      if (editingQuestionId === questionId) {
        setEditingQuestionId(null);
        setFormData(createEmptyForm());
      }

      setSuccessMessage("Question deleted successfully.");
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || "Unable to delete this question.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedExamId) {
      setErrorMessage("Select an exam before publishing.");
      return;
    }

    try {
      setPublishing(true);
      setErrorMessage("");
      setSuccessMessage("");

      const response = await API.patch(`/exams/${selectedExamId}/publish`);

      setExams((current) =>
        current.map((exam) =>
          exam._id === selectedExamId
            ? { ...exam, isPublished: response.data.exam.isPublished }
            : exam,
        ),
      );
      setSuccessMessage("Exam published successfully.");
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || "Unable to publish this exam.",
      );
    } finally {
      setPublishing(false);
    }
  };

  const busy = submitting || publishing || deleting;
  const locked = busy || loadingQuestions || !selectedExam;
  const dirty = Boolean(formData.questionText.trim() || formData.options.some(value => value.trim()));
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return questions.map((question, index) => ({ ...question, number: index + 1 }))
      .filter(question => question.questionText.toLowerCase().includes(search)).reverse();
  }, [questions, query]);
  const focusPrompt = () => document.getElementById("questionText")?.focus();
  const reset = () => {
    setEditingQuestionId(null);
    setFormData(createEmptyForm());
    setErrorMessage("");
    setSuccessMessage("");
  };
  const discard = () => !dirty || window.confirm("Discard the question currently in the editor?");
  return (
    <>
      <dialog ref={review} className="publish-review" aria-labelledby="review-title">
        <p className="stat-label">Step 3 of 3</p><h2 id="review-title" className="section-title">Review and publish</h2>
        <h3>{selectedExam?.title}</h3>
        <dl>{[["Questions", questions.length], ["Duration", (selectedExam?.duration || 0) + " minutes"], ["Question marks", totalQuestionMarks], ["Exam total", selectedExam?.totalMarks]].map(([label, value]) => <div className="meta-row" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {!questions.length ? <p>Add at least one question before publishing.</p> : totalQuestionMarks !== selectedExam?.totalMarks && <p>Question marks differ from the exam total. Check the allocation before publishing.</p>}
        {dirty && <p>Your unsaved question is excluded from this paper.</p>}
        <div className="flex flex-wrap gap-3"><button className="secondary-button" onClick={() => review.current.close()}>Back to questions</button>
        <button className="primary-button" disabled={!questions.length || publishing} onClick={() => { review.current.close(); handlePublish(); }}>Publish exam</button></div>
      </dialog>
      <Link className="breadcrumb" to="/teacher"><Icon name="back" size={16} /> Exams</Link>
      <header className="page-heading">
        <h1>Questions</h1>
        <div className="actions">
          {selectedExam && !selectedExam.isPublished && !selectedExam.attemptsCount ?
            <button className="secondary-button" disabled={locked} onClick={() => setImporting(true)}>
              <Icon name="copy" size={16} /> Paste questions
            </button> :
            <Link className="secondary-button" to="/exams"><Icon name="plus" size={16} />Create exam</Link>}
          {selectedExam && !selectedExam.isPublished &&
            <button className="primary-button" disabled={locked} onClick={() => review.current.showModal()}>
              {publishing ? "Publishing…" : "Review and publish"}
            </button>}
        </div>
      </header>
      {importing && selectedExam && <QuestionImport exam={selectedExam} existing={questions}
        onClose={() => setImporting(false)} onImported={items => {
          setQuestions(current => [...current, ...items]);
          setQuery("");
          setErrorMessage("");
          setSuccessMessage(items.length === 1 ? "Added one question." : "Added " + items.length + " questions.");
          setImporting(false);
        }} />}
      {loadingExams ? <Message title="Loading exams…" /> : !exams.length ?
        <Message error={!!errorMessage} title={errorMessage || "Create an exam to start adding questions"} /> :
        <>
          <div className="paper-tools">
            <label>
              <span className="field-label">Selected exam</span>
              <select disabled={busy} className="form-input" value={selectedExamId} onChange={event => {
                if (!discard()) return;
                reset();
                setQuery("");
                setQuestions([]);
                setSelectedExamId(event.target.value);
              }}>
                {exams.map(exam => <option key={exam._id} value={exam._id}>{exam.title} · {exam.examCode}</option>)}
              </select>
            </label>
            {selectedExam && (
              <div className="paper-counts">
                <Status tone={selectedExam.isPublished ? "good" : ""}>{selectedExam.isPublished ? "Published" : "Draft"}</Status>
                <span>{selectedExam.duration} min</span>
                <span>{questions.length} questions</span>
                <span>{totalQuestionMarks} / {selectedExam.totalMarks} marks</span>
                <Link to={"/teacher/exams/" + selectedExamId + "/edit"} className="text-link">Edit details</Link>
              </div>
            )}
          </div>
          {selectedExam?.isPublished && <p className="caution">This exam is published. Changes can affect students already taking it.</p>}
          <section className="editor-grid questions">
            <div className="panel pad">
              <div className="between">
                <h2>{editingQuestionId ? "Edit question" : "New question"}</h2>
                {successMessage && <span className="saved" role="status">{successMessage}</span>}
              </div>
              {errorMessage && <p role="alert" className="error mt-4">{errorMessage}</p>}
              <form onSubmit={handleSubmit} className="form-grid mt-5">
                <div>
                  <label htmlFor="questionText" className="field-label">Question</label>
                  <textarea id="questionText" name="questionText" required rows="4" className="form-input"
                    placeholder="Type or paste your question" value={formData.questionText}
                    onChange={handleFieldChange} disabled={locked} />
                </div>
                <fieldset className="option-editor" disabled={locked}>
                  <legend className="field-label">Answer options</legend>
                  <p className="help">Select the circle beside the correct answer.</p>
                  {optionLabels.map((label, i) => (
                    <div className="option-input" key={label}>
                      <input type="radio" required aria-label={"Mark " + label + " as correct"}
                        name="correctAnswer" value={label} onChange={handleFieldChange}
                        checked={formData.correctAnswer === label} />
                      <label htmlFor={"option-" + label}>{label}</label>
                      <input id={"option-" + label} type="text" required placeholder={"Option " + label}
                        value={formData.options[i]} onChange={event => handleOptionChange(i, event.target.value)} />
                      {formData.correctAnswer === label && <Icon name="check" size={18} />}
                    </div>
                  ))}
                </fieldset>
                <div className="between">
                  <label className="marks-input">Marks
                    <input name="marks" type="number" className="form-input" required min="1"
                      value={formData.marks} onChange={handleFieldChange} disabled={locked} />
                  </label>
                  <div className="actions">
                    <button type="button" className="quiet-button" onClick={reset} disabled={busy}>
                      {editingQuestionId ? "Cancel" : "Clear"}
                    </button>
                    <button className="primary-button" disabled={locked}>
                      {submitting ? "Saving…" : editingQuestionId ? "Save changes" : "Add question"}
                    </button>
                  </div>
                </div>
              </form>
            </div>
            <aside className="bank">
              <div className="between"><h2>Question list</h2><span>{questions.length} saved {questions.length > 1 && "· Newest first"}</span></div>
              {!!questions.length && <Search value={query} onChange={setQuery} label="Find a question" />}
              {loadingQuestions ? <p className="help">Loading questions…</p> :
                !questions.length ? <p className="help">Saved questions will appear here for review.</p> :
                !filtered.length ? <p className="help">No matching questions.</p> :
                <Records key={JSON.stringify([selectedExamId, query, questions.length])}
                  rows={filtered} label="Saved questions">
                  {rows => <div className="question-list">
                  {rows.map(q => (
                    <details key={q._id} className={editingQuestionId === q._id ? "editing" : ""}>
                      <summary>
                        <span>{q.number}.</span><strong className="pre-wrap">{q.questionText}</strong>
                        <small>{q.marks} {q.marks === 1 ? "mark" : "marks"}</small>
                        <Icon name="down" size={16} />
                      </summary>
                      {q.options.map((option, i) =>
                        <p key={i} className={q.correctAnswer === i ? "saved" : ""}>
                          {optionLabels[i]}. {option} {q.correctAnswer === i && <b> · Correct</b>}
                        </p>)}
                      <div className="actions mt-3">
                        <button type="button" className="secondary-button" disabled={locked} onClick={() => {
                          if (!discard()) return;
                          reset();
                          setEditingQuestionId(q._id);
                          setFormData({ questionText: q.questionText, options: q.options,
                            correctAnswer: optionLabels[q.correctAnswer] || "", marks: String(q.marks) });
                          focusPrompt();
                        }}><Icon name="edit" size={15} /> Edit</button>
                        <ConfirmAction title={"Delete question " + q.number + "?"} cancel="Cancel" action="Delete"
                          className="quiet-button remove" disabled={locked} onConfirm={() => handleDeleteQuestion(q._id)}>
                          This removes the question from the exam. You cannot undo this change.
                        </ConfirmAction>
                      </div>
                    </details>
                  ))}
                  </div>}
                </Records>
              }
            </aside>
          </section>
        </>
      }
    </>
  );
}

export default AddQuestions;
