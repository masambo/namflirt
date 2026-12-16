import { useState } from "react";
import { Sparkles } from "lucide-react";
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
  starters = [],
  anonymous,
  busy,
  onOpenChange,
  onAnonymousChange,
  onSend,
}: {
  open: boolean;
  title: string;
  description: string;
  starters?: string[];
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
          <DialogDescription className="text-white/45 [overflow-wrap:anywhere]">
            {description}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <AnonymousSwitch checked={anonymous} onChange={onAnonymousChange} disabled={busy} />
          <span className="text-xs text-white/65" aria-live="polite">
            {anonymous ? "Your name is hidden" : "Your name is visible"}
          </span>
        </div>
        {starters.length > 0 && (
          <div role="group" aria-label="Opener ideas">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-white/55">
              <Sparkles className="size-3.5 text-primary" /> Tap an opener, then make it yours
            </p>
            <div className="flex flex-wrap gap-2">
              {starters.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={busy}
                  aria-pressed={text === starter}
                  onClick={() => setText(starter)}
                  className="tap rounded-2xl border border-white/12 px-3 py-2 text-left text-[13px] leading-snug text-white/80 hover:border-primary/50 hover:bg-primary/[.06] aria-pressed:border-primary aria-pressed:text-white"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}
        <textarea
          aria-label="First message"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={1000}
          rows={4}
          placeholder="Say hello"
          className="field-input mt-1 min-h-28 w-full resize-none rounded-2xl px-4 py-3"
        />
        <DialogFooter className="mt-2">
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
