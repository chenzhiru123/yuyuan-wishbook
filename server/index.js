import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { AppStore } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, "..");
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || "0.0.0.0";
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(rootDir, "data");
const staticDir = path.join(rootDir, "dist");

const store = await new AppStore({
  dataDir,
  accessCode: process.env.APP_ACCESS_CODE || "yuyuan-demo",
}).init();

const app = createApp({ store, staticDir });

const server = app.listen(port, host, () => {
  console.log("");
  console.log("  🌸 予愿 · 我们的许愿册");
  console.log("  ─────────────────────────────");
  console.log(`  本机访问: http://localhost:${port}`);
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family === "IPv4" && !address.internal) {
        console.log(`  局域网访问: http://${address.address}:${port}  (${name})`);
      }
    }
  }
  console.log(`  数据文件: ${path.join(dataDir, "db.json")}`);
  console.log("");
});

server.on("error", (error) => {
  console.error("服务启动失败:", error.message);
  process.exitCode = 1;
});

function shutdown(signal) {
  console.log(`\n收到 ${signal}，正在收起小屋...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
