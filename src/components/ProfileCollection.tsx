import { BadgeCheck, MapPin } from "lucide-react";
import { calcAge, RELATIONSHIP_GOALS } from "@/lib/constants";
import { formatLocation } from "@/lib/location";
import type { Profile } from "@/lib/types";
import { ProfileAlbum } from "@/components/ProfileAlbum";

export function ProfileCollection({
  profile,
  viewer,
  livePost,
}: {
  profile: Profile;
  viewer?: Profile | null;
  livePost?: { town: string; chipLabel: string } | null;
}) {
  const age = calcAge(profile.dateOfBirth);
  const goal = RELATIONSHIP_GOALS.find((item) => item.value === profile.relationshipGoal)?.label;
  const shared = new Set(viewer?.hobbies.map((item) => item.toLowerCase()));
  const identity = (
    <>
      <div className="flex items-baseline gap-2">
        <h1 className="min-w-0 [overflow-wrap:anywhere] text-[clamp(1.8rem,5vw,3.5rem)] font-bold leading-none tracking-[-.045em]">
          {profile.displayName}
          {age ? <span className="ml-2 font-sans text-[.62em] font-medium">{age}</span> : null}
        </h1>
        {profile.verified && (
          <BadgeCheck
            aria-label="Verified profile"
            className="size-5 shrink-0 self-center fill-primary text-black"
          />
        )}
      </div>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium opacity-90 [overflow-wrap:anywhere]">
        <MapPin className="size-3.5 shrink-0" />
        {formatLocation(profile)}
      </p>
    </>
  );

  return (
    <article className="profile-spread grid min-w-0 min-h-0 overflow-hidden rounded-3xl border border-white/10 bg-[#302426] md:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)]">
      <div className="min-h-0 min-w-0">
        <ProfileAlbum photos={profile.photos} name={profile.displayName} caption={identity} />
      </div>
      <section
        aria-label="About this member"
        className="collection-notes min-w-0 min-h-0 p-5 [overflow-wrap:anywhere] md:overflow-y-auto md:p-8 lg:p-10"
      >
        <h2 className="mb-3 text-xs font-extrabold uppercase tracking-[.14em] text-[#894658]">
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
        {profile.hobbies.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-[#695950]">Interests</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {profile.hobbies.map((hobby) => (
                <li
                  key={hobby}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium ${shared.has(hobby.toLowerCase()) ? "border-[#973552]/30 bg-[#ffccd8] text-[#7c1c3e]" : "border-[#392721]/20"}`}
                >
                  {shared.has(hobby.toLowerCase()) && "Both into "}
                  {hobby}
                </li>
              ))}
            </ul>
          </div>
        )}
        <dl className="mt-5 divide-y divide-[#392721]/15">
          <Detail label="Looking for" value={goal ?? profile.relationshipGoal} />
          <Detail label="Culture" value={profile.tribe} />
          <Detail label="Languages" value={profile.languages.join(", ")} />
          <Detail label="Work" value={profile.occupation} />
          <Detail label="Education" value={profile.education} />
          <Detail label="Faith" value={profile.religion} />
        </dl>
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
