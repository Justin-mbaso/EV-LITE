import { cn } from "@/lib/utils";

type BrandLogoProps = {
  variant?: "full" | "mark";
  surface?: "light" | "dark";
  className?: string;
  decorative?: boolean;
};

// Use the supplied outlined artwork; the wordmark is never typeset by the app.
export function BrandLogo({ variant = "full", surface = "light", className, decorative = false }: BrandLogoProps) {
  const filename = variant === "mark"
    ? `mark-${surface === "dark" ? "white" : "green"}`
    : `logo-${surface}`;
  return <img
    src={`/brand/${filename}.svg`}
    alt={decorative ? "" : "EV-LITE"}
    aria-hidden={decorative || undefined}
    width={variant === "mark" ? 875 : 2040}
    height={variant === "mark" ? 475 : 500}
    className={cn("brand-logo", variant === "mark" && "brand-logo-mark", className)}
  />;
}
