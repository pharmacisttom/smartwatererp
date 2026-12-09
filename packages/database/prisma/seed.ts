import { PrismaClient } from '@prisma/client';
import { seedDatabase } from '../src/seed-logic';

async function main(): Promise<void> {
  if (process.argv.includes('--test') && process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  }
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
    console.log('SmartWater ERP [DEMO] seed completed successfully.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
