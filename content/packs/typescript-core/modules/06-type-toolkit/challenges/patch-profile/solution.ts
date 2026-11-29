interface Profile {
  readonly id: string;
  name: string;
  rank: number;
  tags: readonly string[];
}
type ProfilePatch = Partial<Omit<Profile, 'id'>>;

/** A new profile with the patch applied. Properties that are undefined in the patch are ignored. */
function applyPatch(profile: Readonly<Profile>, patch: ProfilePatch): Profile {
  const next: Profile = { ...profile };
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.rank !== undefined) next.rank = patch.rank;
  if (patch.tags !== undefined) next.tags = [...patch.tags];
  return next;
}

/** "ADA · R3 · pilot, medic" — without tags: "ADA · R3". */
function card(profile: Pick<Profile, 'name' | 'rank' | 'tags'>): string {
  const head = `${profile.name.toUpperCase()} · R${profile.rank}`;
  return profile.tags.length > 0 ? `${head} · ${profile.tags.join(', ')}` : head;
}

/** How many profiles have each rank, e.g. { 1: 2, 3: 1 }. */
function countByRank(profiles: readonly Profile[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const profile of profiles) counts[profile.rank] = (counts[profile.rank] ?? 0) + 1;
  return counts;
}
