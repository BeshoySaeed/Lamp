import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { accountSchema } from "@/lib/schema";
import { hashPassword, verifyPasswordAsync } from "@/lib/password";
import { rateLimit } from "@/lib/limit";
import { checkAuthenticator } from "@/lib/admin-mfa";

if (process.env.APP_URL && !process.env.AUTH_URL)
  process.env.AUTH_URL = process.env.APP_URL;

const fakeHash = hashPassword("preview-auth-timing-dummy");
export const { auth, handlers, signIn, signOut } = NextAuth({
  pages: { signIn: "/account" },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
        otp: { type: "text" },
      },
      async authorize(input) {
        const parsed = accountSchema.safeParse(input);
        if (
          !db ||
          !parsed.success ||
          !(await rateLimit("login", parsed.data.email, 8))
        )
          return null;
        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (user?.role !== "ADMIN" && !(await rateLimit("login", "all", 120)))
          return null;
        const valid = await verifyPasswordAsync(
          parsed.data.password,
          user?.passwordHash ?? fakeHash,
        );
        if (!user || !valid) return null;
        let adminMfaVerified = false;
        if (
          user.role === "ADMIN" &&
          (user.mfaSecret || process.env.ADMIN_MFA_REQUIRED === "1")
        ) {
          if (!user.mfaSecret || typeof input.otp !== "string") return null;
          const step = checkAuthenticator(
            user.id,
            user.mfaSecret,
            input.otp.trim(),
          );
          if (step == null) return null;
          const updated = await db.user.updateMany({
            where: {
              id: user.id,
              role: "ADMIN",
              mfaSecret: user.mfaSecret,
              sessionVersion: user.sessionVersion,
              OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }],
            },
            data: { mfaLastStep: step },
          });
          if (!updated.count) return null;
          adminMfaVerified = true;
        }
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          sessionVersion: user.sessionVersion,
          adminMfaVerified,
        };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub)
        Object.assign(session.user, {
          id: token.sub,
          sessionVersion:
            typeof token.sessionVersion === "number" ? token.sessionVersion : 0,
          adminMfaVerified: token.adminMfaVerified === true,
        });
      return session;
    },
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.sessionVersion =
          "sessionVersion" in user ? user.sessionVersion : 0;
        token.adminMfaVerified =
          "adminMfaVerified" in user && user.adminMfaVerified === true;
      }
      return token;
    },
  },
});
export async function currentUser() {
  if (!db || !process.env.AUTH_SECRET) return null;
  const session = (await auth())?.user;
  if (!session?.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      sessionVersion: true,
      emailVerifiedAt: true,
      mfaSecret: true,
    },
  });
  if (
    !user ||
    user.sessionVersion !==
      ("sessionVersion" in session ? session.sessionVersion : 0)
  )
    return null;
  const { mfaSecret, ...account } = user;
  if (
    account.role === "ADMIN" &&
    (mfaSecret || process.env.ADMIN_MFA_REQUIRED === "1") &&
    !("adminMfaVerified" in session && session.adminMfaVerified === true)
  )
    return null;
  return account;
}
