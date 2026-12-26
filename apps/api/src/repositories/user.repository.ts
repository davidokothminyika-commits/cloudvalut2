import type { Prisma, User } from "@prisma/client";

import { prisma } from "../config/prisma";

/** Database access for users. No business rules live here. */
export const userRepository = {
  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  findByUsername(username: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { username } });
  },

  /** Looks up a login identifier as either an email address or a username. */
  findByIdentifier(identifier: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { username: identifier }] },
    });
  },

  create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  },

  update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return prisma.user.update({ where: { id }, data });
  },

  /**
   * Increments authVersion so existing access tokens become stale
   * (ADR 0002). Optionally applies other field changes in the same write.
   */
  bumpAuthVersion(
    id: string,
    data: Omit<Prisma.UserUpdateInput, "authVersion"> = {},
  ): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { ...data, authVersion: { increment: 1 } },
    });
  },
};
