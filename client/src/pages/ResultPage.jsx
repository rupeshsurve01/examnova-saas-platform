import { Review, Summary } from "../components/Review";
import Icon from "../components/Icon";
import { Message } from "../components/Records";
import { formatDate } from "../services/report";
import { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "react-router-dom";
import API from "../services/api";
import { retryExamTransport } from "../services/retryExamTransport";


function ResultPage() {
  const { state } = useLocation();
  const { attemptId } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const handlePrint = () => {
    window.print();
  };

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const res = await retryExamTransport(() => API.get(`/exams/attempts/${attemptId}/result`, { timeout: 8000 }));
        setResult(res.data);
      } catch (err) {
        setErrorMessage(
          err.response?.data?.message || "Unable to load your result review.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [attemptId]);

  const correctAnswersCount =
    result?.reviewQuestions?.filter((question) => question.isCorrect).length ||
    0;
  const unansweredCount =
    result?.reviewQuestions?.filter(
      (question) =>
        question.selectedOption === null ||
        question.selectedOption === undefined,
    ).length || 0;
  const incorrectAnswersCount =
    (result?.totalQuestions || 0) - correctAnswersCount - unansweredCount;

  if (loading) return <Message title="Loading result…" />;
  if (errorMessage || !result) return <Message error title="Couldn’t load this result">
    <p>{errorMessage}</p><Link className="secondary-button" to="/attempts">Back to attempts</Link>
  </Message>;
  return (
    <>
      <Link to="/attempts" className="breadcrumb no-print"><Icon name="back" size={16} /> My attempts</Link>
      {state?.submitted && <p className="notice" role="status">Submission received by ExamNova</p>}
      <header className="page-heading">
        <div>
          <h1>{result.examTitle || "Exam result"}</h1>
          <p className="page-subtitle">{result.examCode} · Attempt {result.attemptNumber || 1} · {formatDate(result.submittedAt)}</p>
        </div>
        <button className="secondary-button no-print" onClick={handlePrint}><Icon name="print" size={16} /> Print marks sheet</button>
      </header>
      <Summary items={[
        ["Your score", result.score + " / " + result.totalMarks], ["Questions", result.totalQuestions],
        ["Correct", correctAnswersCount], ["Incorrect", incorrectAnswersCount], ["Unanswered", unansweredCount],
      ]} />
      <h2>Answer review</h2>
      <div className="panel"><Review questions={result.reviewQuestions || []} /></div>
    </>
  );
}

export default ResultPage;
