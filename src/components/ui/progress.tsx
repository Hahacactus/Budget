"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0..100
  tint?: string;
}

export const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value, tint, ...props }, ref) => {
    const pct = Math.min(100, Math.max(0, value));
    return (
      <div
        ref={ref}
        className={cn(
          "h-2 w-full overflow-hidden rounded-full bg-secondary/80",
          className
        )}
        {...props}
      >
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-spring-soft"
          style={{
            width: `${pct}%`,
            background: tint ?? "hsl(var(--primary))",
          }}
        />
      </div>
    );
  }
);
Progress.displayName = "Progress";
