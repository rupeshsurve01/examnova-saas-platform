export function summarizeScores(attempts) {
  let submitted = 0;
  let total = 0;
  let best = 0;
  let latest = 0;
  for (const attempt of attempts) {
    if (!attempt.submittedAt) continue;
    const score = Number(attempt.score) || 0;
    submitted += 1;
    total += score;
    best = Math.max(best, score);
    latest = Math.max(latest, Date.parse(attempt.submittedAt));
  }
  return {
    submitted, latest,
    highest: submitted ? best : "—",
    average: submitted ? (total / submitted).toFixed(1) : "—",
  };
}

// Index each student's latest submitted attempt once, including repeat attempts.
export function groupStudents(attempts) {
  const students = new Map();
  for (const attempt of attempts) {
    const id = attempt.studentId?._id || "unknown-" + attempt._id;
    if (!students.has(id)) students.set(id, {
      id, name: attempt.studentId?.name || "Unknown student", email: attempt.studentId?.email || "",
      total: 0, submitted: 0, best: null, latest: null, sum: 0, average: null,
    });
    const row = students.get(id);
    row.total++;
    if (!attempt.submittedAt) continue;
    const score = Number(attempt.score) || 0;
    row.submitted++;
    row.sum += score;
    row.best = Math.max(row.best ?? 0, score);
    row.average = row.sum / row.submitted;
    if (!row.latest || Date.parse(attempt.submittedAt) > Date.parse(row.latest.submittedAt)) {
      row.latest = attempt;
    }
  }
  return Array.from(students.values());
}

export function filterReport(attempts, students, search, order, filter) {
  const query = search.toLowerCase().trim();
  const visible = students.filter(row =>
    !query || row.name.toLowerCase().includes(query) || row.email.toLowerCase().includes(query)
  );
  const rank = row => order === "latest" ?
    (row.latest ? Date.parse(row.latest.submittedAt) : -1) : (row[order] ?? -1);
  visible.sort((a,b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
  const ids = new Set(visible.map(row => row.id));
  const latest = new Set(visible.map(row => row.latest?._id));
  return {
    students: visible,
    attempts: attempts.filter(row => {
      if (filter === "latest") return latest.has(row._id);
      if (filter === "submitted" && !row.submittedAt) return false;
      if (filter === "pending" && row.submittedAt) return false;
      return ids.has(row.studentId?._id || "unknown-" + row._id);
    }),
  };
}

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function formatDate(value) {
  const time = new Date(value).getTime();
  return value && Number.isFinite(time) ? dateFormatter.format(time) : "—";
}
