const toSelection = (answers) => Object.fromEntries(
  answers.map(({ questionId, selectedOption }) => [questionId, selectedOption]),
);

// Only unconfirmed edits live in browser storage. Rebase them on the server copy
// after a reload or a revision conflict (including a lost acknowledgement).
export function createAnswerDraft({ attempt, questions, storage, legacyKey, save, submit, onChange, onFinished }) {
  const key = `${legacyKey}-${attempt._id}`;
  let received = toSelection(attempt.answers || []);
  let revision = attempt.answerRevision || 0;
  let savedAt = attempt.answersSavedAt;
  let pending = {};
  let active = true;
  let saving = false;
  let submitting = false;
  let timedOut = false;
  let message = "";
  try {
    const scoped = storage.getItem(key);
    const legacy = !scoped && attempt.attemptNumber === 1 && !revision && storage.getItem(legacyKey);
    const local = JSON.parse(scoped || legacy || "{}");
    for (const q of questions) {
      const value = local?.[q._id];
      if (Number.isInteger(value) && value >= 0 && value < q.options.length) {
        pending[q._id] = value;
      }
    }
    if (legacy) storage.setItem(key, JSON.stringify(pending));
    storage.removeItem(legacyKey);
  } catch { /* Server saving also works when browser storage is unavailable. */ }

  function cache() {
    try {
      if (Object.keys(pending).length) storage.setItem(key, JSON.stringify(pending));
      else storage.removeItem(key);
    } catch { /* Keep the pending edits in memory. */ }
  }
  function render() {
    if (!active) return;
    const count = Object.keys(pending).length;
    let status = savedAt ? "Answers received by ExamNova" : "No answers received yet";
    if (count) status = `${count} answer change${count === 1 ? "" : "s"} awaiting confirmation`;
    if (saving && count) status = "Sending answers to ExamNova…";
    if (message) status = message;
    if (submitting) status = "Submitting your exam…";
    if (timedOut) status = "Time is up. ExamNova will grade the answers it received. Reconnecting for your result…";
    onChange({ answers: { ...received, ...pending }, status, savedAt, locked: submitting || timedOut });
  }
  function accept(data) {
    if (data.revision < revision) return;
    received = toSelection(data.answers);
    revision = data.revision;
    savedAt = data.savedAt;
    for (const [id, value] of Object.entries(pending)) {
      if (received[id] === value) delete pending[id];
    }
    cache();
  }
  function payload() {
    return {
      attemptId: attempt._id, revision,
      answers: Object.entries({ ...received, ...pending }).map(([questionId, selectedOption]) => ({
        questionId, selectedOption,
      })),
    };
  }
  function finished() {
    active = false;
    pending = {};
    cache();
    onFinished(attempt._id);
  }
  async function sync() {
    if (!active || saving || submitting || timedOut || !Object.keys(pending).length) return;
    saving = true;
    message = "";
    render();
    let retryNow = false;
    try {
      const data = await save(payload());
      if (!active) return;
      accept(data);
      retryNow = true;
    } catch (error) {
      if (!active) return;
      const data = error.response?.data;
      if (data?.code === "ATTEMPT_CLOSED") return finished();
      if (data?.code === "REVISION_CHANGED") {
        accept(data);
        retryNow = true;
      } else {
        message = data?.message || "Changes are awaiting confirmation. Retrying the connection…";
      }
    } finally {
      saving = false;
      render();
    }
    if (retryNow) void sync();
  }
  async function complete(expired = false) {
    if (!active) return;
    if (expired) timedOut = true;
    if (submitting) return;
    submitting = true;
    message = "";
    render();
    try {
      // A submission may race with an in-flight draft. The server compares the
      // revision and closes the attempt atomically. A late draft cannot reopen it.
      for (;;) {
        try {
          // The server enforces the deadline even when the browser clock is ahead.
          await submit(payload());
          if (active) finished();
          return;
        } catch (error) {
          if (!active) return;
          if (error.response?.data?.code !== "REVISION_CHANGED") throw error;
          accept(error.response.data);
        }
      }
    } catch (error) {
      message = error.response?.data?.message || "Submission unconfirmed. Check your connection and try again.";
    } finally {
      submitting = false;
      render();
    }
  }
  render();
  return {
    choose(id, option) {
      if (!active || submitting || timedOut) return;
      pending[id] = option;
      message = "";
      cache();
      render();
      void sync();
    },
    retry: () => timedOut ? complete(true) : sync(),
    complete,
    dispose() { active = false; },
  };
}
