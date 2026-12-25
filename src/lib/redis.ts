import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";

const globalForRedis = globalThis as typeof globalThis & {
  __jobAgentRedis?: Redis;
  __jobAgentRedisFailed?: boolean;
};

export function getRedis(): Redis {
  if (!globalForRedis.__jobAgentRedis) {
    const client = new Redis(REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      connectTimeout: 5000,
      retryStrategy(times) {
        if (times > 5) {
          globalForRedis.__jobAgentRedisFailed = true;
        }
        return Math.min(times * 500, 10000);
      },
      lazyConnect: true,
    });

    client.on("ready", () => {
      globalForRedis.__jobAgentRedisFailed = false;
    });

    client.on("error", (err) => {
      globalForRedis.__jobAgentRedisFailed = true;
      console.error("[Redis] Connection error:", err.message);
    });

    client.on("end", () => {
      globalForRedis.__jobAgentRedisFailed = true;
    });

    globalForRedis.__jobAgentRedis = client;
  }
  return globalForRedis.__jobAgentRedis;
}

export function isRedisAvailable(): boolean {
  return !globalForRedis.__jobAgentRedisFailed;
}

export async function closeRedis(): Promise<void> {
  if (globalForRedis.__jobAgentRedis) {
    await globalForRedis.__jobAgentRedis.quit().catch(() => {});
    globalForRedis.__jobAgentRedis = undefined;
    globalForRedis.__jobAgentRedisFailed = false;
  }
}
