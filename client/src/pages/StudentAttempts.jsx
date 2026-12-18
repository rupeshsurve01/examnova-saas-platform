import { Records, Search, Status, Message } from "../components/Records";
import { Summary } from "../components/Review";
import { formatDate, summarizeScores } from "../services/report";
import { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Link, useLocation } from "react-router-dom";

const StudentAttempts = () => {
  const { user } = useAuth();
  const { state } = useLocation();
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [sortBy, setSortBy] = useState("latest");
  const [filterBy, setFilterBy] = useState("all");
  const [searchQuery, setSearchQuery] = useState(state?.examCode || "");

  useEffect(() => {
    const fetchAttempts = async () => {
      if (!user?.id) {
        setErrorMessage("Please log in again to view your attempts.");
        setLoading(false);
        return;
      }

      try {
        const response = await API.get(`/student/${user.id}/attempts`);
        setAttempts(response.data || []);
      } catch (err) {
        if (err.response?.data?.message === "No attempts found") return;
        setErrorMessage(
          err.response?.data?.message || "Failed to fetch attempts.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAttempts();
  }, [user?.id]);

  const filteredAttempts = attempts.filter((attempt) => {
    const searchValue = searchQuery.trim().toLowerCase();
    const title = attempt.examId?.title?.toLowerCase() || "";
    const examCode = attempt.examId?.examCode?.toLowerCase() || "";

    if (
      searchValue &&
      !title.includes(searchValue) &&
      !examCode.includes(searchValue)
    ) {
      return false;
    }

    if (filterBy === "completed") {
      return Boolean(attempt.submittedAt);
    }

    if (filterBy === "pending") {
      return !attempt.submittedAt;
    }

    return true;
  });
  const visibleAttempts = [...filteredAttempts].sort((first, second) => {
    if (sortBy === "highest") {
      return (Number(second.score) || 0) - (Number(first.score) || 0);
    }

    if (sortBy === "lowest") {
      return (Number(first.score) || 0) - (Number(second.score) || 0);
    }

    const firstDate = Date.parse(first.submittedAt || first.startedAt || first.createdAt);
    const secondDate = Date.parse(second.submittedAt || second.startedAt || second.createdAt);
    return secondDate - firstDate;
  });

  const { highest, average, latest } = summarizeScores(attempts);
  return (
    <>
      <header className="page-heading"><h1>My attempts</h1></header>
      {loading ? <Message title="Loading attempts…" /> :
        errorMessage ? <Message error title={errorMessage} /> :
        !attempts.length ? <Message title="No attempts yet">
          <p>Your exam history will appear here.</p>
          <Link to="/dashboard" className="secondary-button">Browse exams</Link>
        </Message> : (
          <>
            <Summary items={[["Total attempts", attempts.length], ["Best score", highest], ["Average score", average], ["Last submission", formatDate(latest)]]} />
            <div className="filters">
              <Search value={searchQuery} onChange={setSearchQuery} />
              <div className="actions">
                <select className="filter-select" aria-label="Attempt status" value={filterBy} onChange={event => setFilterBy(event.target.value)}>
                  <option value="all">All attempts</option><option value="completed">Submitted</option><option value="pending">Pending</option>
                </select>
                <select className="filter-select" aria-label="Sort by" value={sortBy} onChange={event => setSortBy(event.target.value)}>
                  <option value="latest">Newest first</option><option value="highest">Highest score</option><option value="lowest">Lowest score</option>
                </select>
              </div>
            </div>
            {!visibleAttempts.length ? <Message title="No matching attempts" /> :
              <Records rows={visibleAttempts} label="Attempts" key={JSON.stringify([searchQuery,filterBy,sortBy])}>
                {rows => (
                  <table className="data-table">
                    <thead><tr><th>Exam</th><th>Status</th><th>Attempt</th><th>Score</th><th>Submitted</th><th className="end">Result</th></tr></thead>
                    <tbody>
                      {rows.map(row => (
                        <tr key={row._id}>
                          <td className="name-cell"><strong>{row.examId?.title || "Exam"}</strong>
                            <code>{row.examId?.examCode} · {row.examId?.duration} min</code>
                          </td>
                          <td className="status-cell">{row.submittedAt ? <Status tone="good">Submitted</Status> : <Status tone="wait">Pending</Status>}</td>
                          <td data-label="Attempt">{row.attemptNumber || 1}</td>
                          <td data-label="Score">{row.submittedAt ? (row.score ?? 0) + " / " + (row.examId?.totalMarks ?? "—") : "—"}</td>
                          <td data-label="Submitted">{formatDate(row.submittedAt)}</td>
                          <td className="action-cell"><div className="actions">
                            {row.submittedAt ? <Link className="secondary-button" to={"/result/" + row._id}>View result</Link> :
                              <Link className="text-link" to="/dashboard">My exams</Link>}
                          </div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Records>}
          </>
        )}
    </>
  );
};

export default StudentAttempts;
