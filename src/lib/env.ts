import { z } from "zod";

const schema = z.object({
  APP_BASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(16),
  DATABASE_URL: z.string().min(1),
  STORAGE_DRIVER: z.enum(["s3", "local", "gdrive"]),
  MEDIA_ROOT: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  GDRIVE_CLIENT_ID: z.string().optional(),
  GDRIVE_CLIENT_SECRET: z.string().optional(),
  GDRIVE_REFRESH_TOKEN: z.string().optional(),
  GDRIVE_ROOT_FOLDER_ID: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  CRON_SECRET: z.string().min(16),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  // Print BEFORE throwing so the message survives Next's error wrapping.
  console.error(
    `\n[env] Invalid or missing environment variables:\n${issues}\n`,
  );
  throw new Error(
    `Invalid environment variables: ${parsed.error.issues
      .map((i) => i.path.join("."))
      .join(", ")}`,
  );
}

export const env = parsed.data;
export type Env = z.infer<typeof schema>;
