import type { UserRole, UserStatus } from "@cloudvault/shared";

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  authVersion: number;
  emailVerifiedAt: Date | null;
  storageUsedBytes: bigint;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      /** Refresh-token row backing the current request, when known. */
      sessionId?: string;
    }
  }
}
