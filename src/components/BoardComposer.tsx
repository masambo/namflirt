import { useEffect, useRef, useState } from "react";
import { ImagePlus, Lightbulb, Shuffle, Clock3, MapPin } from "lucide-react";
import { toast } from "sonner";
import { prepareBoardPhoto } from "@/lib/boardPhoto";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AnonymousSwitch } from "@/components/AnonymousSwitch";
import { POST_PROMPT_COUNT, postPrompt } from "../../shared/connect";
import {
  containsPhoneNumber,
  POST_CHIPS,
  POST_AUDIENCES,
  type PostAudience,
  type PostChip,
} from "../../shared/board";

export interface BoardDraft {
  town: string;
  body: string;
  chip?: PostChip;
  audience: PostAudience;
  anonymous: boolean;
}

export function BoardComposer({
  town,
  name,
  demo,
  initialChip,
  open,
  onClose,
  onPublish,
}: {
  town: string;
  name: string;
  demo: boolean;
  initialChip?: PostChip;
  open: boolean;
  onClose: () => void;
  onPublish: (fields: BoardDraft, photo: Blob | null) => Promise<boolean>;
}) {
  const [body, setBody] = useState("");
  const [selectedChip, setChip] = useState<PostChip | null>();
  const chip = selectedChip === undefined ? initialChip : (selectedChip ?? undefined);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [preparing, setPreparing] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const url = photo ? URL.createObjectURL(photo) : "";
    setPreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo]);
  const [audience, setAudience] = useState<PostAudience>("everyone");
  const [anonymous, setAnonymous] = useState(false);
  const [posting, setPosting] = useState(false);

  const [promptIndex, setPromptIndex] = useState(() =>
    Math.floor(Math.random() * POST_PROMPT_COUNT),
  );

  const prompt = postPrompt(promptIndex, town);
  const phone = containsPhoneNumber(body);

  function clearDraft() {
    setBody("");
    setPhoto(null);
    setChip(undefined);
    setAudience("everyone");
    setAnonymous(false);
  }

  async function publish() {
    setPosting(true);
    try {
      if (await onPublish({ town, body: body.trim(), chip, audience, anonymous }, photo)) {
        clearDraft();
        onClose();
      }
    } catch {
      toast.error("Post not published", { description: "Please try again." });
    } finally {
      setPosting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !posting) onClose();
      }}
    >
      <DialogContent className="board-composer gap-0 overflow-hidden border-white/10 bg-[#1c191a] p-0 text-white">
        <div className="border-b border-white/10 px-5 py-4 pr-14">
          <DialogTitle className="flex items-center gap-2 text-xl tracking-tight">
            <MapPin className="size-5 shrink-0 text-primary" />
            <span className="truncate">{demo ? "Demo post" : "Post to " + town}</span>
          </DialogTitle>
          <DialogDescription className="mt-1 flex items-center gap-1.5 text-xs text-white/65">
            <Clock3 className="size-3.5 shrink-0" />
            {demo
              ? "Only on this screen. Nothing goes live."
              : "Public for 24 hours · Replies are private"}
          </DialogDescription>
        </div>
        <fieldset
          disabled={posting}
          className="min-w-0 min-h-0 overflow-y-auto overscroll-contain px-5 py-3"
        >
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={280}
            rows={3}
            aria-label="Post text"
            placeholder={photo ? "Add a caption (optional)" : "What would you like to do together?"}
            className="block w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-base leading-relaxed placeholder:text-white/50"
          />
          <div className="mt-2 flex justify-between gap-3 text-xs text-white/60">
            <span role="status" className="text-amber-200">
              {phone && "Keep phone numbers in private chats."}
            </span>
            <span>{body.length}/280</span>
          </div>
          {!body.trim() && !photo && (
            <div className="mt-2 flex items-center gap-1 rounded-xl bg-white/[.03] py-1 pl-3 pr-1">
              <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setBody(prompt)}
                className="min-h-10 min-w-0 flex-1 px-1 text-left text-sm text-white/70 hover:text-white"
              >
                <span className="sr-only">Use this idea: </span>
                {prompt}
              </button>
              <button
                type="button"
                onClick={() => setPromptIndex(promptIndex + 1)}
                aria-label="Show another idea"
                title="Another idea"
                className="grid size-10 shrink-0 place-items-center rounded-full text-white/55 hover:bg-white/5 hover:text-white"
              >
                <Shuffle className="size-4" />
              </button>
            </div>
          )}
          {preview && (
            <img
              src={preview}
              alt="Selected board photo"
              className="mt-3 max-h-44 w-full rounded-xl bg-black/20 object-contain"
            />
          )}
          <div className="mt-2 flex items-center gap-3">
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setPreparing(true);
                try {
                  setPhoto(await prepareBoardPhoto(file));
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Choose another photo.");
                } finally {
                  setPreparing(false);
                }
              }}
            />
            <button
              type="button"
              disabled={preparing}
              onClick={() => photoInput.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ffa1bf]"
            >
              <ImagePlus className="size-4" />{" "}
              {preparing ? "Preparing photo…" : photo ? "Change photo" : "Add photo"}
            </button>
            {photo && (
              <button
                type="button"
                disabled={preparing}
                onClick={() => setPhoto(null)}
                className="min-h-11 text-sm text-white/70"
              >
                Remove photo
              </button>
            )}
          </div>
          <p className="mb-2 mt-3 text-sm font-bold">
            Add a tag <span className="font-normal text-white/55">(optional)</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {POST_CHIPS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setChip(chip === item.value ? null : item.value)}
                aria-pressed={chip === item.value}
                className="min-h-10 rounded-full border border-white/15 px-3 text-xs font-semibold text-white/80 aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-[#ff9ebd]"
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            Hoping to meet
            <select
              className="min-h-11 rounded-xl border border-white/15 bg-[#302a2c] px-3 font-medium"
              value={audience}
              onChange={(e) => setAudience(e.target.value as PostAudience)}
            >
              {POST_AUDIENCES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div className="border-t border-white/10 px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <AnonymousSwitch checked={anonymous} onChange={setAnonymous} disabled={posting} />
            <span className="min-w-0 truncate text-sm text-white/70">
              {anonymous ? "Name hidden" : "As " + name}
            </span>
          </div>
          {anonymous && photo && (
            <p className="my-1 text-xs text-amber-200">
              Your name is hidden. People may still recognize you in this photo.
            </p>
          )}

          <div className="mt-2 flex gap-3">
            <button
              type="button"
              disabled={posting || preparing}
              onClick={() => {
                clearDraft();
                onClose();
              }}
              className="min-h-11 px-1 text-sm font-semibold text-white/65"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={posting || preparing || phone || (!body.trim() && !photo)}
              onClick={() => void publish()}
              className="min-h-12 flex-1 rounded-full bg-primary px-3 text-sm font-extrabold text-black disabled:opacity-45"
            >
              {posting
                ? "Posting…"
                : demo
                  ? "Add to demo"
                  : anonymous
                    ? "Post anonymously"
                    : "Post to board"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
