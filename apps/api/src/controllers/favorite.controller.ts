import type {
  ApiSuccess,
  FileDto,
  ListFavoritesQuery,
} from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { fileService } from "../services/files/file.service";
import { AppError } from "../utils/app-error";

function fileIdFrom(req: Request): string {
  const id = req.params.fileId;
  if (typeof id !== "string" || id.length === 0) {
    throw AppError.badRequest("Invalid file id");
  }
  return id;
}

export const favoriteController = {
  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as ListFavoritesQuery;
    const result = await fileService.listFavorites(user.id, query);

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: "Favorites",
      data: result.files,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async add(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const result = await fileService.addFavorite(user.id, fileIdFrom(req));

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: result.created ? "Added to favorites" : "Already in favorites",
      data: result.file,
    };
    res.status(result.created ? 201 : 200).json(body);
  },

  async remove(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const file = await fileService.removeFavorite(user.id, fileIdFrom(req));

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "Removed from favorites",
      data: file,
    };
    res.status(200).json(body);
  },
};
