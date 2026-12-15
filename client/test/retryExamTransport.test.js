import assert from "node:assert/strict";
import test from "node:test";
import { retryExamTransport } from "../src/services/retryExamTransport.js";

test("an interrupted attempt-specific request can recover on retry", async () => {
  let calls = 0;
  const result = await retryExamTransport(async () => {
    if (++calls === 1) throw Object.assign(new Error("No receipt"), { code: "ERR_NETWORK" });
    return { score: 9 };
  });
  assert.deepEqual(result, { score: 9 });
  assert.equal(calls, 2);
});

test("an HTTP rejection is returned immediately", async () => {
  let calls = 0;
  await assert.rejects(retryExamTransport(async () => {
    calls++;
    throw Object.assign(new Error("Attempt closed"), { response: { status: 409 } });
  }), /Attempt closed/);
  assert.equal(calls, 1);
});
