import assert from "node:assert/strict";
import test from "node:test";
import { filterAndSortMembers } from "../shared/adminMembers.ts";

const defaults = { verification: "all", completion: "all", email: "all", sort: "newest" };
const members = [
  {
    _id: "a",
    displayName: "Zara",
    _creationTime: 1,
    lastActive: 40,
    reportCount: 0,
    verified: false,
    completed: true,
    email: "zara@example.com",
  },
  {
    _id: "b",
    displayName: "alice",
    _creationTime: 3,
    lastActive: 10,
    reportCount: 4,
    verified: true,
    completed: false,
  },
  {
    _id: "c",
    displayName: "Ben",
    _creationTime: 2,
    lastActive: 20,
    reportCount: 1,
    verified: true,
    completed: true,
    email: "ben@example.com",
  },
];
const ids = (options) =>
  filterAndSortMembers(members, { ...defaults, ...options }).map((m) => m._id);

test("directory sort choices order members by their selected field", () => {
  assert.deepEqual(ids({}), ["b", "c", "a"]);
  assert.deepEqual(ids({ sort: "oldest" }), ["a", "c", "b"]);
  assert.deepEqual(ids({ sort: "name-asc" }), ["b", "c", "a"]);
  assert.deepEqual(ids({ sort: "name-desc" }), ["a", "c", "b"]);
  assert.deepEqual(ids({ sort: "last-active" }), ["a", "c", "b"]);
  assert.deepEqual(ids({ sort: "reports" }), ["b", "c", "a"]);
});

test("verification, completion, and email filters combine", () => {
  assert.deepEqual(ids({ verification: "yes", completion: "yes", email: "yes" }), ["c"]);
  assert.deepEqual(ids({ verification: "yes", completion: "no", email: "no" }), ["b"]);
  assert.deepEqual(ids({ verification: "no", email: "no" }), []);
  assert.deepEqual(ids({ verification: "no" }), ["a"]);
  assert.equal(
    filterAndSortMembers([{ ...members[0], email: "  " }], { ...defaults, email: "no" }).length,
    1,
  );
});

test("sorting is deterministic on ties and does not mutate the input", () => {
  const tied = ["c", "a", "b"].map((_id) => ({ ...members[0], _id }));
  assert.deepEqual(
    filterAndSortMembers(tied, defaults).map((m) => m._id),
    ["a", "b", "c"],
  );
  assert.deepEqual(
    tied.map((m) => m._id),
    ["c", "a", "b"],
  );
});

test("filtering and sorting cover members beyond the former 200-member cutoff before paging", () => {
  const directory = Array.from({ length: 250 }, (_, i) => ({
    ...members[0],
    _id: String(i),
    _creationTime: i,
    verified: i < 30,
  }));
  const result = filterAndSortMembers(directory, { ...defaults, verification: "yes" });
  assert.equal(result.length, 30);
  assert.equal(result[0]._id, "29");
  assert.equal(result.slice(25, 50).length, 5);
  assert.equal(result.at(-1)._id, "0");
});
