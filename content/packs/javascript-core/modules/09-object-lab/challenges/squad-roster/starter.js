// MISSION: SQUAD ROSTER
// Write the class Squad. Requirements in the briefing — a short version:
//   new Squad(name)          name is a public property; the members are private
//   add(callsign, rank)      adds a member, returns the squad (so calls can be chained);
//                            a callsign that is already in the squad throws an Error naming it
//   size                     a getter: how many members
//   leader                   a getter: the callsign with the highest rank (first one wins a tie), or null
//   toJSON()                 { name, members: callsigns by rank, highest first (ties keep their order) }

class Squad {
  constructor(name) {
    this.name = name;
  }
}
