import { execFileSync, spawn } from "node:child_process";

// Public Next.js settings are build-time values; build using only loopback fixtures.
execFileSync("pnpm", ["build"], { stdio: "inherit", env: process.env });
const server = spawn("pnpm", ["start", "--hostname", "127.0.0.1", "--port", "4301"], {
  stdio: "inherit", env: process.env,
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", code => process.exit(code ?? 1));
