public class PulseCounter {
    /** How many readings are strictly above the threshold. */
    static int countAbove(int[] readings, int threshold) {
        int count = 0;
        for (int reading : readings) {
            if (reading > threshold) count++;
        }
        return count;
    }

    /** The length of the longest run of consecutive readings strictly above the threshold. */
    static int longestRun(int[] readings, int threshold) {
        int best = 0;
        int current = 0;
        for (int reading : readings) {
            if (reading > threshold) {
                current++;
                best = Math.max(best, current);
            } else {
                current = 0;
            }
        }
        return best;
    }

    /** The index of the first reading that is at least `jump` higher than the one before it, or -1. */
    static int firstSpike(int[] readings, int jump) {
        for (int i = 1; i < readings.length; i++) {
            if (readings[i] - readings[i - 1] >= jump) return i;
        }
        return -1;
    }
}
