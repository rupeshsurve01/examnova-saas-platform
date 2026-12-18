import { Message, Records, Search, Status, Tabs } from "../components/Records";
import { Review, Summary } from "../components/Review";
import Icon from "../components/Icon";
import { filterReport, formatDate, groupStudents, summarizeScores } from "../services/report";
import { Fragment, useMemo, useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation, useParams } from "react-router-dom";
import API from "../services/api";

const TeacherResults = () => {
  const { examId } = useParams();

  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [studentSortBy, setStudentSortBy] = useState("best");
  const [attemptFilter, setAttemptFilter] = useState("all");
  const [refreshingResults, setRefreshingResults] = useState(false);
  const [expandedAttemptId, setExpandedAttemptId] = useState(null);
  const [attemptReviews, setAttemptReviews] = useState({});
  const [reviewLoadingAttemptId, setReviewLoadingAttemptId] = useState(null);
  const [reviewErrors, setReviewErrors] = useState({});

  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const showFullReport = () => flushSync(() => setPrinting(true));
    const restoreScreen = () => setPrinting(false);
    window.addEventListener("beforeprint", showFullReport);
    window.addEventListener("afterprint", restoreScreen);
    return () => {
      window.removeEventListener("beforeprint", showFullReport);
      window.removeEventListener("afterprint", restoreScreen);
    };
  }, []);

  const handlePrintResults = () => {
    window.print();
  };

  const fetchResults = useCallback(
    async (refresh = false) => {
      try {
        if (refresh) {
          setRefreshingResults(true);
        }
        setErrorMessage("");
        const response = await API.get(`/exams/${examId}/attempts`);
        setAttempts(response.data || []);
        setAttemptReviews({});
        setExpandedAttemptId(null);
      } catch (error) {
        const message =
          error.response?.data?.message || "Unable to load results.";
        setErrorMessage(message);
      } finally {
        setLoading(false);
        setRefreshingResults(false);
      }
    },
    [examId],
  );

  const handleReviewAttempt = async (attemptId) => {
    if (expandedAttemptId === attemptId) {
      setExpandedAttemptId(null);
      return;
    }

    setExpandedAttemptId(attemptId);
    if (attemptReviews[attemptId]) {
      return;
    }

    setReviewLoadingAttemptId(attemptId);
    setReviewErrors((currentErrors) => {
      const remainingErrors = { ...currentErrors };
      delete remainingErrors[attemptId];
      return remainingErrors;
    });

    try {
      const response = await API.get(
        `/exams/${examId}/attempts/${attemptId}/review`,
      );
      setAttemptReviews((currentReviews) => ({
        ...currentReviews,
        [attemptId]: response.data,
      }));
    } catch (error) {
      setReviewErrors((currentErrors) => ({
        ...currentErrors,
        [attemptId]:
          error.response?.data?.message || "Unable to load this attempt review.",
      }));
    } finally {
      setReviewLoadingAttemptId(current => current === attemptId ? null : current);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const { state } = useLocation();
  const [section, setSection] = useState("attempts");
  const [charts, setCharts] = useState(false);
  const students = useMemo(() => groupStudents(attempts), [attempts]);
  const summary = useMemo(() => summarizeScores(attempts), [attempts]);
  const filtered = useMemo(() => filterReport(attempts, students, searchQuery, studentSortBy, attemptFilter),
    [attempts, students, searchQuery, studentSortBy, attemptFilter]);
  if (loading) return <Message title="Loading results…" />;
  if (errorMessage) return <Message error title="Couldn’t load results">
    <p>{errorMessage}</p>
    <button className="secondary-button" disabled={refreshingResults} onClick={() => fetchResults(true)}>Retry</button>
  </Message>;

  return (
    <>
      <Link className="breadcrumb no-print" to="/teacher"><Icon name="back" size={16} /> Exams</Link>
      <header className="page-heading">
        <div>
          <h1>{state?.examTitle || "Exam results"}</h1>
          <p className="page-subtitle">{state?.examTitle && "Results · "}Last submission {formatDate(summary.latest)}</p>
        </div>
        <div className="actions no-print">
          <button className="secondary-button" onClick={() => fetchResults(true)} disabled={refreshingResults}>
            <Icon name="refresh" size={16} />{refreshingResults ? "Refreshing…" : "Refresh"}
          </button>
          <button className="primary-button" disabled={!attempts.length} onClick={handlePrintResults}>
            <Icon name="print" size={16} />Print results
          </button>
        </div>
      </header>
      {!attempts.length ? <Message title="No attempts yet"><p>Refresh after students start the exam.</p></Message> : (
        <>
          <Summary items={[
            ["Students", students.length], ["Attempts", attempts.length], ["Submitted", summary.submitted],
            ["Highest score", summary.highest], ["Average score", summary.average],
          ]} />
          <div className="filters no-print">
            <Search value={searchQuery} onChange={setSearchQuery} label="Search by student name or email" />
            <div className="actions">
              {section === "students" ? (
                <select className="filter-select" value={studentSortBy} aria-label="Sort students" onChange={e => setStudentSortBy(e.target.value)}>
                  <option value="best">Best score</option><option value="average">Average score</option>
                  <option value="total">Most attempts</option><option value="latest">Latest submission</option>
                </select>
              ) : (
                <select className="filter-select" value={attemptFilter} aria-label="Filter attempts" onChange={e => setAttemptFilter(e.target.value)}>
                  <option value="all">All attempts</option><option value="submitted">Submitted</option>
                  <option value="pending">In progress</option><option value="latest">Latest submission per student</option>
                </select>
              )}
              <button className="secondary-button" aria-expanded={charts} onClick={() => setCharts(!charts)}>
                <Icon name="chart" size={16} />{charts ? "Hide charts" : "Show charts"}
              </button>
            </div>
          </div>
          {(charts || printing) && <Charts students={filtered.students} attempts={filtered.attempts} />}
          {!printing && <Tabs label="Results view" value={section} onChange={setSection}
            options={[["attempts", "Attempts", filtered.attempts.length], ["students", "Students", filtered.students.length]]} />}
          {printing && <h2>Attempts · {filtered.attempts.length} of {attempts.length}</h2>}
          {(printing || section === "attempts") && (!filtered.attempts.length ? <Message title="No matching attempts" /> :
            <Records key={JSON.stringify(["attempts", searchQuery, attemptFilter])} rows={filtered.attempts} label="Exam attempts" pageSize={50} printAll={printing}>
              {rows => (
                <table className="data-table">
                  <thead><tr><th>Student</th><th>Status</th><th>Attempt</th><th>Score</th><th>Submitted</th><th className="end no-print">Answers</th></tr></thead>
                  <tbody>
                    {rows.map(row => (
                      <Fragment key={row._id}>
                        <tr>
                          <td className="name-cell"><strong>{row.studentId?.name || "Unknown student"}</strong><small>{row.studentId?.email}</small></td>
                          <td className="status-cell">{row.submittedAt ? <Status tone="good">Submitted</Status> : <Status tone="wait">In progress</Status>}</td>
                          <td data-label="Attempt">{row.attemptNumber || 1}</td>
                          <td data-label="Score">{row.submittedAt ? row.score ?? 0 : "—"}</td>
                          <td data-label="Submitted">{formatDate(row.submittedAt)}</td>
                          <td className="action-cell no-print"><div className="actions">
                            <button className="secondary-button" disabled={!row.submittedAt} aria-expanded={expandedAttemptId === row._id}
                              onClick={() => handleReviewAttempt(row._id)}>
                              {expandedAttemptId === row._id ? "Close" : "Review"}
                            </button>
                          </div></td>
                        </tr>
                        {expandedAttemptId === row._id && (
                          <tr className="expanded"><td colSpan={6}>
                            {reviewLoadingAttemptId === row._id && <p role="status">Loading answers…</p>}
                            {reviewErrors[row._id] && <p className="error" role="alert">{reviewErrors[row._id]}</p>}
                            {attemptReviews[row._id] && (
                              <>
                                <h3>Attempt {row.attemptNumber || 1} · {row.score ?? 0} / {attemptReviews[row._id].totalMarks} marks</h3>
                                <Review questions={attemptReviews[row._id].reviewQuestions || []} teacher />
                              </>
                            )}
                          </td></tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              )}
            </Records>
          )}
          {printing && <h2>Students · {filtered.students.length} of {students.length}</h2>}
          {(printing || section === "students") && (!filtered.students.length ? <Message title="No matching students" /> :
            <Records key={JSON.stringify(["students", searchQuery, studentSortBy])} rows={filtered.students} label="Student summary" pageSize={50} printAll={printing}>
              {rows => (
                <table className="data-table">
                  <thead><tr><th>Student</th><th>Attempts</th><th>Best</th><th>Average</th><th>Latest score</th><th>Last submission</th></tr></thead>
                  <tbody>
                    {rows.map(row => (
                      <tr key={row.id}>
                        <td className="name-cell"><strong>{row.name}</strong><small>{row.email}</small></td>
                        <td data-label="Attempts">{row.total}</td>
                        <td data-label="Best">{row.best ?? "—"}</td>
                        <td data-label="Average">{row.average?.toFixed(1) ?? "—"}</td>
                        <td data-label="Latest score">{row.latest?.score ?? "—"}</td>
                        <td data-label="Last submission">{formatDate(row.latest?.submittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Records>
          )}
        </>
      )}
    </>
  );
};

function Charts({ students, attempts }) {
  const buckets = ["0–25", "26–50", "51–75", "76–100", "Over 100"].map(label => ({ label, count: 0 }));
  for (const attempt of attempts) {
    if (!attempt.submittedAt) continue;
    const value = Number(attempt.score) || 0;
    const bucket = value > 100 ? 4 : Math.max(0, Math.ceil(value / 25) - 1);
    buckets[bucket].count++;
  }
  const leaders = [...students].sort((a, b) => b.total - a.total).slice(0, 6)
    .map(student => ({ label: student.name, count: student.total }));
  return <section className="charts">
    <Bars title="Submitted scores by marks" rows={buckets} />
    <Bars title="Most attempts by student" rows={leaders} />
  </section>;
}

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return (
    <div className="panel pad">
      <h2>{title}</h2>
      {rows.map(({ label, count }, index) => (
        <div className="bar" key={index}>
          <span title={label}>{label}</span>
          <div><i style={{ width: (count / max) * 100 + "%" }} /></div>
          <b>{count}</b>
        </div>
      ))}
    </div>
  );
}

export default TeacherResults;
