import { useNavigate } from "@tanstack/react-router";
import { useMutation } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { FirstMessageDialog } from "@/components/FirstMessageDialog";
import { actionError } from "@/lib/actionErrors";
import { api } from "@/lib/api";
import type { DiscoverPerson } from "@/lib/types";

interface Target {
  person: DiscoverPerson;
  description?: string;
  starters: string[];
}

/**
 * One message flow for every Discover mode: open it with a person and some
 * openers, and a first message lands in their Requests.
 */
export function useMessagePerson() {
  const navigate = useNavigate();
  const request = useMutation(api.conversations.request);
  const [target, setTarget] = useState<Target | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);

  async function send(body: string) {
    if (!target) return;
    setSending(true);
    try {
      const result = (await request({ profileId: target.person._id, body, anonymous })) as {
        status: string;
        kind?: string;
        limit?: number | null;
        conversationId?: string;
      };
      const error = actionError(result);
      if (error) {
        toast.error(error.title, { description: error.description });
        return;
      }
      setTarget(null);
      if (result.conversationId) {
        await navigate({ to: "/messages/$id", params: { id: result.conversationId } });
      }
    } catch {
      toast.error("Message not sent", { description: "Please try again." });
    } finally {
      setSending(false);
    }
  }

  const dialog = (
    <FirstMessageDialog
      key={target?.person._id ?? "closed"}
      open={Boolean(target)}
      title={target ? `Message ${target.person.displayName}` : "Message"}
      description={target?.description ?? "A first message lands in their requests."}
      starters={target?.starters ?? []}
      anonymous={anonymous}
      busy={sending}
      onAnonymousChange={setAnonymous}
      onOpenChange={(open) => {
        if (!open) setTarget(null);
      }}
      onSend={(text) => void send(text)}
    />
  );

  return {
    open(person: DiscoverPerson, starters: string[], description?: string) {
      setAnonymous(false);
      setTarget({ person, starters, description });
    },
    dialog,
  };
}
