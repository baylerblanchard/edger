#!/usr/bin/env node
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const backendDir = path.join(rootDir, "backend");
const isWin = process.platform === "win32";

const children = [];

function startProcess(label, command, args, cwd, colorCode) {
  const child = spawn(command, args, {
    cwd,
    stdio: ["inherit", "pipe", "pipe"],
    shell: isWin,
  });

  const prefix = `\x1b[${colorCode}m[${label}]\x1b[0m `;
  const pipeLines = (stream, target) => {
    let buffer = "";
    stream.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        target.write(`${prefix}${line}\n`);
      }
    });
    stream.on("end", () => {
      if (buffer) target.write(`${prefix}${buffer}\n`);
    });
  };

  pipeLines(child.stdout, process.stdout);
  pipeLines(child.stderr, process.stderr);

  child.on("exit", (code) => {
    console.log(`${prefix}exited with code ${code ?? 0}`);
  });

  children.push(child);
  return child;
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGINT");
    }
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log("Starting Edger backend (port 3001) and frontend (port 3000)...");
startProcess("rails", "ruby", ["bin/rails", "s", "-p", "3001"], backendDir, "32");
startProcess("next", "npm", ["run", "dev"], rootDir, "36");
