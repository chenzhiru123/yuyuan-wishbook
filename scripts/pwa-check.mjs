import { chromium } from "@playwright/test";
const base = "https://archives-outside-playing-dock.trycloudflare.com";
const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await chromium.launch({ executablePath, headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "zh-CN" });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("401") && !m.text().includes("Failed to load resource")) errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(e.message));
  const resp = await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  console.log("status", resp?.status());
  await page.waitForTimeout(2000);
  const check = await page.evaluate(async () => {
    const manifestLink = document.querySelector('link[rel="manifest"]')?.getAttribute("href");
    const manifestResponse = await fetch(manifestLink || "/manifest.webmanifest");
    const manifest = await manifestResponse.json();
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.ready.catch(() => null) : null;
    const icon = manifest.icons?.find((item) => item.sizes === "512x512");
    const iconResponse = icon ? await fetch(icon.src) : null;
    return {
      title: document.title,
      manifestStatus: manifestResponse.status,
      display: manifest.display,
      start_url: manifest.start_url,
      icons: manifest.icons?.map((item) => ({ src: item.src, sizes: item.sizes, purpose: item.purpose })),
      iconStatus: iconResponse?.status || null,
      swActive: Boolean(registration?.active),
      appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
      standalone: window.matchMedia("(display-mode: standalone)").matches,
      loginVisible: Boolean(document.querySelector(".login-page")),
    };
  });
  console.log(JSON.stringify(check, null, 2));
  console.log("errors", errors);
  await page.screenshot({ path: "screenshots/final/pwa-mobile-login.png" });
} finally { await browser.close(); }
