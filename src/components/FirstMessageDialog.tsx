import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function FirstMessageDialog({
  open,
  title,
  description,
  anonymous,
  showAnonymousToggle = true,
  busy,
  onOpenChange,
  onAnonymousChange,
  onSend,
}: {
  open: boolean;
  title: string;
  description: string;
  anonymous: boolean;
  showAnonymousToggle?: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onAnonymousChange: (anonymous: boolean) => void;
  onSend: (body: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setText("");
        onOpenChange(next);
      }}
    >
      <DialogContent className="border-white/10 bg-[#191917] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-white/45">{description}</DialogDescription>
        </DialogHeader>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Say hello"
          className="field-input mt-2 min-h-28 w-full resize-none rounded-2xl px-4 py-3"
        />
        {showAnonymousToggle ? (
          <button
            type="button"
            onClick={() => onAnonymousChange(!anonymous)}
            className={`tap mt-3 rounded-full border px-3 py-2 text-xs font-semibold ${
              anonymous ? "border-primary bg-primary/15 text-white" : "border-white/10 text-white/55"
            }`}
          >
            {anonymous ? "Sending anonymously" : "Send as yourself"}
          </button>
        ) : null}
        <DialogFooter className="mt-4">
          <button
            type="button"
            disabled={busy || !text.trim()}
            onClick={() => onSend(text.trim())}
            className="button-primary w-full justify-center disabled:opacity-40"
          >
            {busy ? "Sending…" : "Send"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
