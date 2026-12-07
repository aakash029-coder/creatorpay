import Link from "next/link";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page or creator link you requested does not exist or is currently hidden."
        action={
          <Link
            href="/"
            className="inline-flex h-10 min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Return home
          </Link>
        }
      />
    </div>
  );
}
