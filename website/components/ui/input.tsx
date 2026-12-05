import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-10 w-full rounded-full border border-[#e3dacb] bg-white/80 px-4 text-sm text-[#1c1916] outline-none transition placeholder:text-[#9a9084] focus:border-[#8f2d2d]/40 focus:ring-2 focus:ring-[#8f2d2d]/15",
        className,
      )}
      {...props}
    />
  );
}
