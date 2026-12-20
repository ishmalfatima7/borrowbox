import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { UVAS_EMAIL_DOMAIN, UVAS_EMAIL_ERROR } from "./constants";

const trustedOrigins = [
  "http://localhost:3000",
  ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  "https://*.vercel.app",
];

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  trustedOrigins,
  disabledPaths: ["/update-user"],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      rollNumber: { type: "string", required: false, input: false, defaultValue: "" },
      department: { type: "string", required: false, input: false, defaultValue: "" },
      isVerifiedStudent: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "student",
        input: false,
      },
      isSuspended: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const normalizedEmail = (user.email ?? "").trim().toLowerCase();
          if (!normalizedEmail.endsWith(UVAS_EMAIL_DOMAIN)) {
            throw new APIError("BAD_REQUEST", {
              message: UVAS_EMAIL_ERROR,
            });
          }
          if (user.name.trim().length < 2 || user.name.trim().length > 80) {
            throw new APIError("BAD_REQUEST", { message: "Enter a name of 2–80 characters." });
          }
          return {
            data: {
              ...user,
              email: normalizedEmail,
              name: user.name.trim().replace(/\s+/g, " "),
              image: null,
              department: "",
              rollNumber: "",
              role: "student",
              isSuspended: false,
            },
          };
        },
      },
    },
  },
});
