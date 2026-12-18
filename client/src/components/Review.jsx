import { Status } from "./Records";

export function Summary({ items }) {
  return <dl className="summary-line">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function Review({ questions, teacher = false }) {
  return (
    <div className="review-list">
      {questions.map(question => {
        const skipped = question.selectedOption == null;
        return (
          <article key={question.questionId}>
            <div className="between">
              <b>Question {question.questionNumber}</b>
              <div className="actions">
                <Status tone={skipped ? "" : question.isCorrect ? "good" : "bad"}>
                  {skipped ? "Unanswered" : question.isCorrect ? "Correct" : "Incorrect"}
                </Status>
                <span>{question.earnedMarks ?? 0} / {question.marks} marks</span>
              </div>
            </div>
            <h3 className="pre-wrap">{question.questionText}</h3>
            <ol>
              {question.options.map((option, i) => {
                const selected = i === question.selectedOption;
                const correct = teacher && question.correctAnswer === i;
                return (
                  <li key={i} className={correct || (selected && question.isCorrect) ? "right" : selected ? "wrong" : ""}>
                    <span>{String.fromCharCode(65 + i)}.</span>
                    <span className="pre-wrap">{option}</span>
                    <small>
                      {selected && (teacher ? "Selected" : "Your answer")}
                      {selected && correct && " · "}
                      {correct && "Correct answer"}
                    </small>
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
    </div>
  );
}
