import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  randomBytes,
  randomUUID,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const dir = "vault/";
mkdirSync(dir, { recursive: true, mode: 0o700 });
export async function scan(data) {
  const run = promisify(execFile);
  const proc = run("clamscan", ["--no-summary", "-"], { timeout: 30000 });
  proc.child.stdin.on("error", () => {});
  proc.child.stdin.end(data);
  await proc;
}
function key() {
  const k = Buffer.from(process.env.FILE_KEY || "", "hex");
  if (k.length !== 32) throw Error("File encryption unavailable");
  return k;
}
export function store(data) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv),
    id = randomUUID();
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  writeFileSync(dir + id, Buffer.concat([iv, cipher.getAuthTag(), body]), {
    mode: 0o600,
  });
  return id;
}
export function retrieve(id) {
  const b = readFileSync(dir + id),
    cipher = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  cipher.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([cipher.update(b.subarray(28)), cipher.final()]);
}
