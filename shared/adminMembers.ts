export type MemberSort = "newest" | "oldest" | "name-asc" | "name-desc" | "last-active" | "reports";
export type MemberFilter = "all" | "yes" | "no";

interface DirectoryMember {
  _id: string;
  _creationTime: number;
  displayName: string;
  email?: string;
  verified: boolean;
  completed: boolean;
  lastActive: number;
  reportCount: number;
}

export function filterAndSortMembers<T extends DirectoryMember>(
  members: readonly T[],
  options: {
    verification: MemberFilter;
    completion: MemberFilter;
    email: MemberFilter;
    sort: MemberSort;
  },
): T[] {
  const matches = (filter: MemberFilter, value: boolean) =>
    filter === "all" || (filter === "yes" ? value : !value);
  return members
    .filter(
      (member) =>
        matches(options.verification, member.verified) &&
        matches(options.completion, member.completed) &&
        matches(options.email, Boolean(member.email?.trim())),
    )
    .sort((a, b) => {
      let comparison = 0;
      switch (options.sort) {
        case "oldest":
          comparison = a._creationTime - b._creationTime;
          break;
        case "name-asc":
          comparison = a.displayName.localeCompare(b.displayName, "en", {
            sensitivity: "base",
            numeric: true,
          });
          break;
        case "name-desc":
          comparison = b.displayName.localeCompare(a.displayName, "en", {
            sensitivity: "base",
            numeric: true,
          });
          break;
        case "last-active":
          comparison = b.lastActive - a.lastActive;
          break;
        case "reports":
          comparison = b.reportCount - a.reportCount;
          break;
        default:
          comparison = b._creationTime - a._creationTime;
      }
      return comparison || b._creationTime - a._creationTime || a._id.localeCompare(b._id);
    });
}
