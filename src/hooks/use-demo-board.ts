import { useEffect, useRef, useState } from "react";
import type { BoardDraft } from "@/components/BoardComposer";
import {
  POST_TTL_MS,
  audienceLabel,
  chipLabel,
  anonymousLabel,
  type PostChip,
} from "../../shared/board";

const examples: { name: string; chip: PostChip; body: string; reply: string }[] = [
  {
    name: "Tuli",
    chip: "weekend",
    body: "Saturday morning coffee and a walk? I know a spot with the best cinnamon rolls.",
    reply: "I always order the biggest cinnamon roll. What’s your coffee order?",
  },
  {
    name: "",
    chip: "just_chat",
    body: "Tell me the last song you played on repeat. I’m making a playlist for a long drive.",
    reply: "I’m adding a little amapiano. What else should make the cut?",
  },
  {
    name: "Kena",
    chip: "new_in_town",
    body: "Just moved here for work. Where do people go for live music?",
    reply: "I love an acoustic set. Have you been to any good gigs lately?",
  },
  {
    name: "Ben",
    chip: "tonight",
    body: "Anyone up for a sunset photo walk? Phone cameras welcome.",
    reply: "Golden hour is my favourite. What do you like taking pictures of?",
  },
  {
    name: "Lina",
    chip: "serious",
    body: "I’m looking for someone who likes slow Sundays, big family lunches and honest conversations.",
    reply: "Sunday lunch is my favourite part of the week. Do you cook?",
  },
  {
    name: "Paulo",
    chip: "weekend",
    body: "Starting a small book club over breakfast. What should we read first?",
    reply: "I vote for a mystery. Do you have a favourite author?",
  },
];

export interface BoardPost {
  _id: string;
  town: string;
  body: string;
  chip: string;
  chipLabel: string;
  audienceLabel: string;
  createdAt: number;
  expiresAt?: number;
  anonymous: boolean;
  isMine: boolean;
  messageCount?: number;
  label: string;
  author: { _id: string; displayName: string; photo?: string; verified: boolean } | null;
  photoUrl?: string | null;
}

function sample(index: number, town: string, createdAt: number): BoardPost {
  const { name, body, chip } = examples[index];
  return {
    _id: String(index),
    town,
    body,
    chip,
    createdAt,
    expiresAt: createdAt + POST_TTL_MS,
    chipLabel: chipLabel(chip),
    audienceLabel: "Everyone",
    anonymous: !name,
    isMine: false,
    label: name || anonymousLabel(town),
    author: name ? { _id: String(index), displayName: name, verified: false } : null,
  };
}

// The preview has no Convex dependency. Its posts and replies live only in memory.
export function useDemoBoard(enabled: boolean, town: string, busy: boolean) {
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [mine, setMine] = useState<BoardPost[]>([]);
  const photoUrls = useRef(new Map<string, string>());
  useEffect(() => {
    const urls = photoUrls.current;
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);
  const [answer, setAnswer] = useState<{ id: string; text: string; reply: string } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const now = Date.now();
    setPosts([0, 1, 2].map((id) => sample(id, town, now - (1 + id * 7) * 60000)));
  }, [enabled, town]);
  useEffect(() => {
    if (!enabled || paused || busy || answer) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      setPosts((items) => {
        const next = (Number(items[0]?._id ?? 0) + examples.length - 1) % examples.length;
        return [sample(next, town, now), ...items.slice(0, 3)];
      });
    }, 12000);
    return () => window.clearInterval(timer);
  }, [enabled, paused, busy, town, answer]);

  function publish(draft: BoardDraft, photo: Blob | null) {
    const now = Date.now();
    const id = `demo-${now}`;
    const photoUrl = photo ? URL.createObjectURL(photo) : undefined;
    if (photoUrl) photoUrls.current.set(id, photoUrl);
    setMine((previous) => [
      {
        ...draft,
        _id: id,
        photoUrl,
        isMine: true,
        createdAt: now,
        expiresAt: now + POST_TTL_MS,
        chip: draft.chip ?? "general",
        chipLabel: chipLabel(draft.chip ?? "general"),
        audienceLabel: audienceLabel(draft.audience),
        label: draft.anonymous ? anonymousLabel(town) : "You",
        author: draft.anonymous ? null : { _id: "mine", displayName: "You", verified: false },
      },
      ...previous,
    ]);
  }
  function remove(id: string) {
    const url = photoUrls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    photoUrls.current.delete(id);
    setMine((items) => items.filter((post) => post._id !== id));
  }
  return {
    posts: [...mine, ...posts],
    publish,
    remove,
    paused,
    toggle: () => setPaused((value) => !value),
    answer,
    clearAnswer: () => setAnswer(null),
    respond: (id: string, text: string) =>
      setAnswer({ id, text, reply: examples[Number(id)].reply }),
  };
}
