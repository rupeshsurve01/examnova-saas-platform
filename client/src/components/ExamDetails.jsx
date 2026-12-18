import { Link } from "react-router-dom";
import Icon from "./Icon";
import { Status } from "./Records";

export default function ExamDetails({
  formData, handleChange, handleSubmit, submitting, errorMessage,
  successMessage, fieldErrors = {}, setFieldErrors, onGenerate, handleReset,
  examId, attemptInsights,
}) {
  const edit = Boolean(examId);
  const fields = name => ({
    id: name, name, value: formData[name], onChange: handleChange, required: true,
    className: "form-input", disabled: submitting,
    "aria-invalid": Boolean(fieldErrors[name]),
    "aria-describedby": fieldErrors[name] ? name + "-error" : undefined,
  });
  const hint = name => fieldErrors[name] &&
    <small className="field-error" id={name + "-error"}>{fieldErrors[name]}</small>;
  return (
    <>
      <Link className="breadcrumb" to="/teacher"><Icon name="back" size={16} /> Exams</Link>
      <header className="page-heading">
        <h1>{edit ? "Edit exam" : "Create exam"}</h1>
        {edit && <Link className="secondary-button" to="/add-questions" state={{ examId }}>Manage questions</Link>}
      </header>
      <div className="editor-grid">
        <form className="panel pad form-grid" onSubmit={handleSubmit} onInvalid={event => {
          const { name, validationMessage } = event.target;
          setFieldErrors?.(current => ({ ...current, [name]: validationMessage }));
        }}>
          <h2>Exam details</h2>
          <div>
            <label className="field-label" htmlFor="title">Exam title</label>
            <input {...fields("title")} placeholder="e.g. Semester 1 · Data Structures" />
            {hint("title")}
          </div>
          <div>
            <label className="field-label" htmlFor="description">Description and instructions</label>
            <textarea rows="3" {...fields("description")} placeholder="What should students know before starting?" />
            {hint("description")}
          </div>
          <div className="form-pair">
            <div>
              <label className="field-label" htmlFor="duration">Time limit (min)</label>
              <input type="number" min="1" {...fields("duration")} />
              {hint("duration")}
            </div>
            <div>
              <label className="field-label" htmlFor="totalMarks">Total marks</label>
              <input type="number" min="1" {...fields("totalMarks")} />
              {hint("totalMarks")}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="examCode">Exam code</label>
            <div className="form-row">
              <input {...fields("examCode")} className="form-input uppercase" />
              {onGenerate && <button type="button" className="secondary-button" disabled={submitting} onClick={onGenerate}>
                <Icon name="refresh" size={16} /> Generate
              </button>}
            </div>
            {hint("examCode")}
            <p className="help">Students can search for this code after joining your workspace.</p>
          </div>
          <div className="setting">
            <label className="check"><input name="allowRetakes" type="checkbox" checked={formData.allowRetakes}
              onChange={handleChange} disabled={submitting} />Allow multiple attempts</label>
            {formData.allowRetakes && <div>
              <label className="field-label" htmlFor="maxAttempts">Maximum attempts per student</label>
              <input type="number" min="1" {...fields("maxAttempts")} />
              {hint("maxAttempts")}
            </div>}
            {edit && <label className="check">
              <input name="isPublished" type="checkbox" checked={formData.isPublished} onChange={handleChange} disabled={submitting} />
              Published to students
            </label>}
          </div>
          {errorMessage && <p className="error" role="alert">{errorMessage}</p>}
          {successMessage && <p className="notice" role="status">{successMessage}</p>}
          <div className="actions">
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Saving…" : edit ? "Save changes" : "Save and add questions"}
              {!edit && <Icon name="arrow" size={16} />}
            </button>
            {handleReset && <button type="button" className="quiet-button" onClick={handleReset} disabled={submitting}>Reset</button>}
          </div>
        </form>
        <aside className="editor-aside">
          <div className="between"><h2>Student preview</h2>
            <Status tone={formData.isPublished ? "good" : ""}>{formData.isPublished ? "Published" : "Draft"}</Status>
          </div>
          <h3>{formData.title.trim() || "Untitled exam"}</h3>
          <p className="pre-wrap help">{formData.description.trim() || "Your instructions will appear here."}</p>
          <dl className="mt-4">
            <div className="meta-row"><dt>Duration</dt><dd>{formData.duration || "—"} min</dd></div>
            <div className="meta-row"><dt>Marks</dt><dd>{formData.totalMarks || "—"}</dd></div>
            <div className="meta-row"><dt>Attempts</dt><dd>{formData.allowRetakes ? formData.maxAttempts : 1}</dd></div>
          </dl>
          {attemptInsights?.totalAttempts > 0 ?
            <p className="caution mt-5">{attemptInsights.uniqueStudents} students have started this exam. Check changes to timing, marks and retakes before saving.</p> :
            !edit && <p className="help mt-5">Saving creates a private draft. Add your questions and review the paper before publishing.</p>}
        </aside>
      </div>
    </>
  );
}
