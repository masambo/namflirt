import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function AlbumPhoto({
  src,
  name,
  index,
  full = false,
}: {
  src?: string;
  name: string;
  index: number;
  full?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed)
    return (
      <div className="album-initial grid h-full place-items-center" aria-label={name}>
        <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "?"}</span>
      </div>
    );
  return (
    <img
      src={src}
      alt={`${name}, photo ${index + 1}`}
      draggable={false}
      className={`size-full ${full ? "object-contain" : "object-cover"}`}
      onError={() => setFailed(true)}
    />
  );
}

export function ProfileAlbum({
  photos,
  name,
  caption,
}: {
  photos: string[];
  name: string;
  caption?: ReactNode;
}) {
  const [selected, setSelected] = useState(0);
  const index = Math.max(0, Math.min(selected, photos.length - 1));
  const [full, setFull] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressTap = useRef(false);
  const move = (step: number) =>
    setSelected(Math.max(0, Math.min(photos.length - 1, index + step)));
  const swipe = {
    onTouchStart(event: TouchEvent) {
      const touch = event.touches[0];
      start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      suppressTap.current = false;
    },
    onTouchEnd(event: TouchEvent) {
      if (!start.current) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.current.x,
        dy = touch.clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) {
        suppressTap.current = true;
        move(dx < 0 ? 1 : -1);
      }
    },
    onTouchCancel() {
      start.current = null;
    },
  };
  const current = photos[index];
  return (
    <Dialog open={full} onOpenChange={setFull}>
      <div className={`flex h-full min-h-0 flex-col overflow-hidden bg-[#201c1d] ${caption ? "collection-album" : ""}`}>
        {caption && current && <img aria-hidden="true" alt="" src={current} className="collection-backdrop" />}
        <div className={`relative min-h-0 flex-1 touch-pan-y touch-pinch-zoom ${caption ? "collection-print" : ""}`} {...swipe}>
          <AlbumPhoto key={current} src={current} name={name} index={index} />
          {current && (
            <DialogTrigger asChild>
              <button
                type="button"
                aria-label={`View full photo ${index + 1} of ${photos.length}`}
                onClick={(e) => {
                  if (e.detail && suppressTap.current) e.preventDefault();
                  suppressTap.current = false;
                }}
                className="absolute inset-0 grid cursor-zoom-in content-start justify-end p-3 focus-visible:outline-offset-[-4px]"
              >
                <span className="grid size-11 place-items-center rounded-full border border-white/25 bg-black/55 text-white">
                  <Expand className="size-4" />
                </span>
              </button>
            </DialogTrigger>
          )}
        </div>
        {caption && <div className="collection-caption">{caption}</div>}
        {photos.length > 1 && (
          <div className={`relative flex shrink-0 items-center gap-1 px-3 py-1 ${caption ? "collection-thumbnails" : "border-t border-white/10 bg-[#151415]"}`}>
            <div aria-label="Choose a photo" className="flex min-w-0 flex-1 overflow-x-auto">
              {photos.map((photo, i) => (
                <button
                  type="button"
                  key={photo + i}
                  onClick={() => setSelected(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === index}
                  className="grid size-11 shrink-0 place-items-center"
                >
                  <img
                    alt=""
                    src={photo}
                    className={`size-9 rounded-md object-cover ${i === index ? "ring-2 ring-primary ring-offset-1 ring-offset-black" : "opacity-65"}`}
                  />
                </button>
              ))}
            </div>
            <span aria-live="polite" className="shrink-0 px-1 font-mono text-xs text-white/70">
              {index + 1} / {photos.length}
            </span>
          </div>
        )}
      </div>
      <DialogContent
        className="album-viewer"
        aria-describedby={undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <DialogTitle className="truncate pr-16 text-base">{name}</DialogTitle>
        <div className="min-h-0 touch-pan-y touch-pinch-zoom" {...swipe}>
          <AlbumPhoto key={current} src={current} name={name} index={index} full />
        </div>
        <div className="flex items-center justify-center gap-6">
          {photos.length > 1 && (
            <button
              type="button"
              aria-label="Previous photo"
              disabled={index === 0}
              onClick={() => move(-1)}
              className="icon-button disabled:opacity-30"
            >
              <ChevronLeft />
            </button>
          )}
          <span className="font-mono text-sm" aria-live="polite">
            {index + 1} / {photos.length}
          </span>
          {photos.length > 1 && (
            <button
              type="button"
              aria-label="Next photo"
              disabled={index === photos.length - 1}
              onClick={() => move(1)}
              className="icon-button disabled:opacity-30"
            >
              <ChevronRight />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
