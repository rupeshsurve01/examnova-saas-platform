import test from "node:test";
import assert from "node:assert/strict";
import { filterReport, groupStudents, summarizeScores } from "../src/services/report.js";

function attempt(id, student, score, date) {
  return {
    _id: id, score, submittedAt: date,
    studentId: { _id: student, name: "Student " + student, email: student + "@example.test" },
  };
}

test("score summaries include submitted zeroes and exclude pending attempts", () => {
  const fixtures = [
    attempt("first", "a", 18, "2026-10-04"),
    attempt("pending", "b", 0, null),
    attempt("third", "a", 0, "2026-10-06"),
  ];
  assert.deepEqual(summarizeScores(fixtures), {
    submitted: 2, highest: 18, average: "9.0", latest: Date.parse("2026-10-06"),
  });
  const [a, b] = groupStudents(fixtures);
  assert.equal(a.latest.score, 0);
  assert.equal(a.average, 9);
  assert.equal(b.best, null);
  assert.equal(b.total, 1);
  assert.equal(b.submitted, 0);
});

test("latest submission is independent of order, and email search is case insensitive", () => {
  const fixtures = [
    attempt("new", "a", 10, "2026-10-03"),
    attempt("pending", "a", 0, null),
    attempt("old", "a", 11, "2026-10-02"),
    attempt("second", "b", 10, "2026-10-01"),
  ];
  const students = groupStudents(fixtures);
  const result = filterReport(fixtures, students, " A@EXAMPLE ", "best", "latest");
  assert.deepEqual(result.attempts.map(row => row._id), ["new"]);
  assert.equal(result.students[0].best, 11);
  assert.equal(filterReport(fixtures, students, "", "best", "pending").attempts.length, 1);
});

test("search and latest results cover 10,000 records before pagination", () => {
  const fixtures = Array.from({ length: 10000 }, (_, i) =>
    attempt(i, String(i % 5000), i % 100, i < 5000 ? "2026-09-01" : "2026-10-01")
  );
  const students = groupStudents(fixtures);
  assert.equal(students.length, 5000);
  const result = filterReport(fixtures, students, "", "average", "latest");
  assert.equal(result.attempts.length, 5000);
  assert.ok(result.attempts.every(row => row._id >= 5000));
  const last = filterReport(fixtures, students, "4999@", "best", "submitted");
  assert.deepEqual(last.attempts.map(row => row._id), [4999, 9999]);
});
