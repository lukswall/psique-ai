import * as React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

import { cn } from "@/lib/utils";

type AlertTone = "error" | "success" | "info";

const toneClasses: Record<AlertTone, string> = {
  error: "border-destructive/30 bg-destructive/5 text-destructive",
  success: "border-emerald-600/30 bg-emerald-600/5 text-emerald-800 dark:text-emerald-300",
  info: "border-border bg-muted/50 text-foreground",
};

const icons = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

interface AlertProps extends React.ComponentProps<"div"> {
  tone?: AlertTone;
}

function Alert({ className, tone = "info", children, ...props }: AlertProps) {
  const Icon = icons[tone];
  return (
    <div
      data-slot="alert"
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-1">{children}</div>
    </div>
  );
}

export { Alert };
