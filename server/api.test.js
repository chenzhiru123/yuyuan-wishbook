import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "./app.js";
import { AppStore } from "./store.js";

let server;
let baseUrl;
let tempDir;
let cookieZhiru;
let cookieShihan;
let state;

async function request(url, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(baseUrl + url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return { status: response.status, payload, headers: response.headers };
}

async function login(memberId, code = "test-code-1314") {
  const response = await request("/api/login", {
    method: "POST",
    body: { memberId, code },
  });
  assert.equal(response.status, 200);
  return response.headers.getSetCookie()[0].split(";")[0];
}

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "yuyuan-test-"));
  const store = await new AppStore({ dataDir: tempDir, accessCode: "test-code-1314" }).init();
  const app = createApp({
    store,
    staticDir: path.join(tempDir, "no-dist"),
    logger: { error: () => {} },
  });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(tempDir, { recursive: true, force: true });
});

test("public info and protected state", async () => {
  const health = await request("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.payload.ok, true);

  const info = await request("/api/login-info");
  assert.equal(info.status, 200);
  assert.deepEqual(info.payload.members.map((member) => member.name), ["小予", "小愿"]);

  const protectedState = await request("/api/state");
  assert.equal(protectedState.status, 401);
});

test("wrong access code is rejected", async () => {
  const response = await request("/api/login", {
    method: "POST",
    body: { memberId: "zhiru", code: "not-the-code" },
  });
  assert.equal(response.status, 401);
  assert.equal(response.payload.code, "INVALID_CODE");
});

test("both identities can log in with the shared code", async () => {
  cookieZhiru = await login("zhiru");
  cookieShihan = await login("shihan");
  assert.ok(cookieZhiru);
  assert.ok(cookieShihan);
  const response = await request("/api/state", { cookie: cookieZhiru });
  assert.equal(response.status, 200);
  state = response.payload;
  assert.equal(state.me.id, "zhiru");
  assert.equal(state.partner.id, "shihan");
  assert.equal(state.tasks.length, 5);
  assert.equal(state.wallets.me.cards, 0);
  assert.equal(state.wallets.me.fragments, 0);
  assert.equal(state.couple.fragmentsPerCard, 10);
});

test("completing a task adds the configured reward and cannot be completed twice", async () => {
  const before = state.version;
  const run = state.tasks.find((task) => task.id === "seed-run");
  const done = await request("/api/tasks/seed-run/complete", {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(done.status, 200);
  assert.equal(done.payload.wallets.me.fragments, 1);
  assert.equal(done.payload.wallets.me.cards, 0);
  assert.ok(done.payload.version > before);

  const duplicate = await request("/api/tasks/seed-run/complete", {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.payload.code, "ALREADY_COMPLETED");
  assert.equal(run.rewardType, "fragments");
});

test("a card task credits a card and a wish spends exactly one", async () => {
  const done = await request("/api/tasks/seed-letter/complete", {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(done.status, 200);
  assert.equal(done.payload.wallets.me.cards, 1);

  const wish = await request("/api/wishes", {
    method: "POST",
    body: { content: "周末陪我去海边" },
    cookie: cookieZhiru,
  });
  assert.equal(wish.status, 201);
  assert.equal(wish.payload.wallets.me.cards, 0);
  assert.equal(wish.payload.wishes[0].status, "pending");

  const another = await request("/api/wishes", {
    method: "POST",
    body: { content: "没有卡也想许愿" },
    cookie: cookieZhiru,
  });
  assert.equal(another.status, 409);
  assert.equal(another.payload.code, "NO_WISH_CARD");
  state = wish.payload;
});

test("only the recipient can fulfill a wish, and it is shared with both", async () => {
  const partnerState = await request("/api/state", { cookie: cookieShihan });
  assert.equal(partnerState.status, 200);
  const wish = partnerState.payload.wishes[0];
  assert.equal(wish.canFulfill, true);

  const denied = await request(`/api/wishes/${wish.id}/fulfill`, {
    method: "POST",
    body: { note: "我自己实现" },
    cookie: cookieZhiru,
  });
  assert.equal(denied.status, 403);

  const fulfilled = await request(`/api/wishes/${wish.id}/fulfill`, {
    method: "POST",
    body: { note: "车票已经订好啦" },
    cookie: cookieShihan,
  });
  assert.equal(fulfilled.status, 200);
  const shared = fulfilled.payload.wishes.find((item) => item.id === wish.id);
  assert.equal(shared.status, "fulfilled");
  assert.equal(shared.fulfillNote, "车票已经订好啦");
});

test("fragments combine into a wish card using the configured threshold", async () => {
  const settings = await request("/api/settings", {
    method: "PATCH",
    body: { fragmentsPerCard: 2 },
    cookie: cookieZhiru,
  });
  assert.equal(settings.status, 200);
  assert.equal(settings.payload.couple.fragmentsPerCard, 2);

  const task = await request("/api/tasks", {
    method: "POST",
    body: {
      title: "整理两张合照",
      ownerId: "zhiru",
      cadence: "once",
      rewardType: "fragments",
      rewardAmount: 2,
      icon: "📷",
    },
    cookie: cookieZhiru,
  });
  assert.equal(task.status, 201);
  const created = task.payload.tasks.find((item) => item.title === "整理两张合照");

  const done = await request(`/api/tasks/${created.id}/complete`, {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(done.payload.wallets.me.fragments, 3);

  const combine = await request("/api/wallet/combine", {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(combine.status, 200);
  assert.equal(combine.payload.wallets.me.fragments, 1);
  assert.equal(combine.payload.wallets.me.cards, 1);
});

test("a reward that has already been spent cannot be undone", async () => {
  const created = await request("/api/tasks", {
    method: "POST",
    body: {
      title: "准备一份小礼物",
      ownerId: "zhiru",
      cadence: "once",
      rewardType: "cards",
      rewardAmount: 2,
      icon: "🎁",
    },
    cookie: cookieZhiru,
  });
  const task = created.payload.tasks.find((item) => item.title === "准备一份小礼物");
  const done = await request(`/api/tasks/${task.id}/complete`, {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(done.status, 200);
  assert.equal(done.payload.wallets.me.cards, 3);

  const wish = await request("/api/wishes", {
    method: "POST",
    body: { content: "陪我看一场日落" },
    cookie: cookieZhiru,
  });
  assert.equal(wish.status, 201);
  assert.equal(wish.payload.wallets.me.cards, 2);

  const secondWish = await request("/api/wishes", {
    method: "POST",
    body: { content: "一起去逛旧书店" },
    cookie: cookieZhiru,
  });
  assert.equal(secondWish.status, 201);
  assert.equal(secondWish.payload.wallets.me.cards, 1);

  const completedTask = done.payload.tasks.find((item) => item.id === task.id);
  const undo = await request(`/api/completions/${completedTask.completionId}`, {
    method: "DELETE",
    cookie: cookieZhiru,
  });
  assert.equal(undo.status, 409);
  assert.equal(undo.payload.code, "REWARD_SPENT");
  state = secondWish.payload;
});

test("withdrawing a pending wish refunds the card", async () => {
  const fresh = await request("/api/state", { cookie: cookieZhiru });
  const cardsBefore = fresh.payload.wallets.me.cards;
  const target = fresh.payload.wishes.find((wish) => wish.status === "pending" && wish.canWithdraw);
  assert.ok(target);
  const result = await request(`/api/wishes/${target.id}/withdraw`, {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(result.status, 200);
  assert.equal(result.payload.wallets.me.cards, cardsBefore + 1);
  assert.equal(result.payload.wishes.find((wish) => wish.id === target.id).status, "withdrawn");
});

test("changing a cadence cannot create a duplicate completion in the same period", async () => {
  const list = await request("/api/state", { cookie: cookieZhiru });
  const completed = list.payload.tasks.find((task) => task.id === "seed-letter");
  assert.equal(completed.completed, true);
  const changed = await request("/api/tasks/seed-letter", {
    method: "PATCH",
    body: { cadence: "daily" },
    cookie: cookieZhiru,
  });
  assert.equal(changed.status, 409);
  assert.equal(changed.payload.code, "COMPLETION_IN_PERIOD");

  const archive = await request("/api/tasks/seed-letter", {
    method: "DELETE",
    cookie: cookieZhiru,
  });
  assert.equal(archive.status, 200);
  const undo = await request(`/api/completions/${completed.completionId}`, {
    method: "DELETE",
    cookie: cookieZhiru,
  });
  assert.equal(undo.status, 200);
  await request("/api/tasks/seed-letter/restore", { method: "POST", cookie: cookieZhiru });
  const retry = await request("/api/tasks/seed-letter", {
    method: "PATCH",
    body: { cadence: "daily" },
    cookie: cookieZhiru,
  });
  assert.equal(retry.status, 200);
  // Restore the seeded cadence for any later test readability.
  await request("/api/tasks/seed-letter", {
    method: "PATCH",
    body: { cadence: "weekly" },
    cookie: cookieZhiru,
  });
});

test("tasks can be archived and restored without losing history", async () => {
  const list = await request("/api/state", { cookie: cookieZhiru });
  const task = list.payload.tasks.find((item) => item.id === "seed-library");
  const archived = await request(`/api/tasks/${task.id}`, {
    method: "DELETE",
    cookie: cookieZhiru,
  });
  assert.equal(archived.status, 200);
  assert.equal(archived.payload.tasks.some((item) => item.id === task.id), false);
  assert.equal(archived.payload.archivedTasks.some((item) => item.id === task.id), true);

  const restored = await request(`/api/tasks/${task.id}/restore`, {
    method: "POST",
    cookie: cookieZhiru,
  });
  assert.equal(restored.status, 200);
  assert.equal(restored.payload.tasks.some((item) => item.id === task.id), true);
});

test("settings update names and access code, then export excludes secrets", async () => {
  const settings = await request("/api/settings", {
    method: "PATCH",
    body: {
      names: { zhiru: "小予", shihan: "小愿" },
      anniversary: "2024-05-20",
    },
    cookie: cookieZhiru,
  });
  assert.equal(settings.status, 200);
  assert.equal(settings.payload.couple.anniversary, "2024-05-20");
  assert.ok(settings.payload.couple.togetherDays >= 1);

  const badCode = await request("/api/settings/access-code", {
    method: "POST",
    body: { currentCode: "wrong", newCode: "a-new-secret" },
    cookie: cookieZhiru,
  });
  assert.equal(badCode.status, 401);

  const code = await request("/api/settings/access-code", {
    method: "POST",
    body: { currentCode: "test-code-1314", newCode: "a-new-secret" },
    cookie: cookieZhiru,
  });
  assert.equal(code.status, 200);

  const oldLogin = await request("/api/login", {
    method: "POST",
    body: { memberId: "shihan", code: "test-code-1314" },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request("/api/login", {
    method: "POST",
    body: { memberId: "shihan", code: "a-new-secret" },
  });
  assert.equal(newLogin.status, 200);

  const exported = await request("/api/export", { cookie: cookieZhiru });
  assert.equal(exported.status, 200);
  assert.equal(exported.payload.data.security, undefined);
  assert.equal(exported.payload.data.members.length, 2);
  assert.ok(Array.isArray(exported.payload.data.tasks));
});
