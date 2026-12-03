// MISSION: SQUAD ROSTER
// Write the class Squad. Requirements in the briefing — a short version:
//   new Squad(name)          name is a public property; the members are private
//   add(callsign, rank)      adds a member, returns the squad (so calls can be chained);
//                            a callsign that is already in the squad throws an Error naming it
//   size                     a getter: how many members
//   leader                   a getter: the callsign with the highest rank (first one wins a tie), or null
//   toJSON()                 { name, members: callsigns by rank, highest first (ties keep their order) }

class Squad {
  #members = [];

  constructor(name) {
    this.name = name;
  }

  add(callsign, rank) {
    if (this.#members.some((member) => member.callsign === callsign)) {
      throw new Error(`${callsign} is already in squad ${this.name}`);
    }
    this.#members.push({ callsign, rank });
    return this;
  }

  get size() {
    return this.#members.length;
  }

  get leader() {
    let best = null;
    for (const member of this.#members) {
      if (best === null || member.rank > best.rank) best = member;
    }
    return best === null ? null : best.callsign;
  }

  toJSON() {
    const ranked = [...this.#members].sort((a, b) => b.rank - a.rank);
    return { name: this.name, members: ranked.map((member) => member.callsign) };
  }
}
