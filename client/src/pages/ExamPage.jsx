import ConfirmAction from "../components/ConfirmAction";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API from "../services/api";
import { retryExamTransport } from "../services/retryExamTransport";
import { createAnswerDraft } from "../services/answerDraft";
import QuestionCard from "../components/QuestionCard";
import ExamTimer from "../components/ExamTimer";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

function ExamPage() {
  const { examId } = useParams();
  const { user } = useAuth();
  return <ExamSession key={`${user.id}-${examId}`} examId={examId} studentId={user.id} />;
}

function ExamSession({ examId, studentId }) {
  const navigate = useNavigate();
  const draft = useRef(null);
  const [questions, setQuestions] = useState([]);
  const [attempt, setAttempt] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState({ answers: {}, status: "", locked: true });
  const { answers, status, savedAt, locked } = view;
  const answeredCount = Object.keys(answers).length;
  const remaining = questions.length - answeredCount;
  const examDuration = attempt?.examId?.duration;
  const examTitle = attempt?.examId?.title || "Online Exam";
  const loading = !attempt;
  const onTimeUp = useCallback(() => draft.current?.complete(true), []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const request = { signal: controller.signal, timeout: 8000 };
    const base = `/exams/${examId}`;
    const retry = () => draft.current?.retry();
    const legacyKey = `exam-answers-${examId}-${studentId}`;
    async function load() {
      try {
        const { data: current } = await API.get(`${base}/attempt`, request);
        if (!active) return;
        if (current.submittedAt) {
          try {
            localStorage.removeItem(`${legacyKey}-${current._id}`);
            localStorage.removeItem(legacyKey);
          } catch { /* Storage may be disabled. */ }
          navigate(`/result/${current._id}`, { replace: true });
          return;
        }
        const { data } = await API.get(`${base}/questions`, request);
        if (!active) return;
        const session = createAnswerDraft({
          attempt: current, questions: data.questions, storage: localStorage, legacyKey,
          save: async body => (await API.patch(`${base}/attempt/answers`, body, request)).data,
          submit: body => retryExamTransport(async () => (await API.post(`${base}/submit`, body, request)).data),
          onChange: setView,
          onFinished: id => navigate(`/result/${id}`, { replace: true, state: { submitted: true } }),
        });
        draft.current = session;
        setQuestions(data.questions);
        setAttempt(current);
        if (Date.now() >= new Date(current.startedAt).getTime() + current.examId.duration * 60000) {
          void session.complete(true);
        } else {
          void session.retry();
        }
      } catch (error) {
        if (active) setLoadError(error.response?.data?.message || "Unable to load your exam. Reconnect and try again.");
      }
    }
    void load();
    window.addEventListener("online", retry);
    const timer = window.setInterval(retry, 5000);
    return () => {
      active = false;
      draft.current?.dispose();
      draft.current = null;
      controller.abort();
      window.removeEventListener("online", retry);
      window.clearInterval(timer);
    };
  }, [examId, studentId, navigate]);

  return (
    <div className="app-shell">
      <div className="mx-auto max-w-5xl">
        <div className="container-card exam-paper">
          <header className="topbar exam-topbar">
            <div>
              <Logo to="/dashboard" size="small" />
              <p className="text-sm text-[var(--muted)]">
                {attempt?.examId?.examCode
                  ? `Exam interface | ${attempt.examId.examCode}`
                  : "Exam interface"}
              </p>
            </div>
            <div className="exam-topbar-status">
              <div className="text-sm text-[var(--muted)]">
                {answeredCount} of {questions.length} answered
                <progress aria-label="Exam progress" value={answeredCount} max={questions.length || 1} />
              </div>
              {attempt?.startedAt && examDuration ? (
                <ExamTimer
                  startedAt={attempt.startedAt}
                  duration={examDuration}
                  onTimeUp={onTimeUp}
                />
              ) : null}
            </div>
          </header>

          <section className="page-header">
            <div>
              <h1 className="page-title">{examTitle}</h1>
              <p className="page-subtitle">
                Read each question carefully and select the best answer before
                time runs out.
              </p>
            </div>

            <div className="exam-save-status" role="status" aria-live="polite">
              {status && <span className="exam-save-pill">{status}</span>}
              {savedAt ? (
                <span className="exam-save-time">
                  Last received at {new Date(savedAt).toLocaleTimeString()}
                </span>
              ) : null}
            </div>

            {examDuration && <p className="section-subtitle">{questions.length} questions · {examDuration} minutes</p>}
          </section>

          <section className="p-6 pt-0">
            {loading ? (
              <div className="panel p-8 text-center">
                <h2 className="section-title">{loadError ? "Unable to open exam" : "Loading questions"}</h2>
                <p className="section-subtitle">
                  {loadError || "Please wait while the exam questions are loaded."}
                </p>
                {loadError && <button className="secondary-button mt-4" onClick={() => window.location.reload()}>Try again</button>}
              </div>
            ) : (
              <>
                <nav aria-label="Jump to question" className="question-index">
                  <strong>{remaining} unanswered</strong>
                  {questions.map((question, index) => {
                    const answered = answers[question._id] !== undefined;
                    return (
                      <a key={question._id} href={`#question-${question._id}`}
                        className={answered ? "answered" : ""} aria-label={`Question ${index + 1}, ${answered ? "answered" : "unanswered"}`}>
                        {index + 1}{answered && " ✓"}
                      </a>
                    );
                  })}
                </nav>
                <fieldset disabled={locked} className="space-y-5">
                {questions.map((q, index) => (
                  <QuestionCard
                    key={q._id}
                    question={q}
                    index={index}
                    handleAnswer={(id, option) => draft.current?.choose(id, option)}
                    selected={answers[q._id]}
                  />
                ))}
                </fieldset>
              </>
            )}

            <div className="submit-bar mt-6">
              <div>
                <h3 className="section-title text-lg">Submit Exam</h3>
                <p className="section-subtitle">
                  Make sure your selected answers are correct before submission.
                </p>
              </div>

              <ConfirmAction title="Submit your exam?" action="Submit exam" cancel="Review answers"
                disabled={loading || locked} onConfirm={() => draft.current?.complete()}>
                {remaining
                  ? `You have ${remaining} unanswered ${remaining === 1 ? "question" : "questions"}.`
                  : "You’ve answered every question."} You can’t change answers after submitting.
              </ConfirmAction>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ExamPage;
