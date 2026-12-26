import { USER_ROLE, USER_STATUS } from "@cloudvault/shared";

import { env } from "../src/config/env";
import { logger } from "../src/config/logger";
import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/password";

/**
 * Creates the first administrator from the environment (PRD §4.2).
 *
 * Idempotent: an existing account with the configured email or username is left
 * untouched, so re-running the seed never resets a password or changes a role.
 * Promotion of other users is an admin action, not a seed action.
 */
async function seedAdmin(): Promise<void> {
  const { ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD } = env;

  if (
    ADMIN_EMAIL === undefined ||
    ADMIN_USERNAME === undefined ||
    ADMIN_PASSWORD === undefined
  ) {
    logger.warn(
      "ADMIN_EMAIL, ADMIN_USERNAME and ADMIN_PASSWORD are not set. No administrator was seeded.",
    );
    return;
  }

  const email = ADMIN_EMAIL.toLowerCase();
  const username = ADMIN_USERNAME.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
  });

  if (existing !== null) {
    logger.info({ userId: existing.id }, "Admin seed: account already exists, left unchanged");
    return;
  }

  const passwordHash = await hashPassword(ADMIN_PASSWORD);

  const admin = await prisma.user.create({
    data: {
      fullName: "CloudVault Administrator",
      username,
      email,
      passwordHash,
      role: USER_ROLE.ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  logger.info({ userId: admin.id }, "Admin seed: administrator created");
}

async function seedPlans(): Promise<void> {
  const plans = [
    {
      name: "Free",
      slug: "free",
      description: "500 MB of storage for personal use.",
      storageLimitBytes: BigInt(500 * 1024 * 1024),
      monthlyPrice: "0.00",
      yearlyPrice: "0.00",
    },
    {
      name: "Starter",
      slug: "starter",
      description: "2 GB of storage for individuals.",
      storageLimitBytes: BigInt(2 * 1024 * 1024 * 1024),
      monthlyPrice: "300.00",
      yearlyPrice: "3000.00",
    },
    {
      name: "Professional",
      slug: "professional",
      description: "10 GB of storage for professionals.",
      storageLimitBytes: BigInt(10 * 1024 * 1024 * 1024),
      monthlyPrice: "1000.00",
      yearlyPrice: "10000.00",
    },
    {
      name: "Business",
      slug: "business",
      description: "30 GB of storage for small teams.",
      storageLimitBytes: BigInt(30 * 1024 * 1024 * 1024),
      monthlyPrice: "2500.00",
      yearlyPrice: "25000.00",
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: {
        name: plan.name,
        slug: plan.slug,
        description: plan.description,
        storageLimitBytes: plan.storageLimitBytes,
        monthlyPrice: plan.monthlyPrice,
        yearlyPrice: plan.yearlyPrice,
        currency: "KES",
        isActive: true,
      },
    });
  }
  logger.info({ count: plans.length }, "Plan seed: plans upserted");
}

seedPlans()
  .then(() => seedAdmin())
  .catch((error: unknown) => {
    logger.error({ err: error }, "Admin seed failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
