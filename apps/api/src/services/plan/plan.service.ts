import { prisma } from "../../config/prisma";

export interface PlanDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  storageLimitBytes: number;
  monthlyPrice: string;
  yearlyPrice: string;
  currency: string;
  isActive: boolean;
}

export const planService = {
  async listActive(): Promise<PlanDto[]> {
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { storageLimitBytes: "asc" },
    });
    return plans.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      storageLimitBytes: Number(p.storageLimitBytes),
      monthlyPrice: p.monthlyPrice.toString(),
      yearlyPrice: p.yearlyPrice.toString(),
      currency: p.currency,
      isActive: p.isActive,
    }));
  },

  async getBySlug(slug: string) {
    return prisma.plan.findUnique({ where: { slug } });
  },

  async getById(id: string): Promise<PlanDto | null> {
    const plan = await prisma.plan.findUnique({ where: { id } });
    if (plan === null) {
      return null;
    }
    return {
      id: plan.id,
      name: plan.name,
      slug: plan.slug,
      description: plan.description,
      storageLimitBytes: Number(plan.storageLimitBytes),
      monthlyPrice: plan.monthlyPrice.toString(),
      yearlyPrice: plan.yearlyPrice.toString(),
      currency: plan.currency,
      isActive: plan.isActive,
    };
  },
};
