import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function StatusLabel({ children, neutral = false }: { children: ReactNode; neutral?: boolean }) {
  return <span className={neutral ? "status-label neutral" : "status-label"}>{children}</span>;
}
export function Feedback({ title, children, busy, onRetry }: { title: string; children?: ReactNode; busy?: boolean; onRetry?: () => void }) {
  return <section className="feedback" role={onRetry ? "alert" : "status"} aria-live="polite">
    {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
    <h1>{title}</h1>{children && <p>{children}</p>}
    {onRetry && <Button onClick={onRetry}>Try again</Button>}
  </section>;
}
