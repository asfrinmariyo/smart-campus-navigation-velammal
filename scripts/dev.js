// Starts the API and Vite; picks the next free port if one is busy
import net from "node:net";
import { spawn } from "node:child_process";
const free = (port) => new Promise((done) => {
  const s = net.createServer().once("error", () => done(free(port + 1))).once("listening", () => s.close(() => done(port))).listen(port, "127.0.0.1");
});
const env = { ...process.env, PORT: String(await free(3001)) };
const children = [["--env-file-if-exists=.env", "server/index.js"], ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"]]
  .map((args) => spawn(process.execPath, args, { stdio: "inherit", env }));
children.forEach((c) => c.on("exit", (code) => { children.forEach((o) => o.kill()); process.exit(code ?? 0); }));
