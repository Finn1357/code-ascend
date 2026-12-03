public class FuelCell {
    private final int capacity;
    private int level;

    /** A new cell is full. */
    public FuelCell(int capacity) {
        this.capacity = capacity;
        this.level = capacity;
    }

    /** Takes up to `amount` out of the cell and returns how much was actually taken. */
    int drain(int amount) {
        int taken = Math.min(amount, level);
        level -= taken;
        return taken;
    }

    /** Adds `amount`, but never above the capacity, and returns the new level. A negative amount is an IllegalArgumentException. */
    int refill(int amount) {
        if (amount < 0) throw new IllegalArgumentException("negative refill: " + amount);
        level = Math.min(capacity, level + amount);
        return level;
    }

    /** The current level. */
    int level() {
        return level;
    }

    /** true when the level is 0. */
    boolean empty() {
        return level == 0;
    }

    /** "FuelCell[42/100]" — level and capacity. */
    @Override
    public String toString() {
        return "FuelCell[" + level + "/" + capacity + "]";
    }
}
