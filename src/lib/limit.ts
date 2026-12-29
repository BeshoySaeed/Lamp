import { db } from "./db";
import { localStore } from "./local";
export async function rateLimit(
  scope: string,
  subject: string,
  capacity: number,
) {
  const window = 600000;
  const bucket = Math.floor(Date.now() / window);
  const key = scope + ":" + bucket + ":" + subject;
  if (!db) {
    const result = localStore()
      .prepare(
        "INSERT INTO limits VALUES (?, 1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits",
      )
      .get(key);
    return Number(result?.hits ?? 0) <= capacity;
  }
  const expires = new Date((bucket + 1) * window);
  const result = await db.rateBucket.upsert({
    where: { key },
    create: { key, count: 1, expires },
    update: { count: { increment: 1 } },
  });
  if (result.count === 1 && subject === "all")
    await db.rateBucket.deleteMany({
      where: { expires: { lt: new Date() } },
      limit: 100,
    });
  return result.count <= capacity;
}
