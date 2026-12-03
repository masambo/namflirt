import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "convex/react";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { MemberAvatar } from "@/components/MemberPhoto";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface NotificationItem {
  _id: string;
  type: "like" | "match" | "message";
  actorProfileId?: string;
  conversationId?: string;
  messagePreview?: string;
  read: boolean;
  createdAt: number;
  anonymous?: boolean;
  anonymousLabel?: string;
  actor: Profile | null;
}

interface NotificationResult {
  items: NotificationItem[];
  unreadCount: number;
}

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const result = useQuery(api.notifications.list, {}) as NotificationResult | undefined;
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const unread = result?.unreadCount ?? 0;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="relative grid size-11 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/8 hover:text-white data-[state=open]:bg-primary/12 data-[state=open]:text-primary"
          aria-label={unread ? `Alerts, ${unread} unread` : "Alerts"}
          title="Alerts"
        >
          <Bell className="size-5" aria-hidden="true" />
          {unread ? (
            <span
              aria-hidden="true"
              className="absolute right-0.5 top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-black ring-2 ring-[#131311]"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="alerts-sheet flex w-[min(94vw,440px)] flex-col gap-0 border-white/10 bg-[#151513] p-0 sm:max-w-[440px]"
      >
        <SheetHeader className="border-b border-white/8 px-5 pb-5 pt-6 text-left">
          <div className="flex items-start justify-between gap-4 pr-8">
            <div>
              <SheetTitle className="text-2xl tracking-[-.04em]">Alerts</SheetTitle>
              <SheetDescription className="sr-only">Recent messages and requests.</SheetDescription>
            </div>
            {unread ? (
              <button
                type="button"
                onClick={() => void markAllRead({})}
                className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary hover:text-white"
              >
                <CheckCheck className="size-4" /> Mark all read
              </button>
            ) : null}
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          {!result ? (
            <NotificationSkeleton />
          ) : result.items.length ? (
            <div className="space-y-1.5">
              {result.items.map((notification) => (
                <NotificationRow
                  key={notification._id}
                  notification={notification}
                  onRead={() => void markRead({ notificationId: notification._id })}
                />
              ))}
            </div>
          ) : (
            <div className="grid min-h-[55vh] place-items-center px-6 text-center">
              <div>
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-white/10 text-primary">
                  <Bell className="h-5 w-5" />
                </span>
                <h2 className="mt-5 text-xl font-semibold">All quiet for now.</h2>
                <p className="mt-2 text-xs leading-relaxed text-white/38">
                  New messages and requests will appear here.
                </p>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function NotificationRow({
  notification,
  onRead,
}: {
  notification: NotificationItem;
  onRead: () => void;
}) {
  const actorName = notification.anonymous
    ? (notification.anonymousLabel ?? "Anonymous")
    : (notification.actor?.displayName ?? "Someone");
  const content = notificationContent(notification.type, actorName, notification.messagePreview);
  const row = (
    <div
      className={`flex items-start gap-3 rounded-[1.2rem] border px-3 py-3 text-left ${
        notification.read ? "border-white/8 bg-[#1a1a17]" : "border-primary/30 bg-primary/10"
      }`}
    >
      {notification.anonymous || !notification.actor ? (
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/8 text-sm font-black text-white/70">
          ?
        </span>
      ) : (
        <MemberAvatar
          src={notification.actor.photos[0]}
          name={actorName}
          className="h-12 w-12 shrink-0 rounded-full"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold">{content.title}</span>
          <span className="shrink-0 text-[10px] font-semibold text-white/30">
            {timeAgo(notification.createdAt)}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-white/45">
          {content.description}
        </span>
      </span>
      {!notification.read ? (
        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
      ) : null}
    </div>
  );

  return (
    <SheetClose asChild>
      {notification.type === "message" && notification.conversationId ? (
        <Link
          to="/messages/$id"
          params={{ id: notification.conversationId }}
          onClick={onRead}
          className="block"
        >
          {row}
        </Link>
      ) : notification.actorProfileId ? (
        <Link
          to="/profile/$id"
          params={{ id: notification.actorProfileId }}
          onClick={onRead}
          className="block"
        >
          {row}
        </Link>
      ) : (
        <button type="button" onClick={onRead} className="block w-full">
          {row}
        </button>
      )}
    </SheetClose>
  );
}

function notificationContent(type: NotificationItem["type"], name: string, preview?: string) {
  if (type === "message") {
    return {
      title: name,
      description: preview || "Sent you a message.",
    };
  }
  if (type === "match") {
    return {
      title: name,
      description: "You can message them from their profile.",
    };
  }
  return {
    title: name,
    description: "Wanted to connect. Open their profile to say hello.",
  };
}

function timeAgo(timestamp: number) {
  const seconds = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(timestamp).toLocaleDateString();
}

function NotificationSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="h-[76px] animate-pulse rounded-lg bg-white/[.035]" />
      ))}
    </div>
  );
}
