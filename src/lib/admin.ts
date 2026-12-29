import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { db } from "./db";

export async function requireAdmin() {
  const user = await currentUser();
  if (!user) redirect("/account");
  if (!db || user.role !== "ADMIN") notFound();
  return db;
}

export async function adminDatabase() {
  if (!db || (await currentUser())?.role !== "ADMIN") notFound();
  return db;
}
