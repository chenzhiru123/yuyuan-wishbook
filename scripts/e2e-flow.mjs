import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const base = "http://127.0.0.1:8788";
const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
await fs.mkdir("screenshots/e2e", { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "zh-CN" });
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() !== "error") return;
  const text = msg.text();
  if (text.includes("401") || text.includes("Failed to load resource")) return;
  errors.push(text);
});
page.on("pageerror", (err) => errors.push("PAGEERROR: " + err.message));

async function clearToasts() {
  const close = page.locator(".toast__close");
  while (await close.count()) {
    await close.first().click().catch(() => {});
    await page.waitForTimeout(150);
  }
}

async function waitForNoCelebration() {
  const overlay = page.locator(".celebration");
  if (await overlay.count()) await overlay.waitFor({ state: "detached", timeout: 6000 }).catch(() => {});
}

async function login(memberName) {
  await page.locator(".identity-card", { hasText: memberName }).click();
  await page.locator("#login-code").fill("yuyuan-demo");
  await page.locator("button.login-submit").click();
  await page.locator(".hero").waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  await clearToasts();
}

async function switchTo(memberName) {
  await page.goto(base + "/settings", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /切换身份/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "离开小屋" }).click();
  await page.locator(".login-page").waitFor();
  assert.equal(new URL(page.url()).pathname, "/");
  await login(memberName);
}

try {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await login("小予");
  await page.waitForTimeout(1900);
  await clearToasts();
  console.log("STEP 1 login as zhiru ok");
  await page.screenshot({ path: "screenshots/e2e/01-home-clean.png", fullPage: true });

  // 1. Create a one-time card task via UI.
  await page.getByRole("button", { name: "新增约定" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await dialog.getByLabel("约定名称").fill("给小愿拍一组照片");
  await dialog.getByRole("button", { name: "仅一次" }).click();
  await dialog.getByRole("button", { name: "写下约定" }).click();
  await dialog.waitFor({ state: "detached" });
  await page.locator(".task-row", { hasText: "给小愿拍一组照片" }).waitFor();
  console.log("STEP 2 create task ok");

  // 2. Complete it and see the reward.
  await page.getByRole("button", { name: "完成约定：给小愿拍一组照片" }).click();
  await page.locator(".celebration").waitFor();
  const celebrationText = await page.locator(".celebration").innerText();
  assert.match(celebrationText, /盖章成功/);
  assert.match(celebrationText, /\+1 张许愿卡/);
  await page.waitForTimeout(2800);
  console.log("STEP 3 complete task + celebration ok");

  // 3. Spend a card on a wish.
  await page.goto(base + "/wallet", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /用许愿卡许愿/ }).first().click();
  await page.locator("#wish-content").fill("周末陪我去一次海边，什么都不做，只看日落。");
  await page.getByRole("button", { name: "寄出愿望" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.waitForTimeout(500);
  assert.match(await page.locator(".vault-card__balance").innerText(), /^0/);
  await waitForNoCelebration();
  await page.screenshot({ path: "screenshots/e2e/02-wallet-wish-sent.png", fullPage: true });
  console.log("STEP 4 wish sent and card spent ok");

  // 4. Switch to Shihan, fulfil the wish.
  await switchTo("小愿");
  console.log("STEP 5 switch identity ok, url", page.url());
  await page.goto(base + "/wishes", { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "我来实现" }).first().click();
  await page.locator("#fulfill-note").fill("已经在看海边的车票啦，等我。");
  await page.getByRole("button", { name: "我兑现啦" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.waitForTimeout(900);
  assert.match(await page.locator(".wish-note").first().innerText(), /已实现/);
  await waitForNoCelebration();
  await page.screenshot({ path: "screenshots/e2e/03-shihan-wish-fulfilled.png", fullPage: true });
  console.log("STEP 6 fulfil wish ok");

  // 5. Switch back, complete daily run, create fragment task and combine.
  await switchTo("小予");
  await page.getByRole("button", { name: "完成约定：每天跑 5 圈" }).click();
  await page.locator(".celebration").waitFor();
  await page.waitForTimeout(2800);

  await page.getByRole("button", { name: "新增约定" }).first().click();
  const d2 = page.getByRole("dialog");
  await d2.waitFor();
  await d2.getByLabel("约定名称").fill("整理两张合照");
  await d2.getByRole("button", { name: "仅一次" }).click();
  await d2.getByRole("button", { name: "碎片", exact: true }).click();
  for (let i = 0; i < 8; i += 1) {
    await d2.getByRole("button", { name: "增加奖励" }).click();
  }
  await d2.getByRole("button", { name: "写下约定" }).click();
  await d2.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "完成约定：整理两张合照" }).click();
  await page.locator(".celebration").waitFor();
  await page.waitForTimeout(2800);
  console.log("STEP 7 fragment task complete ok");

  await page.goto(base + "/wallet", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const combineButton = page.getByRole("button", { name: "合成一张许愿卡" });
  assert.equal(await combineButton.isEnabled(), true);
  await combineButton.click();
  await page.getByRole("dialog").getByRole("button", { name: "开始合成" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.locator(".celebration").waitFor();
  await page.waitForTimeout(2800);
  const cardText = await page.locator(".vault-card__balance").innerText();
  assert.match(cardText, /^1/);
  await page.screenshot({ path: "screenshots/e2e/04-wallet-combined.png", fullPage: true });
  console.log("STEP 8 combine fragments ok");

  console.log("ERRORS", errors.length);
  if (errors.length) console.log(errors.slice(0, 8).join("\n---\n"));
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
