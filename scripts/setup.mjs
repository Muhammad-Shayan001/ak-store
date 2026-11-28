import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;

    process.env[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
}

const requiredVariables = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ADMIN_EMAIL",
];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length > 0) {
  console.error(`Missing required environment variables: ${missingVariables.join(", ")}`);
  process.exit(1);
}

try {
  const projectUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (projectUrl.protocol !== "https:") {
    throw new Error("Supabase project URL must use HTTPS");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Invalid Supabase project URL");
  process.exit(1);
}

console.log("Supabase environment configuration is present.");
console.log("This check does not create users, change passwords, or modify database state.");
console.log("Apply schema and migration SQL manually using the instructions in SETUP.md.");
