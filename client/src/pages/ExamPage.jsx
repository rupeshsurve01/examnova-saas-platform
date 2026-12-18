import { Message, Status } from "../components/Records";
import Icon from "../components/Icon";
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

function flagsKey(attemptId) {
  return "examnova-review-" + attemptId;
}

function clearFlags(attemptId) {
  try {
    sessionStorage.removeItem(flagsKey(attemptId));
  } catch { /* Tab storage is optional. */ }
}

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
          clearFlags(current._id);
          try {
            localStorage.removeItem(`${legacyKey}-${current._id}`);
            localStorage.removeItem(legacyKey);
          } catch { /* Storage may be disabled. */ }
          navigate(`/result/${current._id}`, { replace: true });
          return;
        }
        const { data } = await API.get(`${base}/questions`, request);
        if (!active) return;
        if (!data.questions?.length) throw new Error("No questions available.");
        const session = createAnswerDraft({
          attempt: current, questions: data.questions, storage: localStorage, legacyKey,
          save: async body => (await API.patch(`${base}/attempt/answers`, body, request)).data,
          submit: body => retryExamTransport(async () => (await API.post(`${base}/submit`, body, request)).data),
          onChange: setView,
          onFinished: id => {
            clearFlags(id);
            navigate("/result/" + id, { replace: true, state: { submitted: true } });
          },
        });
        draft.current = session;
        try {
          const saved = JSON.parse(sessionStorage.getItem(flagsKey(current._id)));
          setFlags(Object.fromEntries(data.questions
            .filter(q => saved?.[q._id] === true).map(q => [q._id, true])));
        } catch { /* Flags remain available in memory. */ }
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

  const [current, setCurrent] = useState(0);
  const [overview, setOverview] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [flags, setFlags] = useState({});
  const activeQuestion = questions[current];

  function toggleFlag(id) {
    const updated = { ...flags, [id]: !flags[id] };
    setFlags(updated);
    try {
      sessionStorage.setItem(flagsKey(attempt._id), JSON.stringify(updated));
    } catch { /* Flags remain available in memory. */ }
  }

  function jump(index, all = showAll) {
    setCurrent(index);
    setOverview(false);
    setShowAll(all);
    requestAnimationFrame(() => {
      const target = document.getElementById("question-" + questions[index]._id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }

  if (loading || !questions.length) return (
    <main className="frame workspace">
      <Message error={!!loadError} title={loadError ? "Unable to open exam" : "Loading questions…"}>
        {loadError && <>
          <p>{loadError}</p>
          <button className="secondary-button" onClick={() => window.location.reload()}>Try again</button>
        </>}
      </Message>
    </main>
  );

  const flagged = questions.filter(question => flags[question._id]).length;
  const nextUnanswered = questions.findIndex(q => answers[q._id] === undefined);
  const submit = (
    <ConfirmAction title="Submit your exam?" action="Submit exam" cancel="Keep working"
      disabled={locked} onConfirm={() => draft.current?.complete()}>
      <p>{answeredCount} of {questions.length} answered · {flagged} marked for review.</p>
      {remaining > 0 && <p className="caution mt-3">{remaining} unanswered. You’ll receive no marks for these questions.</p>}
      <p className="mt-3">You can’t change your answers after submitting.</p>
    </ConfirmAction>
  );

  return (
    <>
      <header className="test-header">
        <div className="frame">
          <Logo to="/dashboard" size="small" />
          <div className="exam-title"><h1>{examTitle}</h1><code>{attempt.examId.examCode} · {examDuration} min</code></div>
          <ExamTimer startedAt={attempt.startedAt} duration={examDuration} onTimeUp={onTimeUp} />
        </div>
        <progress value={answeredCount} max={questions.length} aria-label="Exam progress" />
        <div className="frame test-toolbar">
          <div role="status" className="save-state">
            {status} {savedAt && <small>Last saved {new Date(savedAt).toLocaleTimeString()}</small>}
          </div>
          <button className="secondary-button palette-toggle" aria-expanded={overview}
            aria-controls="question-nav" onClick={() => { setOverview(!overview); window.scrollTo(0, 0); }}>
            <Icon name="list" size={16} /> {answeredCount} / {questions.length} answered
          </button>
        </div>
      </header>
      <main className="frame test-paper">
        <aside id="question-nav" className={"panel palette" + (overview ? " open" : "")}>
          <div className="between">
            <h2>Questions</h2><span>{answeredCount} / {questions.length} answered</span>
          </div>
          <nav aria-label="Go to question">
            {questions.map((question, index) => {
              const answered = answers[question._id] !== undefined;
              const marked = flags[question._id];
              return (
                <button key={question._id} type="button"
                  aria-current={!showAll && current === index ? "step" : undefined}
                  className={(answered ? "answered" : "") + (marked ? " flagged" : "")}
                  aria-label={"Question " + (index + 1) + (answered ? ", answered" : ", unanswered") + (marked ? ", flagged" : "")}
                  onClick={() => jump(index)}>{index + 1}</button>
              );
            })}
          </nav>
          <div className="legend">
            <Status tone="good">{answeredCount} answered</Status>
            <Status>{remaining} unanswered</Status>
            <Status tone="wait">{flagged} for review</Status>
          </div>
          <button className="text-link" onClick={() => jump(current, !showAll)}>
            {showAll ? "One question at a time" : "Show all questions"}
          </button>
          {!showAll && current === questions.length - 1 ? null : submit}
        </aside>
        <section className="question-area">
          {(showAll ? questions : [activeQuestion]).map((q, index) => (
            <QuestionCard key={q._id} question={q} index={showAll ? index : current} count={questions.length}
              selected={answers[q._id]} disabled={locked} flagged={!!flags[q._id]}
              onFlag={() => toggleFlag(q._id)}
              handleAnswer={(id, option) => draft.current?.choose(id, option)}
            />
          ))}
          <div className="between step-buttons">
            {!showAll && <button className="secondary-button" onClick={() => jump(current - 1)} disabled={!current}>
              <Icon name="prev" size={16} /> Previous
            </button>}
            {!showAll && current < questions.length - 1 ?
              <button className="primary-button" onClick={() => jump(current + 1)}>Next question <Icon name="next" size={16} /></button>
              : <div className="actions">
                {nextUnanswered !== -1 && <button className="quiet-button" onClick={() => jump(nextUnanswered)}>Review unanswered</button>}
                {submit}
              </div>}
          </div>
        </section>
      </main>
    </>
  );
}

export default ExamPage;
