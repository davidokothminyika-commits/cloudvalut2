import { z } from "zod";

import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../constants/api.js";

const pageSchema = z.coerce.number().int().min(1).default(DEFAULT_PAGE);
const pageSizeSchema = z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE);

export const createShareSchema = z
  .object({
    fileId: z.string().uuid("fileId must be a UUID"),
    password: z.string().min(1).max(128).optional(),
    expiresAt: z.string().datetime().optional(),
    downloadLimit: z.number().int().positive().max(1000000).optional(),
  })
  .strict();

export type CreateShareInput = z.infer<typeof createShareSchema>;

export const shareTokenParamsSchema = z.object({
  token: z.string().min(1).max(256),
});

export type ShareTokenParams = z.infer<typeof shareTokenParamsSchema>;

export const shareIdParamsSchema = z.object({
  id: z.string().uuid("Invalid share id"),
});

export type ShareIdParams = z.infer<typeof shareIdParamsSchema>;

export const verifySharePasswordSchema = z
  .object({
    password: z.string().min(1).max(128),
  })
  .strict();

export type VerifySharePasswordInput = z.infer<typeof verifySharePasswordSchema>;

export const listSharesQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
  })
  .strict();

export type ListSharesQuery = z.infer<typeof listSharesQuerySchema>;

export const listNotificationsQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    unreadOnly: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
  })
  .strict();

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

export const notificationIdParamsSchema = z.object({
  id: z.string().uuid("Invalid notification id"),
});

export type NotificationIdParams = z.infer<typeof notificationIdParamsSchema>;