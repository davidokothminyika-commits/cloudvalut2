import { FileQuestion } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={FileQuestion}
      title="Page not found"
      description="The page you asked for does not exist."
      action={
        <Link
          to="/"
          className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-[transform,background-color] duration-150 ease-out hover:bg-primary-hover active:scale-[0.97] motion-reduce:active:scale-100 sm:h-10 sm:w-auto"
        >
          Back to dashboard
        </Link>
      }
    />
  );
}
