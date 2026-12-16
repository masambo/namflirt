export function actionError(result: { status: string; kind?: string; limit?: number | null }) {
  if (
    result.status === "ready" ||
    result.status === "sent" ||
    result.status === "posted" ||
    result.status === "removed" ||
    result.status === "blocked" ||
    result.status === "revealed" ||
    result.status === "ignored" ||
    result.status === "submitted" ||
    result.status === "already_reported" ||
    result.status === "answered" ||
    result.status === "joined" ||
    result.status === "left" ||
    result.status === "set"
  ) {
    return null;
  }
  if (result.status === "plan_limit") {
    const amount =
      result.limit === null || result.limit === undefined ? "the plan limit" : String(result.limit);
    if (result.kind === "messages") {
      return {
        title: "Monthly message limit reached",
        description: "New members receive Premium access for 30 days.",
      };
    }
    const noun =
      result.kind === "anonymous_posts"
        ? "anonymous posts"
        : result.kind === "new_chats"
          ? "new chats"
          : result.kind === "anonymous_messages"
            ? "anonymous messages"
            : "posts";
    return {
      title: "Limit reached",
      description: `You can start ${amount} ${noun} today. Reading the board stays free.`,
    };
  }
  const copy: Record<string, { title: string; description: string }> = {
    invalid_photo: {
      title: "Photo not accepted",
      description: "Choose another photo and try again.",
    },
    already_named: {
      title: "Message not sent",
      description:
        "Your name is already visible in this chat. Turn off Anonymous to send with your name.",
    },
    already_anonymous: {
      title: "Message not sent",
      description:
        "You are anonymous in this chat. Turn on Anonymous to send, or use Reveal me in the chat to share your name.",
    },
    chat_unavailable: {
      title: "Chat unavailable",
      description: "This conversation can no longer receive requests.",
    },
    phone: {
      title: "Leave the number out",
      description: "Phone numbers belong in a private message.",
    },
    age: {
      title: "Members are 18 or older",
      description: "Add a valid date of birth before you post or message.",
    },
    incomplete: {
      title: "Finish your profile",
      description: "Add your details before posting or messaging.",
    },
    empty: { title: "Write something first", description: "The message needs a few words." },
    town: { title: "Choose a town", description: "Pick the town this post is for." },
    blocked: { title: "Not available", description: "You can't reach this person." },
    self: { title: "This is your post", description: "Choose someone else to message." },
    not_found: {
      title: "No longer available",
      description: "That post or profile has expired or been removed.",
    },
    not_member: {
      title: "Join the circle first",
      description: "Only members can post in a circle.",
    },
    circle_limit: {
      title: "Circle limit reached",
      description: "You can be in 5 circles. Leave one to join another.",
    },
    invalid: { title: "Try again", description: "That option is not available." },
    request_pending: {
      title: "Accept the request first",
      description: "This chat is still waiting in Requests.",
    },
  };
  return copy[result.status] ?? { title: "Try again", description: "That didn't go through." };
}
