import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { accountSchema } from "@/lib/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { rateLimit } from "@/lib/limit";

if (process.env.APP_URL && !process.env.AUTH_URL)
  process.env.AUTH_URL = process.env.APP_URL;

const fakeHash = hashPassword("preview-auth-timing-dummy");
export const { auth, handlers, signIn, signOut } = NextAuth({
  pages: { signIn: "/account" },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(input) {
        const parsed = accountSchema.safeParse(input);
        if (
          !db ||
          !parsed.success ||
          !(await rateLimit("login", "all", 120)) ||
          !(await rateLimit("login", parsed.data.email, 8))
        )
          return null;
        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
        });
        const valid = verifyPassword(
          parsed.data.password,
          user?.passwordHash ?? fakeHash,
        );
        return user && valid
          ? { id: user.id, email: user.email, name: user.name }
          : null;
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
    jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
  },
});
export async function currentUser() {
  if (!db || !process.env.AUTH_SECRET) return null;
  const id = (await auth())?.user?.id;
  return id
    ? db.user.findUnique({
        where: { id },
        select: { id: true, email: true, name: true, role: true },
      })
    : null;
}
