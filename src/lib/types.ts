export interface Preferences {
  discoveryScope?: "local" | "international";
  preferredGender?: string;
  minAge: number;
  maxAge: number;
  preferredRegions: string[];
  preferredLanguages: string[];
  preferredTribes: string[];
  tribeImportance: string;
  preferredRelationshipGoal?: string;
  preferredHobbies: string[];
  openToLongDistance: boolean;
}

export interface Profile {
  _id: string;
  _creationTime: number;
  displayName: string;
  dateOfBirth?: string;
  gender?: string;
  bio?: string;
  country?: string;
  region?: string;
  town?: string;
  tribe?: string;
  languages: string[];
  hobbies: string[];
  lifestyle: string[];
  relationshipGoal?: string;
  religion?: string;
  education?: string;
  occupation?: string;
  photos: string[];
  verified: boolean;
  completed: boolean;
  isDemo: boolean;
  email?: string;
  emailNotifications?: boolean;
  status?: "active" | "suspended" | "deleted";
  moderationNote?: string;
  plan?: "free" | "premium" | "vip";
  premiumTrialEndsAt?: number;
  usageMonth?: string;
  usageDay?: string;
  messagesUsedThisMonth?: number;
  profileViewsUsedThisMonth?: number;
  likesUsedToday?: number;
  postsUsedToday?: number;
  anonymousPostsUsedToday?: number;
  newChatsUsedToday?: number;
  anonymousMessagesUsedToday?: number;
  searchVisible?: boolean;
  vibe?: string;
  vibeSetAt?: number;
  lastActive: number;
  preferences?: Preferences | null;
}

export interface Conversation {
  _id: string;
  _creationTime: number;
  lastMessage?: string;
  lastMessageAt?: number;
  other: Profile | null;
  displayName: string;
  anonymous?: boolean;
  canReveal?: boolean;
  incomingRequest?: boolean;
  outgoingRequest?: boolean;
  ignored?: boolean;
  unreadCount?: number;
  post?: ConversationPost | null;
}

/** The board post a conversation started from. */
export interface ConversationPost {
  body: string;
  hasPhoto: boolean;
  chip: string;
  chipLabel: string;
  town: string;
  mine: boolean;
  live: boolean;
}

export interface Message {
  _id: string;
  senderProfileId: string;
  body: string;
  createdAt: number;
  readAt?: number;
}

/** A person as the Discover modes show them. */
export interface DiscoverPerson {
  _id: string;
  displayName: string;
  dateOfBirth?: string;
  town?: string;
  bio?: string;
  photo?: string;
  verified: boolean;
  lastActive: number;
  vibe?: string | null;
  interests?: { label: string; shared: boolean }[];
  reasons?: string[];
}
