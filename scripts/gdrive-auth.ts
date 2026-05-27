/* eslint-disable no-console */
/**
 * One-time helper: mint a Google Drive refresh token.
 *
 * Run:
 *   npx tsx scripts/gdrive-auth.ts
 *
 * Prereqs:
 *   - GDRIVE_CLIENT_ID and GDRIVE_CLIENT_SECRET exported in the shell, OR
 *   - a Desktop OAuth client created at https://console.cloud.google.com/apis/credentials
 *
 * Scope used: https://www.googleapis.com/auth/drive.file
 *   (only files the app creates — does NOT see the rest of your Drive)
 */
import { createInterface } from "node:readline/promises";

const REDIRECT_URI = "urn:ietf:wg:oauth:2.0:oob"; // legacy "out of band" code copy
const SCOPE = "https://www.googleapis.com/auth/drive.file";

async function ask(prompt: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(prompt);
    return answer.trim();
  } finally {
    rl.close();
  }
}

async function main() {
  const clientId = process.env.GDRIVE_CLIENT_ID || (await ask("GDRIVE_CLIENT_ID: "));
  const clientSecret =
    process.env.GDRIVE_CLIENT_SECRET || (await ask("GDRIVE_CLIENT_SECRET: "));

  if (!clientId || !clientSecret) {
    console.error("Missing client id or secret.");
    process.exit(1);
  }

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", SCOPE);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");

  console.log("\n1. Open this URL in a browser signed in as mbraykaa15@gmail.com:\n");
  console.log(authUrl.toString());
  console.log("\n2. Approve, then copy the authorization code Google shows you.\n");

  const code = await ask("Paste authorization code here: ");
  if (!code) {
    console.error("No code provided.");
    process.exit(1);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    console.error("Token exchange failed:", tokenRes.status, await tokenRes.text());
    process.exit(1);
  }

  const json = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };

  if (!json.refresh_token) {
    console.error(
      "Google did not return a refresh_token. Revoke previous consent at https://myaccount.google.com/permissions and rerun.",
    );
    console.error(json);
    process.exit(1);
  }

  console.log("\n✓ Success. Add the following to your .env / Vercel project env:\n");
  console.log(`GDRIVE_CLIENT_ID=${clientId}`);
  console.log(`GDRIVE_CLIENT_SECRET=${clientSecret}`);
  console.log(`GDRIVE_REFRESH_TOKEN=${json.refresh_token}`);
  console.log("GDRIVE_ROOT_FOLDER_ID=<paste the Drive folder id you want media stored under>\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
