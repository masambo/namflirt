import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { useClerk } from "@clerk/react";
import {
  BadgeCheck,
  CalendarCheck,
  Crown,
  Edit3,
  LogOut,
  MapPin,
  Settings,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { calcAge } from "@/lib/constants";
import { formatLocation } from "@/lib/location";
import { resolvePlan } from "@/lib/plans";
import type { Profile } from "@/lib/types";
import { Brand } from "@/components/Brand";
import { PhotoCover } from "@/components/MemberPhoto";
import { VerificationCard } from "@/components/VerificationCard";
import { InstallApp } from "@/components/InstallApp";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/me")({ component: Me });

function Me() {
  const profile = useQuery(api.profiles.viewer, {}) as Profile | null | undefined;
  const posts = useQuery(api.posts.mine, {}) as
    | { _id: string; body: string; town: string; chipLabel: string; messageCount?: number; removed: boolean; anonymous: boolean }[]
    | undefined;
  const setEmailNotifications = useMutation(api.profiles.setEmailNotifications);
  const setSearchVisibility = useMutation(api.profiles.setSearchVisibility);
  const removePost = useMutation(api.posts.remove);
  const adminAccess = useQuery(api.admin.access, {}) as { isAdmin: boolean } | undefined;
  const { signOut } = useClerk();
  const navigate = useNavigate();
  if (!profile)
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-white/30">
        Loading profile...
      </div>
    );
  const plan = resolvePlan(profile.plan);

  return (
    <main className="page-enter app-page page-width max-w-6xl">
      <div className="pt-4">
        <InstallApp />
      </div>
      <header className="flex items-center justify-between py-6 md:py-8">
        <div className="lg:hidden">
          <Brand to="/board" />
        </div>
        <Link to="/edit-profile" className="button-ghost">
          <Edit3 className="h-4 w-4" /> Edit profile
        </Link>
      </header>
      <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <section className="relative min-h-[55dvh] overflow-hidden rounded-3xl border border-white/10 bg-[#1b1b18] sm:min-h-[620px] sm:rounded-[2.5rem]">
          <PhotoCover src={profile.photos[0]} name={profile.displayName} alt={profile.displayName} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/25" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 break-words text-[clamp(2rem,9vw,2.75rem)] font-semibold tracking-[-.065em] sm:text-5xl">
                {profile.displayName}, {calcAge(profile.dateOfBirth)}
              </h1>
              {profile.verified ? <BadgeCheck className="h-6 w-6 fill-primary text-black" /> : null}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-white/55">
              <MapPin className="h-4 w-4" /> {formatLocation(profile)}
            </p>
          </div>
        </section>
        <section className="space-y-4 pb-20">
          <div className="rounded-2xl border border-white/8 bg-[#191917] p-5 sm:rounded-[2rem] sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="eyebrow">Your profile</p>
              <Link
                to="/plans"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[.045] px-3 py-1.5 text-[11px] font-black uppercase tracking-[.12em] text-white/55"
              >
                <Crown className="h-3.5 w-3.5 text-primary" /> {plan.name}
              </Link>
            </div>
            <h2 className="mt-4 break-words text-[clamp(1.75rem,8vw,2.25rem)] font-semibold tracking-[-.055em] sm:text-4xl">
              Looking good, {profile.displayName.split(" ")[0]}.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/40">
              Keep your profile current. Small details give the right person a much better way to
              say hello.
            </p>
            {plan.id === "premium" ? (
              <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-white">
                    <CalendarCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-black text-white">
                      Congratulations, your 30-day Premium trial is active.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-white/50">
                      Enjoy all Premium benefits during your trial.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
            <div className="mt-7 grid grid-cols-3 gap-2">
              <Stat value={profile.photos.length} label="Photos" />
              <Stat value={profile.languages.length} label="Languages" />
              <Stat value={profile.hobbies.length} label="Interests" />
            </div>
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#191917] p-5 sm:rounded-[2rem] sm:p-7">
            <p className="eyebrow">About you</p>
            <p className="mt-4 text-xl leading-relaxed text-white/75">{profile.bio}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {profile.hobbies.map((hobby) => (
                <span key={hobby} className="profile-chip">
                  {hobby}
                </span>
              ))}
            </div>
          </div>
          <VerificationCard />
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#191917] p-5">
            <div>
              <p className="text-sm font-semibold text-white">Email activity alerts</p>
              <p className="mt-1 text-xs leading-relaxed text-white/45">
                Get an email when someone messages you.
              </p>
            </div>
            <Switch
              aria-label="Email activity alerts"
              checked={profile.emailNotifications !== false}
              onCheckedChange={(enabled) => void setEmailNotifications({ enabled })}
            />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#191917] p-5">
            <div>
              <p className="text-sm font-semibold text-white">Visible in search</p>
              <p className="mt-1 text-xs leading-relaxed text-white/45">
                Hidden members can still post and reply. They do not appear when someone browses People.
              </p>
            </div>
            <Switch
              aria-label="Visible in search"
              checked={profile.searchVisible !== false}
              onCheckedChange={(visible) => void setSearchVisibility({ visible })}
            />
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#191917] p-5">
            <p className="text-sm font-semibold text-white">My posts</p>
            <div className="mt-4 space-y-3">
              {posts?.length ? (
                posts.map((post) => (
                  <div key={post._id} className="rounded-xl bg-white/[.035] p-3">
                    <p className="text-sm text-white/80">{post.body}</p>
                    <div className="mt-2 flex items-center justify-between gap-3 text-xs text-white/40">
                      <span>
                        {post.town} · {post.chipLabel}
                        {post.anonymous ? " · Anonymous" : ""}
                        {post.removed ? " · Removed" : ""} · {post.messageCount ?? 0} messaged
                      </span>
                      {post.removed ? null : (
                        <button
                          type="button"
                          onClick={() => void removePost({ postId: post._id })}
                          className="inline-flex items-center gap-1 font-semibold hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-white/40">You have not posted yet. Posts stay up for 24 hours.</p>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {adminAccess?.isAdmin ? (
              <Link to="/admin" className="settings-row sm:col-span-2">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                <span>Admin dashboard</span>
              </Link>
            ) : null}
            <Link to="/edit-profile" className="settings-row">
              <Settings className="h-4 w-4" />
              <span>Edit preferences</span>
            </Link>
            <Link to="/plans" className="settings-row sm:col-span-2">
              <Crown className="h-4 w-4" />
              <span>Premium trial</span>
              <span className="ml-auto text-xs text-white/30">{plan.name}</span>
            </Link>
          </div>
          <button
            onClick={async () => {
              await signOut();
              await navigate({ to: "/" });
            }}
            className="settings-row w-full text-white/45 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </section>
      </div>
    </main>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/[.035] p-4 text-center">
      <p className="text-2xl font-semibold tracking-[-.05em] sm:text-3xl">{value}</p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[.14em] text-white/25">
        {label}
      </p>
    </div>
  );
}
