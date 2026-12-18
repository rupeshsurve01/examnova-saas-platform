import { useState } from "react";
import API from "../services/api";
import { parseQuestions } from "../services/questionImport";
import { Dialog } from "./Records";

const example = `1. Which data structure uses FIFO?
A. Stack
B. Queue
C. Tree
D. Heap
Answer: B
Marks: 2`;

export default function QuestionImport({ exam, existing, onClose, onImported }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function review() {
    try {
      setPreview(parseQuestions(text, existing));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const { data } = await API.post("/exams/" + exam._id + "/questions/import", { questions: preview });
      onImported(data.questions);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn’t confirm the import. Refresh the question list before trying again.");
      setSaving(false);
    }
  }

  return (
    <Dialog title={preview ? "Review questions" : "Paste questions"} busy={saving} onClose={onClose} wide>
      <p><b>{exam.title}</b> · {exam.examCode}</p>
      {preview ? (
        <>
          <div className="between">
            <h3>{preview.length} questions</h3>
            <span>{preview.reduce((sum, q) => sum + q.marks, 0)} marks to add</span>
          </div>
          <ol className="import-preview" tabIndex={0} aria-label="Questions and correct answers">
            {preview.map((q, i) => (
              <li key={i}>
                <strong>{i + 1}. {q.questionText}</strong>
                <small>{q.marks} {q.marks === 1 ? "mark" : "marks"}</small>
                {q.options.map((option, index) => (
                  <p key={index} className={q.correctAnswer === index ? "saved" : ""}>
                    {"ABCD"[index]}. {option}{q.correctAnswer === index && " · Correct"}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <p className="help">Separate questions with a blank line. Marks default to 1. Paste up to 100 questions at a time.</p>
          <details className="import-format">
            <summary>Copying from Excel or Google Sheets?</summary>
            <p>Copy one row per question, with the columns in this order. Use a letter for the answer.</p>
            <code>Question · A · B · C · D · Answer · Marks</code>
          </details>
          <div>
            <label htmlFor="import-text" className="field-label">Question text or spreadsheet rows</label>
            <textarea id="import-text" className="form-input" rows="8" value={text} placeholder={example}
              onChange={event => { setText(event.target.value); setError(""); }} />
            {!text && <button className="text-link" onClick={() => setText(example)}>Try an example</button>}
          </div>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="confirm-actions">
        <button type="button" className="secondary-button" disabled={saving} onClick={() => {
          if (preview) { setPreview(null); setError(""); }
          else onClose();
        }}>{preview ? "Edit text" : "Cancel"}</button>
        <button type="button" className="primary-button" disabled={saving || !text.trim()} onClick={preview ? save : review}>
          {saving ? "Adding…" : preview ? "Add to draft" : "Review questions"}
        </button>
      </div>
    </Dialog>
  );
}
