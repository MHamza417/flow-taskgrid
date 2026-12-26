
import {
  randomBytes,
  randomUUID,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";

// Temporary Vercel demo mode.
// Local vault storage and ClamAV are disabled.

export async function scan(data) {
  throw new Error(
    "Attachment scanning is unavailable in demo mode."
  );
}

function key() {
  const k = Buffer.from(process.env.FILE_KEY || "", "hex");

  if (k.length !== 32) {
    throw new Error("File encryption unavailable");
  }

  return k;
}

export function store(data) {
  throw new Error(
    "Attachment storage is unavailable in demo mode."
  );
}

export function retrieve(id) {
  throw new Error(
    "Attachment retrieval is unavailable in demo mode."
  );
}
