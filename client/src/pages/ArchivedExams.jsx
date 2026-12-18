import ExamTable from "../components/ExamTable";
import ConfirmAction from "../components/ConfirmAction";
import { Message, Search } from "../components/Records";
import { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

function ArchivedExams() {
  const [query, setQuery] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [restoreMessage, setRestoreMessage] = useState("");
  const { user } = useAuth();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [restoringExamId, setRestoringExamId] = useState(null);

  useEffect(() => {
    const fetchArchivedExams = async () => {
      if (!user?.id) {
        setLoading(false);
        setErrorMessage("Please log in again to access archived exams.");
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");
        const response = await API.get(`/exams/teacher/${user.id}/archived`);
        setExams(response.data || []);
      } catch (error) {
        const message = error.response?.data?.message;
        if (message === "Archived exams not found") {
          setExams([]);
          return;
        }
        setErrorMessage(message || "Unable to load archived exams.");
      } finally {
        setLoading(false);
      }
    };

    fetchArchivedExams();
  }, [user?.id]);

  const handleRestoreExam = async (exam) => {
    setRestoreError("");
    setRestoreMessage("");
    try {
      setRestoringExamId(exam._id);
      await API.patch(`/exams/${exam._id}/restore`);
      setRestoreMessage("Restored “" + exam.title + "” to Exams.");
      setExams((currentExams) =>
        currentExams.filter((currentExam) => currentExam._id !== exam._id),
      );
    } catch (error) {
      setRestoreError(error.response?.data?.message || "Unable to restore this exam.");
    } finally {
      setRestoringExamId(null);
    }
  };

  const filtered = exams.filter(exam => [exam.title, exam.examCode].some(value =>
    value?.toLowerCase().includes(query.trim().toLowerCase())
  ));
  return (
    <>
      <header className="page-heading"><div><h1>Archive</h1>
        <p className="page-subtitle">Archived exams are hidden from students.</p>
      </div></header>
      {restoreMessage && <p className="notice" role="status">{restoreMessage}</p>}
      {restoreError && <p className="error" role="alert">{restoreError}</p>}
      {loading ? <Message title="Loading archive…" /> : errorMessage ? <Message error title={errorMessage} />
        : !exams.length ? <Message title="No archived exams"><p>Exams you archive will appear here.</p></Message> : (
          <>
            <Search value={query} onChange={setQuery} />
            {filtered.length ? <ExamTable exams={filtered} reset={query}
              attempts={exam => exam.attemptsCount || 0}
              actions={exam => <ConfirmAction title="Restore exam?" action="Restore" cancel="Cancel"
                onConfirm={() => handleRestoreExam(exam)} disabled={Boolean(restoringExamId)}>
                Move “{exam.title}” back to your exam list?
              </ConfirmAction>}
            /> : <Message title="No matching exams" />}
          </>
        )}
    </>
  );
}

export default ArchivedExams;
