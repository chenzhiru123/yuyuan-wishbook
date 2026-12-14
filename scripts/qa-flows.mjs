import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const base = "http://127.0.0.1:8788";
const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await chromium.launch({ executablePath, headless: true });
const logs = [];
const errors = [];

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1360, height: 960 }, locale: "zh-CN" });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("401") && !m.text().includes("Failed to load resource")) errors.push(m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  return { context, page };
}

async function login(page, name) {
  await page.goto(base, { waitUntil: "networkidle" });
  if (name) await page.locator(".identity-card", { hasText: name }).click();
  await page.locator("#login-code").fill("yuyuan-demo");
  await page.locator("button.login-submit").click();
  await page.locator(".hero").waitFor({ timeout: 20000 });
  await page.waitForTimeout(1300);
  const close = page.locator(".toast__close");
  while (await close.count()) await close.first().click().catch(() => {});
}

async function live(page) {
  await page.waitForFunction(() => document.querySelector(".sync-status")?.classList.contains("sync-status--live"), null, { timeout: 20000 }).catch(() => {});
}

try {
  const a = await newPage();
  const b = await newPage();
  await Promise.all([login(a.page, "小予"), login(b.page, "小愿")]);
  await Promise.all([live(a.page), live(b.page)]);
  logs.push("both users logged in; SSE live");

  await b.page.goto(base + "/", { waitUntil: "networkidle" });
  await b.page.waitForTimeout(800);
  await a.page.getByRole("button", { name: "完成约定：给小愿准备一杯热牛奶" }).click();
  await a.page.locator(".celebration").waitFor();
  const remoteToast = b.page.locator(".toast--remote");
  await remoteToast.waitFor({ timeout: 10000 });
  const remoteText = await remoteToast.innerText();
  logs.push("remote toast: " + remoteText.replace(/\n/g, " | "));
  assert.match(remoteText, /小予完成了/);
  await b.page.locator(".task-row.is-completed", { hasText: "给小愿准备一杯热牛奶" }).waitFor({ timeout: 5000 });
  logs.push("remote task state updated live");

  // Task edit + archive + restore
  await a.page.goto(base + "/tasks", { waitUntil: "networkidle" });
  await a.page.waitForTimeout(500);
  await a.page.getByRole("button", { name: "编辑约定：每天读 20 页书" }).click();
  let dialog = a.page.getByRole("dialog");
  await dialog.getByLabel("约定名称").fill("每天读 30 页书");
  await dialog.getByRole("button", { name: "保存修改" }).click();
  await dialog.waitFor({ state: "detached" });
  await a.page.locator(".manage-task", { hasText: "每天读 30 页书" }).waitFor();
  logs.push("task edit saved");

  await a.page.getByRole("button", { name: "收起约定：每天读 30 页书" }).click();
  dialog = a.page.getByRole("dialog");
  await dialog.getByRole("button", { name: "先收起来" }).click();
  await dialog.waitFor({ state: "detached" });
  await a.page.waitForTimeout(300);
  const archivedToggle = a.page.getByRole("button", { name: /收起的约定/ });
  if ((await archivedToggle.getAttribute("aria-expanded")) !== "true") await archivedToggle.click();
  await a.page.locator(".archived-task", { hasText: "每天读 30 页书" }).waitFor();
  logs.push("task archived");
  await a.page.locator(".archived-task", { hasText: "每天读 30 页书" }).getByRole("button", { name: "恢复" }).click();
  await a.page.waitForTimeout(700);
  await a.page.locator(".manage-task", { hasText: "每天读 30 页书" }).waitFor();
  logs.push("task restored");

  // Settings save profile
  await a.page.goto(base + "/settings", { waitUntil: "networkidle" });
  await a.page.waitForTimeout(500);
  const dateInput = a.page.getByLabel(/在一起的纪念日/);
  await dateInput.fill("2024-05-21");
  await a.page.getByRole("button", { name: "保存资料" }).click();
  await a.page.waitForTimeout(1200);
  assert.match(await a.page.locator(".toast").first().innerText(), /小屋资料已经更新/);
  logs.push("profile/anniversary saved via UI");
  await a.page.waitForTimeout(4200);
  await a.page.getByLabel(/在一起的纪念日/).fill("2024-05-20");
  await a.page.getByRole("button", { name: "保存资料" }).click();
  await a.page.waitForTimeout(800);
  // no need to wait for toast

  // PWA registration on localhost
  await a.page.goto(base + "/", { waitUntil: "networkidle" });
  await a.page.waitForTimeout(1600);
  const swInfo = await a.page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false };
    const reg = await navigator.serviceWorker.ready;
    const manifestLink = document.querySelector('link[rel="manifest"]')?.getAttribute("href");
    const manifestResponse = await fetch(manifestLink || "/manifest.webmanifest");
    const manifest = await manifestResponse.json();
    const iconResponse = await fetch("/icons/icon-512.png");
    return { supported: true, active: Boolean(reg.active), manifestStatus: manifestResponse.status, icons: manifest.icons?.length || 0, iconStatus: iconResponse.status };
  });
  logs.push("PWA " + JSON.stringify(swInfo));
  assert.equal(swInfo.active, true);
  assert.equal(swInfo.iconStatus, 200);

  console.log(logs.join("\n"));
  console.log("ERRORS", errors.length);
  if (errors.length) console.log(errors.slice(0, 8).join("\n---\n"));
  assert.equal(errors.length, 0);
  await a.context.close();
  await b.context.close();
} finally {
  await browser.close();
}
