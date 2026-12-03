/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as authHelpers from "../authHelpers.js";
import type * as blocks from "../blocks.js";
import type * as conversations from "../conversations.js";
import type * as emails from "../emails.js";
import type * as likes from "../likes.js";
import type * as notificationHelpers from "../notificationHelpers.js";
import type * as notifications from "../notifications.js";
import type * as people from "../people.js";
import type * as plans from "../plans.js";
import type * as posts from "../posts.js";
import type * as profileMigrations from "../profileMigrations.js";
import type * as profiles from "../profiles.js";
import type * as reports from "../reports.js";
import type * as safety from "../safety.js";
import type * as usage from "../usage.js";
import type * as verification from "../verification.js";
import type * as viewer from "../viewer.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  authHelpers: typeof authHelpers;
  blocks: typeof blocks;
  conversations: typeof conversations;
  emails: typeof emails;
  likes: typeof likes;
  notificationHelpers: typeof notificationHelpers;
  notifications: typeof notifications;
  people: typeof people;
  plans: typeof plans;
  posts: typeof posts;
  profileMigrations: typeof profileMigrations;
  profiles: typeof profiles;
  reports: typeof reports;
  safety: typeof safety;
  usage: typeof usage;
  verification: typeof verification;
  viewer: typeof viewer;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
