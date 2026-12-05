import { GRADE_STYLE, type Grade } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GradeMark({
  grade,
  size = "md",
}: {
  grade: Grade;
  size?: "sm" | "md" | "lg";
}) {
  const style = GRADE_STYLE[grade];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md font-serif font-semibold",
        size === "sm" && "h-6 w-6 text-xs",
        size === "md" && "h-8 w-8 text-sm",
        size === "lg" && "h-12 w-12 text-xl",
      )}
      style={{
        color: style.ink,
        background: style.bg,
        boxShadow: `inset 0 0 0 1px ${style.ring}`,
      }}
      aria-label={`综合评级 ${grade}`}
    >
      {grade}
    </span>
  );
}
