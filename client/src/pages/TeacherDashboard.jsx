import { Dialog, Message, Search, Status, Tabs } from "../components/Records";
import ExamTable from "../components/ExamTable";
import Icon from "../components/Icon";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { socket } from "../socket";

const TeacherDashboard = () => {
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [liveActivities, setLiveActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [workspaceCode, setWorkspaceCode] = useState(user?.workspaceCode || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [publishFilter, setPublishFilter] = useState("all");
  const [retakeFilter, setRetakeFilter] = useState("all");
  const [attemptFilter, setAttemptFilter] = useState("all");

  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [connected, setConnected] = useState(socket.connected);

  function open(type, exam) {
    setActionError("");
    setDialog({ type, exam });
  }

  async function saveAction(event) {
    event.preventDefault();
    if (busy) return;
    const { type, exam } = dialog;
    const data = new FormData(event.currentTarget);
    const url = "/exams/" + exam._id;
    setBusy(true);
    setActionError("");
    try {
      if (type === "Retake settings") {
        const allowRetakes = data.has("allowRetakes");
        const maxAttempts = allowRetakes ? Number(data.get("maxAttempts")) : 1;
        const response = await API.patch(url + "/retake-settings", { allowRetakes, maxAttempts });
        setExams(current => current.map(item => item._id === exam._id
          ? { ...item, ...response.data.exam, attemptsCount: item.attemptsCount } : item));
        setFeedback("Retake settings updated for “" + exam.title + "”.");
      } else {
        const archive = type === "Archive exam";
        if (archive) await API.patch(url + "/archive");
        else await API.delete(url);
        setExams(current => current.filter(item => item._id !== exam._id));
        setFeedback("“" + exam.title + "” " + (archive ? "archived." : "deleted."));
      }
      setDialog(null);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not save this change. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const published = exams.filter(exam => exam.isPublished).length;
  const total = exams.reduce((sum, exam) => sum + Number(exam.attemptsCount || 0), 0);

  const formatActivityTime = (value) => {
    if (!value) {
      return "Just now";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Just now";
    }

    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    const fetchTeacherExams = async () => {
      if (!user?.id) {
        setLoading(false);
        setErrorMessage("Please log in again to access your exams.");
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");
        if (user?.role === "teacher") {
          const workspaceResponse = await API.get("/exams/workspace/code");
          setWorkspaceCode(workspaceResponse.data.workspaceCode || "");
        } else {
          setWorkspaceCode("");
        }

        const examsResponse = await API.get(`/exams/teacher/${user.id}`);
        setExams(examsResponse.data);
      } catch (error) {
        const message = error.response?.data?.message;

        if (message === "Exams Not Found") {
          setExams([]);
        } else {
          setErrorMessage(message || "Unable to load your created exams.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchTeacherExams();
  }, [user?.id, user?.role, reload]);

  useEffect(() => {
    if (!user?.id || (user.role !== "teacher" && user.role !== "org_admin")) {
      return undefined;
    }

    let pending = [];
    let repaint;
    const addLiveActivity = activity => {
      pending = [activity, ...pending].slice(0, 6);
      if (repaint) return;
      repaint = window.setTimeout(() => {
        const batch = pending;
        pending = [];
        repaint = undefined;
        setLiveActivities(current => [...batch, ...current].slice(0, 6));
      }, 150);
    };
    const handleDisconnect = () => setConnected(false);
    const handleConnect = () => {
      setConnected(true);
      socket.emit("join-teacher-room", user.id);
    };

    const handleStudentStartedExam = (payload) => {
      addLiveActivity({
        id: `${payload.attemptId}-started`,
        type: "started",
        title: `${payload.studentName} started ${payload.examTitle}`,
        detail: `Attempt ${payload.attemptNumber}`,
        time: payload.startedAt,
      });
    };

    const handleStudentSubmittedExam = (payload) => {
      addLiveActivity({
        id: `${payload.attemptId}-submitted`,
        type: "submitted",
        title: `${payload.studentName} submitted ${payload.examTitle}`,
        detail: `Score: ${payload.score}`,
        time: payload.submittedAt,
      });
    };

    if (!socket.connected) {
      socket.connect();
    } else {
      socket.emit("join-teacher-room", user.id);
    }

    socket.on("disconnect", handleDisconnect);
    socket.on("connect", handleConnect);
    socket.on("student-started-exam", handleStudentStartedExam);
    socket.on("student-submitted-exam", handleStudentSubmittedExam);

    return () => {
      window.clearTimeout(repaint);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect", handleConnect);
      socket.off("student-started-exam", handleStudentStartedExam);
      socket.off("student-submitted-exam", handleStudentSubmittedExam);
      socket.disconnect();
    };
  }, [user?.id, user?.role]);

  const filteredExams = useMemo(() => {
    const normalizedSearchQuery = searchQuery.trim().toLowerCase();

    return exams.filter((exam) => {
      const title = exam.title?.toLowerCase() || "";
      const code = exam.examCode?.toLowerCase() || "";
      const matchesSearch = normalizedSearchQuery
        ? title.includes(normalizedSearchQuery) ||
          code.includes(normalizedSearchQuery)
        : true;

      if (!matchesSearch) {
        return false;
      }

      if (publishFilter === "published" && !exam.isPublished) {
        return false;
      }

      if (publishFilter === "draft" && exam.isPublished) {
        return false;
      }

      if (retakeFilter === "retakes" && !exam.allowRetakes) {
        return false;
      }

      if (retakeFilter === "single" && exam.allowRetakes) {
        return false;
      }

      const attemptsCount = Number(exam.attemptsCount) || 0;
      if (attemptFilter === "withAttempts" && attemptsCount === 0) {
        return false;
      }

      if (attemptFilter === "noAttempts" && attemptsCount > 0) {
        return false;
      }

      return true;
    });
  }, [attemptFilter, exams, publishFilter, retakeFilter, searchQuery]);

  const handleCopyWorkspaceCode = async () => {
    if (!workspaceCode) {
      return;
    }

    try {
      await navigator.clipboard.writeText(workspaceCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback("Copy your workspace code manually: " + workspaceCode);
    }
  };

  const chosen = dialog?.exam;
  const type = dialog?.type;
  const archive = type === "Archive exam";
  const retakes = type === "Retake settings";
  return (
    <>
      <header className="page-heading">
        <div>
          <h1>Exams</h1>
          {user.role === "teacher" && workspaceCode && (
            <button className="code-copy" title="Copy the code to share with students"
              onClick={handleCopyWorkspaceCode} aria-label={"Copy workspace code " + workspaceCode}>
              Workspace code <code>{workspaceCode}</code>
              <Icon name={copied ? "check" : "copy"} size={15} />
              <span role="status">{copied && "Copied"}</span>
            </button>
          )}
        </div>
        <div className="actions">
          <button className="secondary-button" onClick={() => open("Live activity")}>
            <Icon name="activity" size={17} /> Activity
          </button>
          <Link to="/exams" className="primary-button"><Icon name="plus" size={18} /> Create exam</Link>
        </div>
      </header>
      {feedback && <div className="notice between" role="status">{feedback}
        <button aria-label="Dismiss" onClick={() => setFeedback("")}><Icon name="close" size={17} /></button>
      </div>}
      {loading ? <Message title="Loading exams…" /> : errorMessage ?
        <Message error title="Couldn’t load exams">
          <p>{errorMessage}</p><button className="secondary-button" onClick={() => setReload(reload + 1)}>Try again</button>
        </Message> : !exams.length ?
        <Message title="Create your first exam">
          <p>Start with a title, time limit and marks. Your draft stays private until you publish it.</p>
          <Link to="/exams" className="primary-button">Create exam</Link>
        </Message> : (
        <>
          <Tabs label="Publication status" value={publishFilter} onChange={setPublishFilter}
            options={[["all", "All exams", exams.length], ["published", "Published", published], ["draft", "Drafts", exams.length - published]]} />
          <div className="filters">
            <Search value={searchQuery} onChange={setSearchQuery} />
            <div className="actions">
              <select className="filter-select" aria-label="Retake policy" value={retakeFilter} onChange={event => setRetakeFilter(event.target.value)}>
                <option value="all">All retake policies</option>
                <option value="single">Single attempt</option>
                <option value="retakes">Retakes allowed</option>
              </select>
              <select className="filter-select" aria-label="Attempt activity" value={attemptFilter} onChange={event => setAttemptFilter(event.target.value)}>
                <option value="all">All activity</option>
                <option value="withAttempts">With attempts</option>
                <option value="noAttempts">No attempts</option>
              </select>
            </div>
          </div>
          {filteredExams.length ? (
            <ExamTable exams={filteredExams} reset={JSON.stringify([searchQuery, publishFilter, retakeFilter, attemptFilter])}
              status={exam => exam.isPublished ? <Status tone="good">Published</Status> : <Status>Draft</Status>}
              attempts={exam => <>{exam.attemptsCount || 0}<small className="row-hint">{exam.allowRetakes ? exam.maxAttempts + " per student" : "Single attempt"}</small></>}
              actions={exam => (
                <>
                  <Link className="quiet-button" to={"/teacher-results/" + exam._id} state={{ examTitle: exam.title }}>Results</Link>
                  <Link className="secondary-button" to="/add-questions" state={{ examId: exam._id }}>Questions</Link>
                  <button className="icon-button" aria-label={"More actions for " + exam.title} onClick={() => open("Exam settings", exam)}>
                    <Icon name="more" />
                  </button>
                </>
              )}
            />
          ) : (
            <Message title="No matching exams">
              <button className="secondary-button" onClick={() => {
                setSearchQuery(""); setPublishFilter("all"); setRetakeFilter("all"); setAttemptFilter("all");
              }}>Clear filters</button>
            </Message>
          )}
        </>
      )}
      {dialog && (
        <Dialog title={type} onClose={() => setDialog(null)} busy={busy}>
          {chosen && <p><strong>{chosen.title}</strong> · {chosen.examCode}</p>}
          {type === "Live activity" ? (
            <>
              <Status tone={connected ? "good" : "wait"}>{connected ? "Connected" : "Connecting…"}</Status>
              <p className="help">{total} recorded attempts when this page opened. Showing the latest six events since you connected.</p>
              {!liveActivities.length && <p>Waiting for students to start or submit an exam.</p>}
              <ul className="activity-list">
                {liveActivities.map(item => (
                  <li key={item.id}>
                    <b>{item.title}</b>
                    <small>{item.detail} · {formatActivityTime(item.time)}</small>
                  </li>
                ))}
              </ul>
            </>
          ) : type === "Exam settings" ? (
            <>
              <div className="action-list">
                <Link to={"/teacher/exams/" + chosen._id + "/edit"}><Icon name="edit" size={18} /> Edit exam</Link>
                <button onClick={() => open("Retake settings", chosen)}><Icon name="history" size={18} />Retake settings</button>
                <button onClick={() => open("Archive exam", chosen)}><Icon name="archive" size={18} />Archive exam</button>
                <button disabled={chosen.attemptsCount > 0} onClick={() => open("Delete exam", chosen)}><Icon name="trash" size={18} />Delete exam</button>
              </div>
              {chosen.attemptsCount > 0 && <p className="help">Exams with attempts can only be archived.</p>}
            </>
          ) : (
            <form onSubmit={saveAction}>
              {retakes ? <Retakes exam={chosen} /> :
                <p>{archive ? "Students will lose access. You can restore the exam from Archive." : "This permanently deletes the exam and its questions."}</p>}
              {actionError && <p role="alert" className="error mt-4">{actionError}</p>}
              <div className="confirm-actions">
                <button type="button" className="secondary-button" disabled={busy} onClick={() => setDialog(null)}>Cancel</button>
                <button className={retakes || archive ? "primary-button" : "danger-button"} disabled={busy}>
                  {busy ? "Saving…" : retakes ? "Save changes" : type}
                </button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
};

function Retakes({ exam }) {
  const [enabled, setEnabled] = useState(Boolean(exam.allowRetakes));
  return (
    <div className="form-grid">
      <label className="check">
        <input type="checkbox" checked={enabled} name="allowRetakes" onChange={e => setEnabled(e.target.checked)} />
        Allow retakes
      </label>
      {enabled && <label>Maximum attempts per student
        <input className="form-input mt-2" type="number" min="1" name="maxAttempts" required defaultValue={exam.maxAttempts || 1} />
      </label>}
    </div>
  );
}

export default TeacherDashboard;
