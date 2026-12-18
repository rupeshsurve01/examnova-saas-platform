import Icon from "./Icon";

export default function QuestionCard({ question, index, count, handleAnswer, selected, onFlag, flagged, disabled }) {
  const id = "question-" + question._id;
  return (
    <article className="panel pad question-shell" tabIndex={-1} id={id} aria-labelledby={id + "-title"}>
      <div className="between">
        <span className="question-num">Question {index + 1} of {count} · {question.marks} {question.marks === 1 ? "mark" : "marks"}</span>
        <button className="flag" type="button" aria-pressed={flagged} onClick={onFlag}>
          <Icon name="flag" size={16} /> {flagged ? "Marked for review" : "Mark for review"}
        </button>
      </div>
      <fieldset disabled={disabled}>
        <legend id={id + "-title"} className="pre-wrap">{question.questionText}</legend>
        {question.options.map((option, i) => (
          <label key={i} className={"option-card" + (selected === i ? " selected" : "")}>
            <input type="radio" name={question._id} checked={selected === i} onChange={() => handleAnswer(question._id, i)} />
            <b>{String.fromCharCode(65 + i)}.</b>
            <span className="pre-wrap">{option}</span>
          </label>
        ))}
      </fieldset>
    </article>
  );
}
