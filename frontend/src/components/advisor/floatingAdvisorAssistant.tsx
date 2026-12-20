import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Bot, MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { AdvisorConversationExperience } from "@/components/advisor/advisorConversationExperience";

export function FloatingAdvisorAssistant() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const isFullAdvisorPage = location.pathname === "/dashboard/smart-advisor";

  if (isFullAdvisorPage) return null;

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open EV-LITE Smart Advisor assistant"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-40 flex size-14 items-center justify-center rounded-full bg-ev-navy text-white shadow-xl shadow-slate-900/20 hover:bg-slate-800 focus-visible:ring-4 focus-visible:ring-emerald-200"
      >
        <MessageCircle className="size-6" aria-hidden="true" />
        <span className="sr-only">Smart Advisor</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="fixed inset-0 z-[70] flex h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-white p-0 shadow-2xl sm:inset-auto sm:bottom-4 sm:right-4 sm:top-auto sm:left-auto sm:h-[min(680px,calc(100dvh-2rem))] sm:w-[min(430px,calc(100vw-2rem))] sm:max-w-none sm:translate-x-0 sm:translate-y-0 sm:rounded-2xl sm:border sm:border-slate-200"
        >
          <DialogTitle className="sr-only">EV-LITE Smart Advisor assistant</DialogTitle>
          <DialogDescription className="sr-only">Ask charging and vehicle questions in the same saved conversation used on the full Smart Advisor page.</DialogDescription>
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-ev-navy px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300"><Bot className="size-5" aria-hidden="true" /></span>
                <div>
                  <p className="text-sm font-semibold">Smart Advisor</p>
                  <p className="text-xs text-white/70">Your EV-LITE conversation</p>
                </div>
              </div>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close Smart Advisor assistant" className="text-white hover:bg-white/10 hover:text-white"><X className="size-4" aria-hidden="true" /></Button>
            </div>
            <AdvisorConversationExperience variant="compact" onOpenFullPage={() => setOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
