// Put the first commissioner on the allowlist. Works on whichever project
// NEXT_PUBLIC_SUPABASE_URL names, live included, and refuses once there is one.
// Run: npm run add:commissioner -- <email> "<display name>"
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabase = createClient(url, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const displayName = process.argv[3]?.trim();
  if (!email?.includes("@") || !displayName) {
    throw new Error('Usage: npm run add:commissioner -- <email> "<display name>"');
  }
  console.log(`Project: ${new URL(url).hostname.split(".")[0]}`);

  const current = await supabase.from("players").select("email").eq("is_commissioner", true);
  if (current.error) throw current.error;
  if (current.data.length) {
    throw new Error(`Refused: ${current.data[0].email} is already the commissioner.`);
  }

  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  let user = data.users.find((found) => found.email === email);
  if (!user) {
    const created = await supabase.auth.admin.createUser({ email, email_confirm: true });
    if (created.error) throw created.error;
    user = created.data.user;
  }

  const saved = await supabase
    .from("players")
    .upsert(
      { user_id: user.id, email, display_name: displayName, is_commissioner: true },
      { onConflict: "email" }
    );
  if (saved.error) throw saved.error;
  console.log(`${displayName} <${email}> is the commissioner.`);
}

// Not process.exit(): straight after a fetch it crashes Node on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
