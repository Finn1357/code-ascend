interface Profile {
  readonly id: string;
  name: string;
  rank: number;
  tags: readonly string[];
}
type ProfilePatch = Partial<Omit<Profile, 'id'>>;

/** A new profile with the patch applied. Properties that are undefined in the patch are ignored. */
function applyPatch(profile: Readonly<Profile>, patch: ProfilePatch): Profile {
  throw new Error('applyPatch is not implemented yet');
}

/** "ADA · R3 · pilot, medic" — without tags: "ADA · R3". */
function card(profile: Pick<Profile, 'name' | 'rank' | 'tags'>): string {
  throw new Error('card is not implemented yet');
}

/** How many profiles have each rank, e.g. { 1: 2, 3: 1 }. */
function countByRank(profiles: readonly Profile[]): Record<number, number> {
  throw new Error('countByRank is not implemented yet');
}
