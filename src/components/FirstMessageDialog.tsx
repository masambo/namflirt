import { useState } from "react";
import { AnonymousSwitch } from "@/components/AnonymousSwitch";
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
  starter,
  anonymous,
  busy,
  onOpenChange,
  onAnonymousChange,
  onSend,
}: {
  open: boolean;
  title: string;
  description: string;
  starter?: string;
  anonymous: boolean;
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <AnonymousSwitch checked={anonymous} onChange={onAnonymousChange} disabled={busy} />
          <span className="text-xs text-white/65" aria-live="polite">
            {anonymous ? "Your name is hidden" : "Your name is visible"}
          </span>
        </div>
        {starter && !text && (
          <button
            type="button"
            onClick={() => setText(starter)}
            className="rounded-lg border border-white/15 px-3 py-2 text-left text-sm text-white/75 hover:bg-white/5"
          >
            <span className="block text-xs text-primary">Use this opener</span>
            {starter}
          </button>
        )}
        <textarea
          aria-label="First message"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Say hello"
          className="field-input mt-2 min-h-28 w-full resize-none rounded-2xl px-4 py-3"
        />
        <DialogFooter className="mt-4">
          <button
            type="button"
            disabled={busy || !text.trim()}
            onClick={() => onSend(text.trim())}
            className="button-primary w-full justify-center disabled:opacity-40"
          >
            {busy ? "Sending…" : anonymous ? "Send anonymously" : "Send message"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
