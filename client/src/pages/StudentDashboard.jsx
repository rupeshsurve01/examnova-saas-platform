import { Dialog, Message, Search, Status, Tabs } from "../components/Records";
import ExamTable from "../components/ExamTable";
import ConfirmAction from "../components/ConfirmAction";
import Icon from "../components/Icon";
import { useCallback, useEffect, useState } from "react";
import API from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function StudentDashboard() {
  const [exams, setExams] = useState([]);
  const DEMO_WORKSPACE_CODE = import.meta.env.VITE_DEMO_WORKSPACE_CODE;
  const [workspaceCode, setWorkspaceCode] = useState("");
  const [joiningWorkspace, setJoiningWorkspace] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [workspaceError, setWorkspaceError] = useState("");
  const [startingId, setStartingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [joining, setJoining] = useState(false);
  const [startError, setStartError] = useState("");
  const [filter, setFilter] = useState("all");
  const visibleExams = exams.filter(exam => {
    if (filter === "active" && !exam.hasActiveAttempt) return false;
    if (filter === "ready" && (exam.hasActiveAttempt || exam.attemptsRemaining === 0)) return false;
    return [exam.title, exam.examCode].some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));
  }).sort((a,b) => Number(b.hasActiveAttempt) - Number(a.hasActiveAttempt));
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

  const startExam = async (examId, resume = false) => {
    if (startingId) return;
    setStartError("");
    setStartingId(examId);
    try {
      if (!user?.id) {
        setStartError("Please login again to start the exam.");
        logout();
        navigate("/");
        return;
      }

      if (resume) {
        navigate(await getAttemptRouteForExam(examId));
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
          setStartError(
            attemptError.response?.data?.message ||
              attemptError.message ||
              "This exam attempt is no longer available.",
          );
        }
        return;
      }
      setStartError(resume ? error.response?.data?.message || error.message : message);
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

      setJoining(false);
      setFilter("all");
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

  const activeCount = exams.filter(exam => exam.hasActiveAttempt).length;
  const availableCount = exams.filter(exam => !exam.hasActiveAttempt && exam.attemptsRemaining !== 0).length;
  const join = (
    <form className="form-grid" onSubmit={handleJoinWorkspace}>
      <div>
        <label className="field-label" htmlFor="workspace-code">Workspace code</label>
        <input id="workspace-code" className="form-input" placeholder="TCH-XXXXX" required
          value={workspaceCode} onChange={event => {
            setWorkspaceCode(event.target.value.toUpperCase());
            setWorkspaceError("");
          }} disabled={joiningWorkspace} />
        <p className="help">Use the code shared by your teacher.</p>
      </div>
      {DEMO_WORKSPACE_CODE && <button className="text-link" type="button"
        onClick={() => setWorkspaceCode(DEMO_WORKSPACE_CODE)}>Use demo code</button>}
      {workspaceError && <p className="error" role="alert">{workspaceError}</p>}
      <button className="primary-button" disabled={joiningWorkspace}>
        {joiningWorkspace ? "Joining…" : "Join workspace"}
      </button>
    </form>
  );
  return (
    <>
      <header className="page-heading">
        <h1>My exams</h1>
        {exams.length > 0 && <button className="secondary-button" onClick={() => setJoining(true)}>
          <Icon name="plus" size={16} /> Join workspace
        </button>}
      </header>
      {joining && <Dialog title="Join a workspace" busy={joiningWorkspace} onClose={() => setJoining(false)}>{join}</Dialog>}
      {workspaceMessage && <p className="notice" role="status">{workspaceMessage}</p>}
      {startError && <p className="error" role="alert">{startError}</p>}
      {startingId && <p className="notice" role="status">Opening exam…</p>}
      {loading ? <Message title="Loading exams…" /> : loadError ? (
        <Message error title="Couldn’t load your exams">
          <button className="secondary-button" onClick={fetchExams}>Try again</button>
        </Message>
      ) : !exams.length ? (
        <div className="panel pad join-empty">
          <div><h2>No published exams yet</h2>
            <p className="help">Join a workspace to see your teacher’s exams. If you’ve already joined, exams will appear here when your teacher publishes them.</p>
          </div>
          {join}
        </div>
      ) : (
        <>
          <Tabs label="Exam availability" value={filter} onChange={setFilter} options={[
            ["all", "All exams", exams.length], ["active", "In progress", activeCount], ["ready", "Available", availableCount],
          ]}/>
          <div className="filters">
            <Search value={query} onChange={setQuery} />
            <Link className="text-link" to="/attempts">View past attempts <Icon name="arrow" size={16} /></Link>
          </div>
          {!visibleExams.length ? (
            <Message title="No exams match this view">
              <button className="secondary-button" onClick={() => { setQuery(""); setFilter("all"); }}>Show all exams</button>
            </Message>
          ) : (
            <ExamTable exams={visibleExams} reset={JSON.stringify([filter,query])}
              status={exam => exam.hasActiveAttempt ? <Status tone="wait">In progress</Status>
                : exam.attemptsRemaining === 0 ? <Status>No attempts left</Status> : <Status tone="good">Available</Status>}
              attempts={exam => (exam.usedAttempts || 0) + " of " + (exam.maxAttempts || 1) + " used"}
              actions={exam => exam.hasActiveAttempt ?
                <button className="primary-button" disabled={Boolean(startingId)} onClick={() => startExam(exam._id, true)}>
                  Resume <Icon name="arrow" size={16} />
                </button> : exam.attemptsRemaining === 0 ?
                <Link to="/attempts" state={{ examCode: exam.examCode }} className="secondary-button">View attempts</Link> :
                <ConfirmAction title={exam.title} action="Start exam" cancel="Go back"
                  disabled={Boolean(startingId)} onConfirm={() => startExam(exam._id)}>
                  <p className="pre-wrap">{exam.description}</p>
                  <p className="caution mt-4">Starting uses one attempt. The {exam.duration}-minute timer keeps running even if you leave this page.</p>
                </ConfirmAction>}
            />
          )}
        </>
      )}
    </>
  );
}

export default StudentDashboard;
