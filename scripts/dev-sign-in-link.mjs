// Print a sign-in link and code for a user of the test project; no email is sent.
// Run: npm run dev:sign-in -- <email>
import { createClient } from "@supabase/supabase-js";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run dev:sign-in -- <email>");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const urlRef = new URL(url).hostname.split(".")[0];
  const testRef = process.env.TEST_SUPABASE_REF;
  if (!testRef || urlRef !== testRef) {
    throw new Error(
      `Refused: .env.local points at ${urlRef}, TEST_SUPABASE_REF is ${testRef}.`
    );
  }

  const { auth } = createClient(url, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // generateLink creates a missing user, so a typo would add one.
  const { data: list, error: listError } = await auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  if (!list.users.some((user) => user.email === email)) {
    throw new Error(`No auth user has the email ${email}.`);
  }

  const { data, error } = await auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  const { hashed_token, email_otp } = data.properties;
  console.log(
    `Link: http://localhost:3000/auth/confirm?token_hash=${hashed_token}&type=email`
  );
  console.log(`Code: ${email_otp}`);
}

// Not process.exit(): straight after a fetch it crashes Node on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
