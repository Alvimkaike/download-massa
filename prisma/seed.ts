import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  await db.plan.upsert({
    where: { slug: "free" },
    update: {},
    create: {
      slug: "free",
      name: "Free",
      monthlyContentLimit: 50,
      maxMonitoredProfiles: 1,
      maxConcurrency: 1,
      storageLimitBytes: BigInt(1024 * 1024 * 1024), // 1 GB
      monthlyCredits: 100,
      priceCents: 0,
    },
  });

  await db.plan.upsert({
    where: { slug: "pro" },
    update: {},
    create: {
      slug: "pro",
      name: "Pro",
      monthlyContentLimit: 1000,
      maxMonitoredProfiles: 10,
      maxConcurrency: 3,
      storageLimitBytes: BigInt(50 * 1024 * 1024 * 1024), // 50 GB
      monthlyCredits: 2000,
      priceCents: 0,
    },
  });

  await db.plan.upsert({
    where: { slug: "business" },
    update: {},
    create: {
      slug: "business",
      name: "Business",
      monthlyContentLimit: 10000,
      maxMonitoredProfiles: 100,
      maxConcurrency: 10,
      storageLimitBytes: BigInt(500 * 1024 * 1024 * 1024), // 500 GB
      monthlyCredits: 20000,
      priceCents: 0,
    },
  });

  await db.platform.upsert({
    where: { slug: "mock" },
    update: {},
    create: {
      slug: "mock",
      name: "Plataforma de teste (Mock)",
      providerKey: "mock",
      isEnabled: true,
      rateLimitPerMinute: 60,
    },
  });
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
