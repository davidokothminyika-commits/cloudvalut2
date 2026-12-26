import type { FileCategory } from "@cloudvault/shared";

import { CATEGORY_ICONS } from "../file-format";

interface FileIconProps {
  category: FileCategory;
  className?: string;
}

/** Category icon used next to file and folder names. */
export function FileIcon({ category, className }: FileIconProps) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <Icon
      className={className ?? "h-5 w-5 shrink-0 text-muted"}
      strokeWidth={1.75}
      aria-hidden="true"
    />
  );
}
