import ConfirmAction from "../components/ConfirmAction";
import Icon from "../components/Icon";
import { useCallback, useEffect, useState } from "react";
import API from "../services/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function StudentDashboard() {
  const [exams, setExams] = useState([]);
  const DEMO_WORKSPACE_CODE = "TCH-KYFVD";
  const [workspaceCode, setWorkspaceCode] = useState("");
  const [joiningWorkspace, setJoiningWorkspace] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [workspaceError, setWorkspaceError] = useState("");
  const [startingId, setStartingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const visibleExams = exams.filter(exam =>
    [exam.title, exam.examCode].some(value => value?.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const getAttemptRouteForExam = async (examId) => {
    const attemptResponse = await API.get(`/exams/${examId}/attempt`);
    const attempt = attemptResponse.data;
    const durationInMinutes = Number(attempt?.examId?.duration) || 0;
    const startedAt = attempt?.startedAt ? new Date(attempt.startedAt) : null;
    const endTime = startedAt
      ? startedAt.getTime() + durationInMinutes * 60 * 1000
      : null;

    if (attempt?.submittedAt) {
      return `/result/${attempt._id}`;
    }

    if (endTime && endTime <= Date.now()) {
      throw new Error("This exam attempt has already expired.");
    }

    return `/exam/${examId}`;
  };

  const startExam = async (examId) => {
    if (startingId) return;
    setStartingId(examId);
    try {
      if (!user?.id) {
        alert("Please login again to start the exam.");
        logout();
        navigate("/");
        return;
      }

      await API.post(`/exams/${examId}/start`);
      navigate(`/exam/${examId}`);
    } catch (error) {
      const message =
        error.response?.data?.message || "Unable to start the exam";

      if (message === "Exam already started") {
        try {
          const route = await getAttemptRouteForExam(examId);
          navigate(route);
        } catch (attemptError) {
          alert(
            attemptError.response?.data?.message ||
              attemptError.message ||
              "This exam attempt is no longer available.",
          );
        }
        return;
      }
      alert(message);
    } finally {
      setStartingId(null);
    }
  };

  const fetchExams = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await API.get("/exams");
      setExams(res.data);
    } catch (error) {
      const message = error.response?.data?.message;

      if (message === "Unauthorized") {
        logout();
        navigate("/");
        return;
      }

      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [logout, navigate]);

  const handleJoinWorkspace = async (event) => {
    event.preventDefault();

    const nextWorkspaceCode = workspaceCode.trim().toUpperCase();

    if (!nextWorkspaceCode) {
      setWorkspaceError("Enter the workspace code shared by your teacher.");
      setWorkspaceMessage("");
      return;
    }

    try {
      setJoiningWorkspace(true);
      setWorkspaceError("");
      setWorkspaceMessage("");
      const response = await API.post("/exams/workspace/join", {
        workspaceCode: nextWorkspaceCode,
      });

      setWorkspaceCode("");
      setQuery("");
      setWorkspaceMessage(
        `Joined ${response.data.teacher?.name || "teacher"}'s workspace.`,
      );
      await fetchExams();
    } catch (error) {
      const message = error.response?.data?.message;

      if (message === "Unauthorized") {
        logout();
        navigate("/");
        return;
      }

      setWorkspaceError(
        message || "Unable to join this workspace.",
      );
    } finally {
      setJoiningWorkspace(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);

  return (
    <div className="student-page-shell">
      <header className="workspace-title">
        <div>
          <h1 className="page-title">Welcome, {user?.name?.trim().split(/\s+/)[0] || "student"}!</h1>
          <p className="page-subtitle">Start a new exam or pick up where you left off.</p>
        </div>
        <button className="secondary-button with-icon" onClick={() => navigate("/attempts")}>
          <Icon name="history" size={18} /> View attempts
        </button>
      </header>
      <section className="join-panel">
        <div className="join-row">
          <div>
            <h2 className="section-title">Join a workspace</h2>
            <p>Enter your teacher’s code to access their exams.</p>
          </div>
          <form onSubmit={handleJoinWorkspace}>
            <input
              aria-label="Workspace code"
              className="form-input"
              placeholder="TCH-XXXXX"
              value={workspaceCode}
              onChange={event => {
                setWorkspaceCode(event.target.value.toUpperCase());
                setWorkspaceError("");
                setWorkspaceMessage("");
              }}
              disabled={joiningWorkspace}
            />
            <button className="primary-button" disabled={joiningWorkspace}>
              {joiningWorkspace ? "Joining…" : "Join workspace"}
            </button>
          </form>
        </div>
        <button className="demo-code" disabled={joiningWorkspace}
          onClick={() => {
            setWorkspaceCode(DEMO_WORKSPACE_CODE);
            setWorkspaceError("");
            setWorkspaceMessage("");
          }}>
          Use demo code {DEMO_WORKSPACE_CODE}
        </button>
          {workspaceMessage ? (
            <p role="status" className="student-exam-note student-exam-note-active">
              {workspaceMessage}
            </p>
          ) : null}

          {workspaceError ? (
            <p role="alert" className="student-exam-note student-exam-note-blocked">
              {workspaceError}
            </p>
          ) : null}
      </section>
      <section className="student-page-section">
        <div className="workspace-title">
          <h2 className="section-title">Available exams</h2>
          {exams.length > 0 && (
            <label className="exam-search">
              <Icon name="search" size={18} />
              <input type="search" className="form-input" placeholder="Search title or code"
                aria-label="Search exams" value={query} onChange={event => setQuery(event.target.value)} />
            </label>
          )}
        </div>
        {loading ? <p role="status">Loading exams…</p> : loadError ? (
          <div className="panel p-8 text-center">
            <p role="alert">We couldn’t load your exams.</p>
            <button className="secondary-button mt-4" onClick={fetchExams}>Try again</button>
          </div>
        ) : !visibleExams.length ? (
          <div className="panel p-8 text-center">
            <span className="tile mx-auto mb-4"><Icon name="exam" /></span>
            <h3 className="section-title">{exams.length ? "No matching exams" : "No exams yet"}</h3>
            {exams.length ? <button className="secondary-button mt-4" onClick={() => setQuery("")}>Clear search</button> :
              <p className="section-subtitle">Exams appear here once you join a workspace and your teacher publishes them.</p>}
          </div>
        ) : (
          <div className="exam-grid">
            {visibleExams.map(exam => (
              <article key={exam._id} className="exam-card student-exam-card">
                <div className="card-heading">
                  <span className="tile"><Icon name="exam" /></span>
                  <span className="teacher-code-pill">{exam.examCode || "N/A"}</span>
                </div>
                <h3 className="section-title">{exam.title}</h3>
                <p className="section-subtitle">{exam.description}</p>

                <div className="exam-card-meta mt-5">
                  <div className="meta-row">
                    <span>Duration</span>
                    <strong>{exam.duration} minutes</strong>
                  </div>
                  <div className="meta-row">
                    <span>Total Marks</span>
                    <strong>{exam.totalMarks}</strong>
                  </div>
                  <div className="meta-row">
                    <span>Attempts used</span>
                    <strong>{exam.usedAttempts || 0} of {exam.maxAttempts || 1}</strong>
                  </div>
                </div>

                {exam.hasActiveAttempt ? (
                  <p className="student-exam-note student-exam-note-active">
                    In progress · Resume your active attempt.
                  </p>
                ) : exam.attemptsRemaining === 0 ? (
                  <p className="student-exam-note student-exam-note-blocked">
                    No attempts remaining for this exam. Contact your teacher
                    if you need another try.
                  </p>
                ) : (
                  <p className="student-exam-note">
                    {exam.allowRetakes && exam.attemptsRemaining > 0
                      ? `${exam.attemptsRemaining} attempt${exam.attemptsRemaining === 1 ? '' : 's'} remaining.`
                      : "You have one chance to complete this exam."}
                  </p>
                )}

                {exam.hasActiveAttempt || exam.attemptsRemaining === 0 ? (
                  <button
                    onClick={() => startExam(exam._id)}
                    className="primary-button mt-6 w-full"
                    disabled={!exam.hasActiveAttempt || Boolean(startingId)}
                  >
                    {exam.hasActiveAttempt ? "Resume exam" : "No attempts left"}
                  </button>
                ) : (
                  <ConfirmAction title={exam.title} action="Start exam" cancel="Go back"
                    className="primary-button mt-6 w-full"
                    disabled={Boolean(startingId)} onConfirm={() => startExam(exam._id)}>
                    The {exam.duration}-minute timer starts immediately and keeps running
                    if you leave the page. Start this attempt now?
                  </ConfirmAction>
                )}
                {startingId === exam._id && <p role="status" className="section-subtitle">Opening exam…</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default StudentDashboard;
