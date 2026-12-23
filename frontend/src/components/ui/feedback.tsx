import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";

export function StatusLabel({ children, neutral = false }: { children: ReactNode; neutral?: boolean }) {
  return <span className={neutral ? "status-label neutral" : "status-label"}>{children}</span>;
}
export function Feedback({ title, children, busy, onRetry, branded = false }: { title: string; children?: ReactNode; busy?: boolean; onRetry?: () => void; branded?: boolean }) {
  return <section className="feedback" role={onRetry ? "alert" : "status"} aria-live="polite">
    {branded && <BrandLogo variant="mark" />}
    {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
    <h1>{title}</h1>{children && <p>{children}</p>}
    {onRetry && <Button onClick={onRetry}>Try again</Button>}
  </section>;
}
