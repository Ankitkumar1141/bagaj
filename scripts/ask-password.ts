import { createInterface } from "node:readline";
import { Writable } from "node:stream";

export async function askPassword() {
  const tty = process.stdin.isTTY;
  const rl = createInterface({
    input: process.stdin,
    output: tty
      ? new Writable({
          write(_chunk, _encoding, callback) {
            callback();
          },
        })
      : undefined,
    terminal: tty,
  });
  // After createInterface, which turns the terminal's echo off.
  if (tty) process.stdout.write("New password (8 to 128 characters): ");
  const password = await new Promise<string>((resolve) => {
    rl.once("line", resolve);
    rl.once("close", () => resolve(""));
  });
  rl.close();
  if (tty) process.stdout.write("\n");
  return password;
}
