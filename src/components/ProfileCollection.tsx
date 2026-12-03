import { BadgeCheck, MapPin } from "lucide-react";
import { calcAge } from "@/lib/constants";
import { formatLocation } from "@/lib/location";
import type { Profile } from "@/lib/types";
import { ProfileAlbum } from "@/components/ProfileAlbum";

export function CollectionSwitch({
  showAbout,
  setShowAbout,
}: {
  showAbout: boolean;
  setShowAbout: (show: boolean) => void;
}) {
  return (
    <div
      className="flex items-center gap-1 rounded-full border border-white/10 p-1 md:hidden"
      aria-label="Profile view"
      role="group"
    >
      {["Photos", "About"].map((label, i) => (
        <button
          type="button"
          key={label}
          aria-pressed={showAbout === Boolean(i)}
          onClick={() => setShowAbout(Boolean(i))}
          className="rounded-full px-4 py-2 text-sm font-semibold text-white/60 aria-pressed:bg-white/12 aria-pressed:text-white"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ProfileCollection({
  profile,
  showAbout,
  livePost,
}: {
  profile: Profile;
  showAbout: boolean;
  livePost?: { town: string; chipLabel: string } | null;
}) {
  const age = calcAge(profile.dateOfBirth);
  const identity = (
    <>
      <div className="flex items-baseline gap-2">
        <h1 className="min-w-0 break-words font-serif text-[clamp(2rem,5vw,3.75rem)] italic leading-none tracking-[-.045em]">
          {profile.displayName}
          {age ? <span className="ml-2 font-sans text-[.42em] font-medium">{age}</span> : null}
        </h1>
        {profile.verified && (
          <BadgeCheck
            aria-label="Verified profile"
            className="size-5 shrink-0 self-center fill-primary text-black"
          />
        )}
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium opacity-80">
        <MapPin className="size-3.5 shrink-0" />
        {formatLocation(profile)}
      </p>
    </>
  );

  return (
    <article className="grid min-h-0 overflow-hidden rounded-xl border border-white/10 bg-[#33292a] md:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)]">
      <div className={`min-h-0 min-w-0 ${showAbout ? "hidden md:block" : ""}`}>
        <ProfileAlbum photos={profile.photos} name={profile.displayName} caption={identity} />
      </div>
      <section
        aria-label="About this member"
        className={`collection-notes min-h-0 overflow-y-auto overscroll-contain p-6 md:block md:p-8 lg:p-10 ${showAbout ? "" : "hidden"}`}
      >
        <div className="mb-5 md:hidden">{identity}</div>
        <h2 className="mb-4 border-t border-[#a78b77]/60 pt-4 text-xs font-bold uppercase tracking-[.14em]">
          About {profile.displayName.split(" ")[0]}
        </h2>
        {profile.bio && (
          <p className="whitespace-pre-line break-words font-serif text-[clamp(1.3rem,2.3vw,1.85rem)] leading-snug">
            {profile.bio}
          </p>
        )}
        {livePost && (
          <p className="my-4 inline-flex border-l-2 border-[#9d4b65] pl-3 text-sm font-semibold text-[#83374e]">
            {livePost.chipLabel} · {livePost.town}
          </p>
        )}
        <dl className="mt-5 divide-y divide-[#392721]/15">
          <Detail label="Looking for" value={profile.relationshipGoal} />
          <Detail label="Culture" value={profile.tribe} />
          <Detail label="Languages" value={profile.languages.join(", ")} />
          <Detail label="Work" value={profile.occupation} />
          <Detail label="Education" value={profile.education} />
          <Detail label="Faith" value={profile.religion} />
        </dl>
        {profile.hobbies.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-[#695950]">Interests</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {profile.hobbies.map((hobby) => (
                <li
                  key={hobby}
                  className="rounded-sm border border-[#392721]/20 px-2.5 py-1 font-serif text-base italic"
                >
                  {hobby}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </article>
  );
}

function Detail({ label, value }: { label: string; value?: string }) {
  return value ? (
    <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-3 text-sm">
      <dt className="text-[#695950]">{label}</dt>
      <dd className="break-words font-medium">{value}</dd>
    </div>
  ) : null;
}
