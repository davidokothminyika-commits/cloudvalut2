/** Share link metadata returned to the owning user. The plaintext token is never re-issued. */
export interface ShareLinkDto {
  id: string;
  fileId: string;
  fileName: string;
  hasPassword: boolean;
  expiresAt: string | null;
  downloadLimit: number | null;
  downloadCount: number;
  isActive: boolean;
  createdAt: string;
}

/** Response of POST /shares: includes the one-time plaintext token. */
export interface CreateShareResult {
  shareLink: ShareLinkDto;
  token: string;
  url: string;
}

/** Public view of a shared file (PRD §8). */
export interface SharedFileDto {
  fileName: string;
  mimeType: string;
  size: number;
  requiresPassword: boolean;
  expiresAt: string | null;
  downloadLimit: number | null;
  downloadCount: number;
  isActive: boolean;
}

/** In-app notification returned to clients (PRD §11). */
export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}