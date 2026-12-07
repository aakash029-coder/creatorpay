import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  headingLevel: Heading = "h3",
}: EmptyStateProps) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <Icon aria-hidden="true" className="h-6 w-6" />
        </div>
        <Heading className="text-base font-semibold text-foreground">{title}</Heading>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
        {action ? <div className="mt-5">{action}</div> : null}
      </CardContent>
    </Card>
  );
}
