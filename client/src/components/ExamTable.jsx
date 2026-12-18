import { Records } from "./Records";

export default function ExamTable({ exams, reset, status, attempts, actions }) {
  return (
    <Records key={reset} rows={exams} label="Exam list">
      {rows => (
        <table className="data-table exam-list">
          <thead>
            <tr>
              <th>Exam</th>
              {status && <th>Status</th>}
              <th>Duration</th><th>Marks</th><th>Attempts</th>
              <th className="end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(exam => (
              <tr key={exam._id}>
                <td className="name-cell">
                  <strong>{exam.title}</strong>
                  <code>{exam.examCode}</code>
                  {exam.description && (
                    <details className="description">
                      <summary>Instructions</summary>
                      <p>{exam.description}</p>
                    </details>
                  )}
                </td>
                {status && <td className="status-cell">{status(exam)}</td>}
                <td data-label="Duration">{exam.duration} min</td>
                <td data-label="Marks">{exam.totalMarks}</td>
                <td data-label="Attempts">{attempts(exam)}</td>
                <td className="action-cell"><div className="actions">{actions(exam)}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Records>
  );
}
