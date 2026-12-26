import type {
  ApiSuccess,
  CreateFolderInput,
  FileDto,
  FolderDto,
  FolderFilesQuery,
  ListFoldersQuery,
  RenameFolderInput,
} from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { fileService } from "../services/files/file.service";
import { folderService } from "../services/files/folder.service";
import { AppError } from "../utils/app-error";

function folderIdFrom(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) {
    throw AppError.badRequest("Invalid folder id");
  }
  return id;
}

export const folderController = {
  async create(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as CreateFolderInput;
    const folder = await folderService.createFolder(user.id, input);

    const body: ApiSuccess<FolderDto> = {
      success: true,
      message: "Folder created",
      data: folder,
    };
    res.status(201).json(body);
  },

  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as ListFoldersQuery;
    const result = await folderService.listFolders(user.id, query);

    const body: ApiSuccess<FolderDto[]> = {
      success: true,
      message: "Folders",
      data: result.folders,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async details(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const folder = await folderService.getFolder(user.id, folderIdFrom(req));

    const body: ApiSuccess<FolderDto> = {
      success: true,
      message: "Folder details",
      data: folder,
    };
    res.status(200).json(body);
  },

  async rename(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as RenameFolderInput;
    const folder = await folderService.renameFolder(user.id, folderIdFrom(req), input);

    const body: ApiSuccess<FolderDto> = {
      success: true,
      message: "Folder renamed",
      data: folder,
    };
    res.status(200).json(body);
  },

  async remove(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const folder = await folderService.deleteFolder(user.id, folderIdFrom(req));

    const body: ApiSuccess<FolderDto> = {
      success: true,
      message: "Folder moved to Trash",
      data: folder,
    };
    res.status(200).json(body);
  },

  async permanentDelete(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const result = await folderService.permanentlyDeleteFolder(user.id, folderIdFrom(req));

    const body: ApiSuccess<{ id: string }> = {
      success: true,
      message: "Folder permanently deleted",
      data: result,
    };
    res.status(200).json(body);
  },

  async files(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const folder = await folderService.getFolder(user.id, folderIdFrom(req));
    const query = req.query as unknown as FolderFilesQuery;

    const result = await fileService.listFiles(user.id, {
      page: query.page,
      pageSize: query.pageSize,
      sort: query.sort,
      dir: query.dir,
      ...(query.category !== undefined ? { category: query.category } : {}),
      ...(query.favorite !== undefined ? { favorite: query.favorite } : {}),
      ...(query.q !== undefined ? { q: query.q } : {}),
      folderId: folder.id,
    });

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: "Folder files",
      data: result.files,
      meta: result.meta,
    };
    res.status(200).json(body);
  },
};
