export function PhotoCover({
  src,
  name,
  alt,
  className = "",
  imageClassName = "",
  loading,
}: {
  src?: string;
  name: string;
  alt?: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
}) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div className={`absolute inset-0 overflow-hidden ${className}`}>
      {src ? (
        <img
          src={src}
          alt={alt ?? ""}
          loading={loading}
          className={`h-full w-full object-cover ${imageClassName}`}
        />
      ) : (
        <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_28%_18%,rgba(255,79,135,.48),transparent_46%),linear-gradient(165deg,#3a2a32_0%,#161614_72%)]">
          <span className="text-[clamp(2.4rem,8vw,4.5rem)] font-semibold tracking-[-.06em] text-white/80">
            {letter}
          </span>
        </div>
      )}
    </div>
  );
}

export function MemberAvatar({
  src,
  name,
  className = "",
  fallbackClassName = "text-sm",
}: {
  src?: string;
  name: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <div className={`overflow-hidden bg-[#241c20] ${className}`}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span
          className={`grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(255,79,135,.5),transparent_58%)] font-semibold text-white/80 ${fallbackClassName}`}
        >
          {letter}
        </span>
      )}
    </div>
  );
}
