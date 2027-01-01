import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { db } from "../src/lib/db";
import {
  checkAuthenticator,
  encryptAuthenticator,
  newAuthenticator,
} from "../src/lib/admin-mfa";
import { emailSchema } from "../src/lib/schema";

const email = emailSchema.safeParse(process.argv[2]).data;
const replace = process.argv.includes("--replace");
if (!db || !email || !process.stdin.isTTY)
  throw Error(
    "Run npm run admin:enroll-mfa -- admin@example.com in a private interactive terminal.",
  );
const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
});
try {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true, mfaSecret: true },
  });
  if (user?.role !== "ADMIN") throw Error("No matching administrator.");
  if (user.mfaSecret && !replace)
    throw Error(
      "This administrator already has an authenticator. Use --replace to rotate it.",
    );
  const authenticator = newAuthenticator(email);
  const secret = authenticator.secret.base32;
  const encrypted = encryptAuthenticator(user.id, secret);
  console.info(
    "Add Vesper Admin to your authenticator app using this setup key. Keep it private.",
  );
  console.info(secret);
  const code = (await terminal.question("Authenticator code: ")).trim();
  const step = checkAuthenticator(user.id, encrypted, code);
  if (step == null)
    throw Error(
      "The authenticator code did not match. Enrollment was not changed.",
    );
  const updated = await db.user.updateMany({
    where: { id: user.id, role: "ADMIN", mfaSecret: user.mfaSecret },
    data: {
      mfaSecret: encrypted,
      mfaLastStep: step,
      sessionVersion: { increment: 1 },
    },
  });
  if (!updated.count)
    throw Error("Enrollment changed concurrently. Start again.");
  console.info(
    "Authenticator enrolled. Sign in using your password and the next authenticator code.",
  );
} finally {
  terminal.close();
  await db.$disconnect();
}
