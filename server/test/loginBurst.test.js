const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const User = require("../models/User");
const routes = require("../routes/authRoutes");
const { once } = require("node:events");

test("login bursts are limited per account and other students can still sign in", async (t) => {
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  let entered = 0;
  let ready;
  const threeActive = new Promise(resolve => { ready = resolve; });
  t.mock.method(User, "findOne", async ({ email }) => {
    if (email === "one@example.test") {
      if (++entered === 3) ready();
      await hold;
    }
    return null;
  });
  const app = express();
  app.use(express.json());
  app.use(routes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const login = email => fetch("http://127.0.0.1:" + server.address().port + "/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "fixture" }),
  });
  const held = Promise.all(Array.from({ length: 3 }, () => login("one@example.test")));
  try {
    await threeActive;
    const limited = await login("ONE@example.test");
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("Retry-After"));
    // The unregistered fixture reaches the ordinary account lookup.
    assert.equal((await login("another@example.test")).status, 400);
  } finally {
    release();
    await held;
  }
  assert.equal((await login("one@example.test")).status, 400);
});
