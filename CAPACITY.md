# ExamNova classroom capacity rehearsal

**2 December 2026.** One Windows PC ran the student simulator, API and MongoDB in separate processes: Intel i5-12500H, 16 logical processors, 15.7 GiB RAM, Node 26.13.0 and MongoDB 8.2.1. Each run used a fresh, disposable local database. No live website, hosted database or paid resources were used.

## Graduated runs

Each synthetic class logged in together, started together and answered ten questions. The fixture included 2,000 unrelated questions and used the normal bcrypt cost of 10. Students saved each choice and submitted about 3.5 seconds before a compressed 36-second deadline. The driver exercised duplicate clicks, lost receipts and browser closure while polling teacher results. It verified each student's stored choices, score, submission and attempt count.

Times are in seconds. At p95, 95% of requests finished within the stated time. DB p95 measures database command round trips from the API. Memory is peak API resident memory.

| Students | Correct and finished | Login | Start | Questions | Save | Submit | Teacher results | DB p95 | API peak memory |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 | 50 | 1.12 | 0.33 | 0.48 | 0.07 | 0.27 | 0.03 | 41 ms | 169 MiB |
| 100 | 100 | 2.07 | 0.61 | 0.59 | 0.21 | 0.38 | 0.08 | 47 ms | 207 MiB |
| 250 | 250 | 5.15 | 1.28 | 1.19 | 0.63 | 0.79 | 0.75 | 75 ms | 289 MiB |
| 500 | 500 | 10.35 | 1.85 | 2.23 | 1.30 | 1.43 | 1.42 | 72 ms | 351 MiB |

All four reported runs had zero unexpected failures. At 500 students the dashboard p95 was 0.79 s. The API used 68 CPU-seconds in 62 seconds, peaking at 4.1 cores. It issued about 35,000 database commands. The largest teacher results response was 211 KB.

## Final combined rehearsal

**500 of 500 students received the correct result, with exactly 500 attempts and 500 final submissions.** On a 90-second paper, 450 students submitted near the deadline and 50 closed their browsers after saving. All 50 closed attempts were graded and their results retrieved on reconnect. Twenty-five deliberately interrupted save receipts were reconciled. The client also recovered from 36 refused submission connections and 12 refused result-read connections. No workflow exhausted its retries. The underlying cause of the intermittent loopback refusals was not isolated.

Including retries, p95 was **10.24 s for login, 1.89 s for start, 0.72 s for save, 1.96 s for submit and 1.17 s for student results**. The run lasted 107 seconds. API CPU time was 77 seconds, peak usage was 4.14 cores, peak memory was 297 MiB and database-command p95 was 74 ms.

A real Chromium teacher dashboard opened in 1.12 s and displayed live activity. Refreshing and filtering a populated 500-student results screen took 0.14–0.26 s across ten samples. The screen showed 50 attempt rows initially, 100 after expansion and 500 in print mode. Socket.IO delivered events through its polling fallback; the browser WebSocket upgrade failed during this local probe. The student workload used HTTP clients.

The production client build and all 14 client/server regression tests passed. Lint on the changed client files had one existing dashboard hook warning.

## What failed and what changed

- **Double starts.** Initially, 50 students created 55 attempts. Only 45 students passed the consistency check. Competing starts now claim the same database ID for the same numbered attempt. Six concurrent clicks are covered by a regression test. Historical records retain their IDs.
- **Database work.** Reading a ten-question paper originally examined 2,010 records. An index reduced that to ten. Additional indexes support resume, history and results. Resume fetches one attempt, saves fetch fewer grading fields, and the dashboard gets counts directly from MongoDB.
- **Login bursts.** At 50 students, login p95 was 7.82 s initially, 6.51 s after the database and start fixes, and 1.12 s after moving password checks to native worker threads. Login allows 768 concurrent checks per process and three per email address, so students sharing a campus IP can sign in together.
- **Missing receipts.** The first 500-student run had 22 transport failures during submission despite 500 correct database scores. With a backlog of 1,024 and a 65-second keep-alive window, the short rerun returned all 540 expected submission receipts, including repeat clicks. The two settings were tested together. A longer run still saw 67 refused connections during submit or result loading. Those two replay-safe operations now retry transport failures up to twice with staggered delays. Header and request-body timeouts are 15 and 60 seconds; the JSON limit is 100 KB.
- **Teacher screens.** Refreshing and filtering 500 results took up to 8.55 s during one browser rehearsal. The screen now initially renders 50 students and 50 attempts. Search and totals cover the full class; printing requests all matching records. The dashboard batches bursts of live events.

## What happens to answers

ExamNova acknowledges a save after writing it to MongoDB. The browser keeps pending edits per student and attempt and retries them after reconnection. When a browser closes, the server's expiry check grades the last accepted answers. An edit that stays offline past the deadline cannot be graded. The timed-submit path now sends pending choices too, so an early browser clock cannot discard an edit that the server still has time to accept. The server enforces the deadline.

## Hosting and limits of the evidence

The repository documents Vercel, Render and Atlas. Production plan sizes, CPU limits, regions, proxy timeouts and Atlas performance remain unverified.

For a **500-student staging trial**, start with one always-on API process, around **four dedicated vCPUs and 1 GiB RAM**, and MongoDB in the same region. This estimate assumes one short-text paper, one active class, one teacher and no simultaneous exports. The test used four native worker threads and a 100-connection database pool. Allow operational connection headroom, build the indexes before the class starts, and budget more than ten seconds for a simultaneous login burst. Measure Atlas latency, working-set size and disk throughput with representative historical data before choosing a tier.

Long papers, multi-hour sessions, whole-campus connection loss, cold starts, replica failover and multiple API replicas remain untested. Local durability and cloud failover are different checks. The results API still transfers all attempt summaries for the selected exam.

## Reproduce

With server dependencies installed and MongoDB listening on localhost port 27017, run `node server/scripts/rehearse.js 50` from the repository root. Repeat with 100, 250 and 500 only after each preceding command succeeds. Use `node server/scripts/rehearse.js 500 --combined` for the longer workload. The script accepts no target URL; the combined run reserves loopback port 19451.
