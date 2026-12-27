import type { ApiSuccess, NotificationDto } from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { notificationService } from "../services/notification/notification.service";
import { AppError } from "../utils/app-error";

export const notificationController = {
  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as {
      page?: number;
      pageSize?: number;
      unreadOnly?: boolean;
    };
    const result = await notificationService.list(user.id, {
      page: Number(query.page ?? 1),
      pageSize: Number(query.pageSize ?? 25),
      ...(query.unreadOnly !== undefined ? { unreadOnly: query.unreadOnly } : {}),
    });
    const data: NotificationDto[] = result.notifications.map((n) => ({
      id: n.id,
      type: String(n.type),
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));
    const body: ApiSuccess<NotificationDto[]> = {
      success: true,
      message: "Notifications",
      data,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async unreadCount(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const count = await notificationService.unreadCount(user.id);
    const body: ApiSuccess<{ count: number }> = {
      success: true,
      message: "Unread count",
      data: { count },
    };
    res.status(200).json(body);
  },

  async markRead(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const id = req.params.id;
    if (typeof id !== "string" || id.length === 0) {
      throw AppError.badRequest("Invalid notification id");
    }
    await notificationService.markRead(user.id, id);
    const body: ApiSuccess<{ updated: boolean }> = {
      success: true,
      message: "Marked as read",
      data: { updated: true },
    };
    res.status(200).json(body);
  },

  async markAllRead(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    await notificationService.markAllRead(user.id);
    const body: ApiSuccess<{ updated: boolean }> = {
      success: true,
      message: "All marked as read",
      data: { updated: true },
    };
    res.status(200).json(body);
  },

  async delete(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const id = req.params.id;
    if (typeof id !== "string" || id.length === 0) {
      throw AppError.badRequest("Invalid notification id");
    }
    await notificationService.delete(user.id, id);
    const body: ApiSuccess<{ deleted: boolean }> = {
      success: true,
      message: "Notification deleted",
      data: { deleted: true },
    };
    res.status(200).json(body);
  },
};