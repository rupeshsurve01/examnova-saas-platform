import test from "node:test";
import assert from "node:assert/strict";
import { parseQuestions } from "../src/services/questionImport.js";

const example = "1. Which is FIFO?\nA. Stack\nB. Queue\nC. Tree\nD. Heap\nAnswer: B";
const expected = {
  questionText: "Which is FIFO?", options: ["Stack", "Queue", "Tree", "Heap"],
  correctAnswer: 1, marks: 1,
};

test("paste text blocks with different option labels, marks and Windows newlines", () => {
  const other = "Q2) Choose the prime.\n(a) 7\n(b) 4\n(c) 9\n(d) 1\nAns: a\nMarks: 3";
  const rows = parseQuestions((example + "\n \n" + other).replaceAll("\n", "\r\n"));
  assert.deepEqual(rows, [expected, {
    questionText: "Choose the prime.", options: ["7", "4", "9", "1"], correctAnswer: 0, marks: 3,
  }]);
});

test("spreadsheet columns map answer letters, preserve non-English text and allow optional marks", () => {
  const input = "Question\tA\tB\tC\tD\tAnswer\tMarks\nWhich is FIFO?\tStack\tQueue\tTree\tHeap\tb\t\n२ + २\t1\t2\t3\t4\tD\t2";
  const rows = parseQuestions(input);
  assert.deepEqual(rows[0], expected);
  assert.equal(rows[1].questionText, "२ + २");
  assert.equal(rows[1].correctAnswer, 3);
  assert.equal(rows[1].marks, 2);
});

test("reject ambiguous answers, invalid rows and duplicates before submission", () => {
  assert.throws(() => parseQuestions(example.replace("B. Queue", "B. Stack")), /identical/);
  assert.throws(() => parseQuestions(example.replace("Answer: B", "Answer: 1")), /answer/);
  assert.throws(() => parseQuestions(example + "\n\nBad question"), /Question 2/);
  assert.throws(() => parseQuestions(example + "\n\n" + example), /already/);
  assert.throws(() => parseQuestions(example, [expected]), /already/);
  assert.throws(() => parseQuestions("Q\tA\tB\tC\tD\tA\t0"), /positive/);
  assert.throws(() => parseQuestions("\tA\tB\tC\tD\tA"), /Fill/);
  assert.throws(() => parseQuestions(example + "\nMarks: -1"), /final line/);
});

test("enforce the 100-question and request size limits", () => {
  const rows = Array.from({ length: 101 }, (_, i) => "Q" + i + "\ta\tb\tc\td\tA");
  assert.equal(parseQuestions(rows.slice(1).join("\n")).length, 100);
  assert.throws(() => parseQuestions(rows.join("\n")), /100 questions/);
  assert.throws(() => parseQuestions("प".repeat(40000) + "\ta\tb\tc\td\tA"), /100 KB/);
});
