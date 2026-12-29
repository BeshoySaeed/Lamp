import "dotenv/config";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const url = new URL(process.env.APP_URL ?? "http://127.0.0.1:3140");
if (
  url.protocol !== "http:" ||
  !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
) {
  throw Error("First-administrator setup requires a localhost APP_URL.");
}
const require = createRequire(import.meta.url);
const child = spawn(
  process.execPath,
  [
    require.resolve("next/dist/bin/next"),
    "start",
    "-H",
    url.hostname === "[::1]" ? "::1" : "127.0.0.1",
    "-p",
    url.port || "80",
  ],
  {
    stdio: "inherit",
    env: { ...process.env, APP_URL: url.origin, VESPER_LOCAL_ADMIN_SETUP: "1" },
  },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
