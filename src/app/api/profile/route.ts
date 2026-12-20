import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { degreePrograms, departments, matchesFaculty } from "@/lib/uvas-catalog";

const maxBytes = 2 * 1024 * 1024;
const avatarPattern = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/;
const error = (message: string, status = 400) => Response.json({ error: message }, { status });

async function normalizeImage(uri: string) {
  const match = avatarPattern.exec(uri);
  if (!match) return null;
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > maxBytes || buffer.toString("base64") !== match[2]) return null;
  const source = sharp(buffer, { limitInputPixels: 25_000_000, failOn: "error" });
  const metadata = await source.metadata();
  if (metadata.format !== match[1] || (metadata.pages ?? 1) > 1) return null;
  // Re-encode the decoded pixels, discarding location data and other source metadata.
  const photo = await source.rotate().resize(256, 256, { fit: "cover" }).webp({ quality: 84 }).toBuffer();
  return "data:image/webp;base64," + photo.toString("base64");
}

export async function PATCH(request: Request) {
  const student = await getCurrentUser();
  if (!student) return error("Sign in to edit your profile.", 401);
  if (student.role !== "student" || student.isSuspended) return error("Student access required.", 403);
  if (Number(request.headers.get("content-length")) > 2_810_000) return error("The photo must be 2 MB or smaller.", 413);
  const schema = z.object({
    name: z.string().trim().min(2).max(80).regex(/^[\p{L}\p{M} .’'\-]+$/u, "Enter your full name.")
      .refine(value => /\p{L}/u.test(value), "Enter your full name.").transform(value => value.replace(/ +/g, " ")),
    department: z.string().trim().max(120).nullable().transform(value => value || "")
      .refine(value => !value || value === student.department || departments.has(value), "Choose a UVAS department."),
    degreeProgram: z.string().trim().max(120).nullable().transform(value => value || null)
      .refine(value => !value || value === student.degreeProgram || degreePrograms.has(value), "Choose a UVAS program."),
    rollNumber: z.string().trim().max(32).nullable().transform(value => value?.toUpperCase() || "")
      .refine(value => !value || /^\d{4}-[A-Z0-9]{2,12}-\d{1,8}$/.test(value) || value === student.rollNumber,
        "Use the roll number on your card, such as 2024-BBAE-035."),
    image: z.string().max(2_796_232).nullable(),
  }).partial().strict().refine(value => Object.keys(value).length > 0, "Choose a field to update.");
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success) return error(result.error.issues[0].message);
  const fields = result.data;
  const department = fields.department ?? student.department;
  const program = fields.degreeProgram === undefined ? student.degreeProgram : fields.degreeProgram;
  if (!matchesFaculty(department, program)) {
    return error("Choose a degree program from the same faculty as your department.");
  }
  if (typeof fields.image === "string") {
    fields.image = await normalizeImage(fields.image).catch(() => null);
    if (!fields.image) return error("Use a valid JPEG, PNG or WebP image up to 2 MB.");
  }
  const [profile] = await db.update(user).set({ ...fields, updatedAt: new Date() })
    .where(and(eq(user.id, student.id), eq(user.role, "student"), eq(user.isSuspended, false)))
    .returning({ name: user.name, department: user.department, degreeProgram: user.degreeProgram,
      image: user.image, rollNumber: user.rollNumber });
  if (!profile) return error("This profile is unavailable.", 403);
  return Response.json({ profile });
}
