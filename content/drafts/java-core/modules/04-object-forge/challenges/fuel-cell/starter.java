public class FuelCell {
    // TODO: fields for the capacity and the current level

    /** A new cell is full. */
    public FuelCell(int capacity) {
    }

    /** Takes up to `amount` out of the cell and returns how much was actually taken. */
    int drain(int amount) {
        return 0;
    }

    /** Adds `amount`, but never above the capacity, and returns the new level. A negative amount is an IllegalArgumentException. */
    int refill(int amount) {
        return 0;
    }

    /** The current level. */
    int level() {
        return 0;
    }

    /** true when the level is 0. */
    boolean empty() {
        return false;
    }

    /** "FuelCell[42/100]" — level and capacity. */
    @Override
    public String toString() {
        return "";
    }
}
