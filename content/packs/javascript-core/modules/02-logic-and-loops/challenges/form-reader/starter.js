// FORM READER — every field of the dock form arrives as text (or not at all).

/** "yes" / "no" style fields -> true / false, or null when the answer is unclear. */
function toFlag(value) {
}

/** A count field -> a whole number >= 0, or null when it is not one. */
function toCount(value) {
}
