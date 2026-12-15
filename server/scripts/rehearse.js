/* Local-only HTTP rehearsal. Run from server: node scripts/rehearse.js 50
 * Uses a new random database on localhost. No deployment URL or credentials accepted.
 */
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const { fork } = require("node:child_process");
const path = require("node:path");
const os = require("node:os");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Exam = require("../models/Exam");
const Attempt = require("../models/Attempt");
const Question = require("../models/Question");
const Access = require("../models/StudentWorkspaceAccess");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const percentile = (values, fraction) =>
  [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1] ||
  0;

async function serve() {
  assert.match(
    process.env.MONGO_URI,
    /^mongodb:\/\/127\.0\.0\.1:27017\/rehearsal_[a-f0-9]+$/,
  );
  // Enable driver timing for this process only.
  const connect = mongoose.connect.bind(mongoose);
  mongoose.connect = (uri) => connect(uri, { monitorCommands: true });
  const server = require("../index");
  await mongoose.connection.asPromise();
  const dbTimes = [];
  mongoose.connection
    .getClient()
    .on("commandSucceeded", (event) => dbTimes.push(event.duration));
  let peakRSS = 0;
  let peakCores = 0;
  let lastTime = performance.now();
  let lastCPU = process.cpuUsage();
  setInterval(() => {
    const now = performance.now();
    const cpu = process.cpuUsage();
    peakCores = Math.max(
      peakCores,
      (cpu.user + cpu.system - lastCPU.user - lastCPU.system) /
        (1000 * (now - lastTime)),
    );
    lastCPU = cpu;
    lastTime = now;
  }, 1000).unref();
  const sample = () => {
    peakRSS = Math.max(peakRSS, process.memoryUsage().rss);
  };
  setInterval(sample, 250).unref();
  process.on("message", () => {
    sample();
    process.send({
      cpu: process.cpuUsage(),
      peakMiB: Math.round(peakRSS / 1048576),
      peakCores: +peakCores.toFixed(2),
      dbCommands: dbTimes.length,
      dbP95: percentile(dbTimes, 0.95),
    });
  });
  process.send({ port: server.address().port });
}

async function rehearse(size) {
  assert.ok([50, 100, 250, 500].includes(size));
  const combined = process.argv.includes("--combined");
  const db = "rehearsal_" + randomUUID().replaceAll("-", "");
  const uri = "mongodb://127.0.0.1:27017/" + db;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
  let child, polling;
  try {
    await Promise.all(
      [User, Exam, Attempt, Question, Access].map((model) => model.init()),
    );
    const password = randomUUID();
    const hash = await bcrypt.hash(password, 10);
    const people = await User.insertMany(
      Array.from({ length: size + 1 }, (_, i) => ({
        role: i ? "student" : "teacher",
        name: "Fixture " + i,
        email: i + "@example.test",
        password: hash,
        ...(i ? {} : { workspaceCode: "REHEARSAL" }),
      })),
    );
    const [teacher, ...students] = people;
    const exam = await Exam.create({
      title: "Synthetic exam",
      description: "Capacity rehearsal",
      duration: combined ? 1.5 : 0.6,
      totalMarks: 10,
      examCode: "REHEARSAL",
      createdBy: teacher._id,
      isPublished: true,
    });
    await Access.insertMany(
      students.map((s) => ({ studentId: s._id, teacherId: teacher._id })),
    );
    const questions = await Question.insertMany(
      Array.from({ length: 2010 }, (_, i) => ({
        examId: i < 10 ? exam._id : new mongoose.Types.ObjectId(),
        questionText: "Synthetic question " + i,
        options: ["First", "Second", "Third", "Fourth"],
        correctAnswer: i % 4,
        marks: 1,
      })),
    );
    const explain = await Question.find({ examId: exam._id }).explain(
      "executionStats",
    );
    child = fork(__filename, ["serve"], {
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: combined ? "19451" : "0",
        MONGO_URI: uri,
        JWT_SECRET: randomUUID(),
      },
    });
    const [{ port }] = await once(child, "message", {
      signal: AbortSignal.timeout(30000),
    });
    const base = "http://127.0.0.1:" + port + "/api/";
    const { retryExamTransport } =
      await import("../../client/src/services/retryExamTransport.js");
    const retries = {};
    const bytes = {},
      times = {},
      errors = [],
      statuses = {};
    async function request(
      label,
      url,
      token,
      method = "GET",
      body,
      allowed = [200],
    ) {
      const before = performance.now();
      try {
        const send = async () => {
          const response = await fetch(base + url, {
            method,
            signal: AbortSignal.timeout(
              ["save", "questions", "resume", "submit"].includes(label)
                ? 8000
                : 90000,
            ),
            headers: {
              "Content-Type": "application/json",
              ...(token && { Authorization: "Bearer " + token }),
            },
            body: JSON.stringify(body),
          });
          const raw = await response.text();
          bytes[label] = Math.max(bytes[label] || 0, Buffer.byteLength(raw));
          const data = JSON.parse(raw);
          const key = label + " " + response.status;
          statuses[key] = (statuses[key] || 0) + 1;
          if (!allowed.includes(response.status))
            throw Error(key + " " + data.message);
          return data;
        };
        if (["submit", "studentResult"].includes(label)) {
          return await retryExamTransport(send, (error) => {
            if (!error.cause?.code && error.name !== "TimeoutError")
              return false;
            const key = label + " " + (error.cause?.code || error.name);
            retries[key] = (retries[key] || 0) + 1;
            return true;
          });
        }
        return await send();
      } catch (e) {
        errors.push(label + ": " + String(e) + " " + (e.cause?.code || ""));
        throw e;
      } finally {
        (times[label] ||= []).push(Math.round(performance.now() - before));
      }
    }
    const login = (s) =>
      request("login", "auth/login", null, "POST", {
        email: s.email,
        password,
      });
    const staff = (await login(teacher)).token;
    const route = "exams/" + exam.id;
    if (combined && process.send)
      process.send({
        phase: "ready",
        examId: exam.id,
        token: staff,
        user: {
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          role: "teacher",
        },
      });
    let probing = false;
    const probe = async () => {
      if (probing) return;
      probing = true;
      try {
        await Promise.all([
          request("dashboard", "exams/teacher/" + teacher.id, staff),
          request("results", route + "/attempts", staff),
        ]);
      } catch {
      } finally {
        probing = false;
      }
    };
    const metrics = async () => {
      const next = once(child, "message");
      child.send("metrics");
      return (await next)[0];
    };
    const initial = await metrics();
    const start = performance.now();
    polling = setInterval(probe, 1500);
    const sessions = await Promise.all(students.map(login));
    const work = await Promise.allSettled(
      sessions.map(async ({ token }, i) => {
        if (combined) {
          const available = await request("available", "exams", token);
          assert.ok(available.some((item) => item._id === exam.id));
        }
        const startAttempt = () =>
          request("start", route + "/start", token, "POST", {}, [201, 400]);
        const starts = await Promise.all(
          i % 10 === 0 ? [startAttempt(), startAttempt()] : [startAttempt()],
        );
        const attempt = starts[0].attempt;
        const [paper, resumed] = await Promise.all([
          request("questions", route + "/questions", token),
          request("resume", route + "/attempt", token),
        ]);
        assert.equal(paper.questions.length, 10);
        assert.equal(resumed._id, attempt._id);
        let revision = 0;
        const answers = [];
        for (let q = 0; q < 10; q++) {
          answers.push({
            questionId: questions[q].id,
            selectedOption: ((q % 4) + (q < i % 11 ? 1 : 0)) % 4,
          });
          await pause((combined ? 2800 : 100) + (i % 13) * 10);
          const body = { attemptId: attempt._id, revision, answers };
          const save = () =>
            request(
              "save",
              route + "/attempt/answers",
              token,
              "PATCH",
              body,
              [200, 409],
            );
          if (combined && i % 20 === 0 && q === 3) {
            // Close the response stream after the server sends its headers, before consuming the receipt.
            const response = await fetch(base + route + "/attempt/answers", {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
              },
              body: JSON.stringify(body),
              signal: AbortSignal.timeout(8000),
            });
            assert.equal(response.status, 200);
            await response.body.cancel();
            await pause(750);
            const recovered = await save();
            assert.equal(recovered.code, "REVISION_CHANGED");
            assert.deepEqual(recovered.answers, answers);
            revision = recovered.revision;
            continue;
          }
          const ack = await save();
          assert.equal(ack.revision, revision + 1);
          revision++;
          if (i % 20 === 0 && q === 3) {
            // Simulate a lost acknowledgement, a brief disconnect, then replay the request.
            await pause(500);
            const replay = await save();
            assert.equal(replay.code, "REVISION_CHANGED");
            assert.deepEqual(replay.answers, ack.answers);
          }
        }
        if (i % (combined ? 10 : 50) === 0) return; // Browser closed. Only the expiry worker can finish this attempt.
        const deadline = Date.parse(attempt.startedAt) + exam.duration * 60000;
        await pause(Math.max(0, deadline - Date.now() - 3500));
        const submit = () =>
          request("submit", route + "/submit", token, "POST", {
            attemptId: attempt._id,
            revision,
            answers,
          });
        const receipts = await Promise.all(
          i % 10 === 1 ? [submit(), submit()] : [submit()],
        );
        for (const receipt of receipts)
          assert.equal(receipt.score, 10 - (i % 11));
        if (combined) {
          const result = await request(
            "studentResult",
            "exams/attempts/" + attempt._id + "/result",
            token,
          );
          assert.equal(result.score, 10 - (i % 11));
          assert.equal(result.reviewQuestions.length, 10);
        }
      }),
    );
    for (
      let poll = 0;
      poll < 24 && (await Attempt.countDocuments({ submittedAt: null }));
      poll++
    )
      await pause(1000);
    clearInterval(polling);
    while (probing) await pause(20);
    const end = await metrics();
    const records = await Attempt.find().lean();
    const correct = students.filter((s, i) => {
      const rows = records.filter((a) => String(a.studentId) === s.id);
      if (rows.length !== 1) return false;
      const a = rows[0];
      return (
        a.submittedAt &&
        a.score === 10 - (i % 11) &&
        a.answers.length === 10 &&
        a.answers.every(
          (v, q) =>
            String(v.questionId) === questions[q].id &&
            v.selectedOption === ((q % 4) + (q < i % 11 ? 1 : 0)) % 4,
        )
      );
    }).length;
    if (combined) {
      await Promise.all(
        students.map(async (student, i) => {
          if (i % 10 !== 0) return;
          const attempt = records.find(
            (row) => String(row.studentId) === student.id,
          );
          const result = await request(
            "studentResult",
            "exams/attempts/" + attempt._id + "/result",
            sessions[i].token,
          );
          assert.equal(result.score, 10 - (i % 11));
        }),
      );
    }
    const seconds = (performance.now() - start) / 1000;
    const report = {
      size,
      correct,
      attempts: records.length,
      submitted: records.filter((r) => r.submittedAt).length,
      errors: errors.length,
      retries,
      errorKinds: [...new Set(errors)],
      workflowErrors: work.filter((w) => w.status === "rejected").length,
      firstError: String(
        work.find((w) => w.status === "rejected")?.reason || errors[0] || "",
      ),
      seconds: Math.round(seconds),
      cpuSeconds: Math.round(
        (end.cpu.user +
          end.cpu.system -
          initial.cpu.user -
          initial.cpu.system) /
          1e6,
      ),
      peakMiB: end.peakMiB,
      dbCommands: end.dbCommands - initial.dbCommands,
      dbP95: end.dbP95,
      peakCores: end.peakCores,
      questionDocsExamined: explain.executionStats.totalDocsExamined,
      statuses,
      bytes,
      p95ms: Object.fromEntries(
        Object.entries(times).map(([k, v]) => [k, percentile(v, 0.95)]),
      ),
    };
    console.log(JSON.stringify(report));
    assert.equal(correct, size);
    assert.equal(report.workflowErrors + errors.length, 0);
  } finally {
    clearInterval(polling);
    if (child && child.exitCode === null && child.signalCode === null) {
      const exit = once(child, "exit");
      child.kill();
      await exit;
    }
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
}
(process.argv[2] === "serve"
  ? serve()
  : rehearse(Number(process.argv[2]))
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
