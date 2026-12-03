import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const reasons = [
  { value: "fake_profile", label: "Fake profile" },
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam" },
  { value: "inappropriate", label: "Inappropriate" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof reasons)[number]["value"];

export function ReportDialog({
  open,
  title,
  busy,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  title: string;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (reason: ReportReason, details: string) => void;
}) {
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [details, setDetails] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-[#191917] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-white/45">
            Namflirt can see the account behind an anonymous post. The town cannot.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-3 grid gap-2">
          {reasons.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setReason(item.value)}
              className={`rounded-xl border px-3 py-2 text-left text-sm ${
                reason === item.value
                  ? "border-primary bg-primary/15"
                  : "border-white/10 text-white/70"
              }`}
            >
              {item.label}
            </button>
          ))}
          <textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="What happened?"
            className="field-input min-h-20 w-full resize-none rounded-2xl px-4 py-3"
          />
        </div>
        <DialogFooter className="mt-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => onSubmit(reason, details.trim())}
            className="button-primary w-full justify-center disabled:opacity-40"
          >
            {busy ? "Sending…" : "Submit report"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
