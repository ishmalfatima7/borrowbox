import { NextResponse } from "next/server";
import { receiptPath, sealReceipt } from "@/lib/receipts";
import { put } from "@vercel/blob";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(
      user,
      "Authentication required to upload photos."
    );
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Please upload a JPEG, PNG, or WebP image.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds the 4MB maximum file size." },
        { status: 400 }
      );
    }

    if (formData.get("purpose") === "receipt") {
      const encrypted = sealReceipt(Buffer.from(await file.arrayBuffer()), user.id);
      const path = "receipts/" + crypto.randomUUID() + "." + file.type.split("/")[1];
      const blob = await put(path, encrypted, {
        access: "public", addRandomSuffix: false, contentType: "application/octet-stream",
      });
      return NextResponse.json({ url: receiptPath(blob.url, user.id) });
    }

    const safeName = crypto.randomUUID() + "." + file.type.split("/")[1];
    const blob = await put(`borrowbox/${user.id}/${safeName}`, file, {
      access: "public",
      addRandomSuffix: true,
    });

    return NextResponse.json({ url: blob.url }, { status: 200 });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload image. Please try again." },
      { status: 500 }
    );
  }
}
