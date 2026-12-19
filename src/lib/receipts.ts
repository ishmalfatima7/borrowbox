import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

// The existing Blob store is public. Only ciphertext leaves the server.
function receiptKey(renterId: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update("borrowbox-receipts:" + renterId).digest();
}

export function sealReceipt(image: Buffer, renterId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", receiptKey(renterId), iv);
  const bytes = Buffer.concat([cipher.update(image), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]);
}

export function openReceipt(data: Buffer, renterId: string) {
  const cipher = createDecipheriv("aes-256-gcm", receiptKey(renterId), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]);
}

export function receiptPath(url: string, renterId: string) {
  const blob = new URL(url);
  const store = blob.hostname.split(".")[0];
  const file = blob.pathname.split("/").pop();
  const path = "/api/receipts/" + store + "/" + file;
  const signature = createHmac("sha256", receiptKey(renterId)).update(path).digest("hex");
  return path + "?sig=" + signature;
}

export function receiptSource(path: string, renterId: string) {
  const match = /^\/api\/receipts\/([a-z0-9-]+)\/([a-f0-9-]{36}\.(png|jpeg|webp))\?sig=[a-f0-9]{64}$/.exec(path);
  if (!match) return null;
  const url = "https://" + match[1] + ".public.blob.vercel-storage.com/receipts/" + match[2];
  return receiptPath(url, renterId) === path ? { url, type: "image/" + match[3] } : null;
}
