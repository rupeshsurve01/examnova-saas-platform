import Icon from "../components/Icon";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { socket } from "../socket";

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [liveActivities, setLiveActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [editingRetakeExamId, setEditingRetakeExamId] = useState(null);
  const [retakeForm, setRetakeForm] = useState({
    allowRetakes: false,
    maxAttempts: "1",
  });
  const [savingRetakeId, setSavingRetakeId] = useState(null);
  const [processingExamActionId, setProcessingExamActionId] = useState(null);
  const [workspaceCode, setWorkspaceCode] = useState(user?.workspaceCode || "");
  const [openActionsExamId, setOpenActionsExamId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [publishFilter, setPublishFilter] = useState("all");
  const [retakeFilter, setRetakeFilter] = useState("all");
  const [attemptFilter, setAttemptFilter] = useState("all");

  useEffect(() => {
    if (!openActionsExamId) return;
    const dismiss = event => {
      if (!event.target.closest(".teacher-card-menu-wrap")) setOpenActionsExamId(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [openActionsExamId]);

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
  }, [user?.id, user?.role]);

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
    const handleConnect = () => {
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

    socket.on("connect", handleConnect);
    socket.on("student-started-exam", handleStudentStartedExam);
    socket.on("student-submitted-exam", handleStudentSubmittedExam);

    return () => {
      window.clearTimeout(repaint);
      socket.off("connect", handleConnect);
      socket.off("student-started-exam", handleStudentStartedExam);
      socket.off("student-submitted-exam", handleStudentSubmittedExam);
      socket.disconnect();
    };
  }, [user?.id, user?.role]);

  const handleCreateExam = () => {
    navigate("/exams");
  };

  const handleViewExam = (examId) => {
    navigate("/add-questions", { state: { examId } });
  };

  const handleViewResults = (examId) => {
    navigate(`/teacher-results/${examId}`);
  };

  const handleEditExam = (examId) => {
    navigate(`/teacher/exams/${examId}/edit`);
  };

  const handleOpenRetakeSettings = (exam) => {
    setEditingRetakeExamId(exam._id);
    setOpenActionsExamId(null);
    setRetakeForm({
      allowRetakes: Boolean(exam.allowRetakes),
      maxAttempts: String(exam.maxAttempts || 1),
    });
  };

  const handleCancelRetakeSettings = () => {
    setEditingRetakeExamId(null);
    setRetakeForm({
      allowRetakes: false,
      maxAttempts: "1",
    });
  };

  const handleSaveRetakeSettings = async (examId) => {
    const nextMaxAttempts = retakeForm.allowRetakes
      ? Number(retakeForm.maxAttempts)
      : 1;

    if (
      Number.isNaN(nextMaxAttempts) ||
      !Number.isInteger(nextMaxAttempts) ||
      nextMaxAttempts <= 0
    ) {
      alert("Maximum attempts must be a positive whole number.");
      return;
    }

    try {
      setSavingRetakeId(examId);
      const response = await API.patch(`/exams/${examId}/retake-settings`, {
        allowRetakes: retakeForm.allowRetakes,
        maxAttempts: nextMaxAttempts,
      });

      setExams((currentExams) =>
        currentExams.map((exam) =>
          exam._id === examId ? response.data.exam : exam,
        ),
      );
      handleCancelRetakeSettings();
    } catch (error) {
      alert(
        error.response?.data?.message || "Unable to update retake settings.",
      );
    } finally {
      setSavingRetakeId(null);
    }
  };

  const handleArchiveExam = async (exam) => {
    setOpenActionsExamId(null);
    const confirmed = window.confirm(
      `Archive "${exam.title}"? This will remove it from active teacher and student views.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingExamActionId(exam._id);
      await API.patch(`/exams/${exam._id}/archive`);
      setExams((currentExams) =>
        currentExams.filter((currentExam) => currentExam._id !== exam._id),
      );
    } catch (error) {
      alert(error.response?.data?.message || "Unable to archive this exam.");
    } finally {
      setProcessingExamActionId(null);
    }
  };

  const handleDeleteExam = async (exam) => {
    setOpenActionsExamId(null);
    const confirmed = window.confirm(
      `Delete "${exam.title}" permanently? This can only be done when there are no recorded attempts.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      setProcessingExamActionId(exam._id);
      await API.delete(`/exams/${exam._id}`);
      setExams((currentExams) =>
        currentExams.filter((currentExam) => currentExam._id !== exam._id),
      );
    } catch (error) {
      alert(error.response?.data?.message || "Unable to delete this exam.");
    } finally {
      setProcessingExamActionId(null);
    }
  };

  const [copied, setCopied] = useState(false);
  const published = exams.filter(exam => exam.isPublished).length;
  const metrics = [
    ["Total exams", exams.length, "exam"],
    ["Published", published, "check"],
    ["Drafts", exams.length - published, "bank"],
    ["Attempts", exams.reduce((sum, exam) => sum + Number(exam.attemptsCount || 0), 0), "chart"],
  ];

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
      alert(`Your workspace code is ${workspaceCode}`);
    }
  };

  return (
    <div className="teacher-page-shell">
      <header className="workspace-title">
        <div>
          <h1 className="page-title">Teacher dashboard</h1>
          <p className="page-subtitle">Manage exams and review student activity.</p>
        </div>
        <button onClick={handleCreateExam} className="primary-button with-icon">
          <Icon name="plus" /> Create exam
        </button>
      </header>

      <div className="overview-grid">
        {metrics.map(([label, value, icon]) => (
          <div key={label} className="panel metric">
            <span className="tile"><Icon name={icon} size={22} /></span>
            <div>
              <p className="stat-label">{label}</p>
              <p className="stat-value">{loading || errorMessage ? "–" : value}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="dashboard-tools">
        {user?.role === "teacher" &&
          <section className="invite">
            <h2 className="section-title">Workspace code</h2>
            <p>Share this code with your students.</p>
            <button type="button" disabled={!workspaceCode}
              aria-label={copied ? "Copied" : "Copy workspace code " + workspaceCode}
              onClick={handleCopyWorkspaceCode}>
              <span aria-live="polite">{copied ? "Copied!" : workspaceCode || "Unavailable"}</span>
              <Icon name={copied ? "check" : "copy"} size={18} />
            </button>
          </section>
        }
        <section className="panel activity-feed">
          <div className="teacher-live-activity-header">
            <h2 className="section-title with-icon"><Icon name="activity" /> Live activity</h2>
            {exams.length > 0 &&
              <select aria-label="View exam results" className="form-input" value=""
                onChange={event => handleViewResults(event.target.value)}>
                <option value="" disabled>View results</option>
                {exams.map(exam => <option key={exam._id} value={exam._id}>{exam.title} · {exam.examCode}</option>)}
              </select>
            }
          </div>
          {liveActivities.length === 0 ? (
            <div className="teacher-live-activity-empty">
              <p className="section-subtitle">
                Waiting for students to start or submit an exam.
              </p>
            </div>
          ) : (
            <div className="teacher-live-activity-list">
              {liveActivities.map((activity) => (
                <article
                  key={activity.id}
                  className={`teacher-live-activity-item teacher-live-activity-item-${activity.type}`}
                >
                  <div>
                    <p className="teacher-live-activity-title">{activity.title}</p>
                    <p className="teacher-live-activity-detail">{activity.detail}</p>
                  </div>
                  <time className="teacher-live-activity-time">
                    {formatActivityTime(activity.time)}
                  </time>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="teacher-page-section">
        {!loading && exams.length > 0 ? (
          <div className="exam-filters">
            <h2 className="section-title">Your exams ({filteredExams.length})</h2>
            <div className="teacher-dashboard-toolbar">
              <div className="teacher-dashboard-toolbar-group teacher-dashboard-toolbar-search">
                <label className="field-label" htmlFor="teacher-exam-search">
                  Search Exams
                </label>
                <Icon name="search" size={18} />
                <input
                  id="teacher-exam-search"
                  type="text"
                  className="form-input"
                  placeholder="Search title or code"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>

              <div className="teacher-dashboard-toolbar-group">
                <label className="field-label" htmlFor="teacher-publish-filter">
                  Publish Status
                </label>
                <select
                  id="teacher-publish-filter"
                  className="form-input"
                  value={publishFilter}
                  onChange={(event) => setPublishFilter(event.target.value)}
                >
                  <option value="all">All</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>

              <div className="teacher-dashboard-toolbar-group">
                <label className="field-label" htmlFor="teacher-retake-filter">
                  Retake Mode
                </label>
                <select
                  id="teacher-retake-filter"
                  className="form-input"
                  value={retakeFilter}
                  onChange={(event) => setRetakeFilter(event.target.value)}
                >
                  <option value="all">All</option>
                  <option value="retakes">Retakes Enabled</option>
                  <option value="single">Single Attempt</option>
                </select>
              </div>

              <div className="teacher-dashboard-toolbar-group">
                <label className="field-label" htmlFor="teacher-attempt-filter">
                  Attempt Activity
                </label>
                <select
                  id="teacher-attempt-filter"
                  className="form-input"
                  value={attemptFilter}
                  onChange={(event) => setAttemptFilter(event.target.value)}
                >
                  <option value="all">All</option>
                  <option value="withAttempts">With Attempts</option>
                  <option value="noAttempts">No Attempts</option>
                </select>
              </div>
            </div>


          </div>
        ) : null}

        {errorMessage ? (
          <div className="panel teacher-empty-state p-8 text-center">
            <h2 className="section-title">Unable to load exams</h2>
            <p className="section-subtitle">{errorMessage}</p>
          </div>
        ) : loading ? (
          <div className="panel teacher-empty-state p-8 text-center">
            <h2 className="section-title">Loading your workspace</h2>
            <p className="section-subtitle">
              Fetching the exams you have created for your classes.
            </p>
          </div>
        ) : exams.length === 0 ? (
          <div className="panel teacher-empty-state p-8 text-center">
            <h2 className="section-title">No exams created yet</h2>
            <p className="section-subtitle">
              Start by creating your first exam and then add questions from
              the next screen.
            </p>
            <button
              onClick={handleCreateExam}
              className="primary-button teacher-empty-action"
            >
              Create Your First Exam
            </button>
          </div>
        ) : filteredExams.length === 0 ? (
          <div className="panel teacher-empty-state p-8 text-center">
            <h2 className="section-title">No matching exams</h2>
            <p className="section-subtitle">
              Try changing your search or filters.
            </p>
            <button className="secondary-button mt-4" onClick={() => {
              setSearchQuery("");
              setPublishFilter("all");
              setRetakeFilter("all");
              setAttemptFilter("all");
            }}>Clear filters</button>
          </div>
        ) : (
          <div className="exam-grid">
            {filteredExams.map((exam) => (
              <article key={exam._id} className="exam-card teacher-exam-card">
                <div className="teacher-card-top">
                  <div>
                    <span className={exam.isPublished ? "status-chip published" : "status-chip draft"}>
                      {exam.isPublished ? "Published" : "Draft"}
                    </span>
                    <h3 className="section-title">{exam.title}</h3>
                    <p className="section-subtitle">
                      {exam.description || "No description provided yet."}
                    </p>
                  </div>
                  <span className="teacher-code-pill">
                    {exam.examCode || "No code"}
                  </span>
                </div>

                <div className="exam-card-meta mt-5 space-y-1 border-t border-[var(--border)] pt-4">
                  <div className="meta-row">
                    <span>Duration</span>
                    <strong>{exam.duration} minutes</strong>
                  </div>
                  <div className="meta-row">
                    <span>Total Marks</span>
                    <strong>{exam.totalMarks}</strong>
                  </div>

                  <div className="meta-row">
                    <span>Retake Policy</span>
                    <strong>
                      {exam.allowRetakes
                        ? `${exam.maxAttempts || 1} attempts allowed`
                        : "Single attempt only"}
                    </strong>
                  </div>
                  <div className="meta-row">
                    <span>Recorded Attempts</span>
                    <strong>{exam.attemptsCount || 0}</strong>
                  </div>
                </div>

                {editingRetakeExamId === exam._id ? (
                  <div className="teacher-retake-editor">
                    <div className="teacher-retake-editor-header">
                      <div>
                        <h3 className="section-title">Retake settings</h3>
                        <p className="section-subtitle">
                          Update whether students can retry this exam later.
                        </p>
                      </div>
                    </div>

                    <label className="teacher-retake-toggle">
                      <input
                        type="checkbox"
                        checked={retakeForm.allowRetakes}
                        onChange={(event) =>
                          setRetakeForm((current) => ({
                            ...current,
                            allowRetakes: event.target.checked,
                            maxAttempts: event.target.checked
                              ? current.maxAttempts || "2"
                              : "1",
                          }))
                        }
                        disabled={savingRetakeId === exam._id}
                      />
                      <span>Allow retakes for this exam</span>
                    </label>

                    <div className="teacher-retake-field">
                      <label className="field-label" htmlFor={`max-${exam._id}`}>
                        Maximum Attempts
                      </label>
                      <input
                        id={`max-${exam._id}`}
                        type="number"
                        min="1"
                        className="form-input"
                        value={retakeForm.maxAttempts}
                        onChange={(event) =>
                          setRetakeForm((current) => ({
                            ...current,
                            maxAttempts: event.target.value,
                          }))
                        }
                        disabled={
                          savingRetakeId === exam._id || !retakeForm.allowRetakes
                        }
                      />
                    </div>

                    <div className="teacher-retake-actions">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => handleSaveRetakeSettings(exam._id)}
                        disabled={savingRetakeId === exam._id}
                      >
                        {savingRetakeId === exam._id
                          ? "Saving..."
                          : "Save Retake Settings"}
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={handleCancelRetakeSettings}
                        disabled={savingRetakeId === exam._id}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="teacher-card-actions">
                  <button
                    onClick={() => handleViewExam(exam._id)}
                    className="primary-button"
                    disabled={processingExamActionId === exam._id}
                  >
                    Manage questions
                  </button>

                  <button
                    onClick={() => handleViewResults(exam._id)}
                    className="secondary-button"
                    disabled={processingExamActionId === exam._id}
                  >
                    View results
                  </button>
                </div>

                <div className="teacher-card-menu-wrap"
                  onKeyDown={event => {
                    if (event.key === "Escape") {
                      setOpenActionsExamId(null);
                      event.currentTarget.querySelector("button").focus();
                    }
                  }}
                >
                  <button
                    type="button"
                    className="teacher-card-menu-trigger" aria-expanded={openActionsExamId === exam._id} aria-label={`More actions for ${exam.title}`}
                    onClick={() =>
                      setOpenActionsExamId((current) =>
                        current === exam._id ? null : exam._id,
                      )
                    }
                    disabled={processingExamActionId === exam._id}
                  >
                    More actions
                  </button>

                  {openActionsExamId === exam._id ? (
                    <div className="teacher-card-menu">
                      <button
                        type="button"
                        onClick={() => handleEditExam(exam._id)}
                        className="teacher-card-menu-item"
                        disabled={processingExamActionId === exam._id}
                      >
                        Edit exam
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRetakeSettings(exam)}
                        className="teacher-card-menu-item"
                        disabled={processingExamActionId === exam._id}
                      >
                        Retake settings
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveExam(exam)}
                        className="teacher-card-menu-item teacher-card-menu-item-warning"
                        disabled={processingExamActionId === exam._id}
                      >
                        {processingExamActionId === exam._id
                          ? "Processing..."
                          : "Archive exam"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(exam)}
                        className="teacher-card-menu-item teacher-card-menu-item-danger"
                        disabled={
                          processingExamActionId === exam._id ||
                          Number(exam.attemptsCount) > 0
                        }
                        title={
                          Number(exam.attemptsCount) > 0
                            ? "Exams with recorded attempts must be archived instead of deleted."
                            : "Delete this exam permanently"
                        }
                      >
                        Delete exam
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default TeacherDashboard;
