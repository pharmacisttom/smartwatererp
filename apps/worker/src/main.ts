import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { PrismaClient } from '@smartwater/database';

const QUEUE_NAME = 'system-maintenance';

async function main(): Promise<void> {
  const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const prisma = new PrismaClient();

  const queue = new Queue(QUEUE_NAME, { connection });
  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      if (job.name === 'cleanup-expired-sessions') {
        const deleted = await prisma.session.deleteMany({
          where: {
            OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }],
          },
        });
        console.log(JSON.stringify({ jobId: job.id, task: job.name, cleanedSessions: deleted.count }));
        return { cleanedSessions: deleted.count };
      }
      return { ok: true };
    },
    { connection, concurrency: 2 },
  );

  await queue.upsertJobScheduler(
    'periodic-session-cleanup',
    { every: 60 * 60 * 1000 },
    {
      name: 'cleanup-expired-sessions',
      data: {},
      opts: {
        removeOnComplete: 10,
        removeOnFail: 20,
      },
    },
  );

  const shutdown = async () => {
    await worker.close();
    await queue.close();
    await prisma.$disconnect();
    await connection.quit();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  console.log(JSON.stringify({ service: 'smartwater-worker', status: 'running', queue: QUEUE_NAME }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
