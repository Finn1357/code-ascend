import java.util.List;

public class SilentFailure {
    /**
     * The average of readings like "21.5".
     * An empty list, or a reading that is not a number, is an IllegalArgumentException.
     */
    static double average(List<String> readings) {
        if (readings.isEmpty()) {
            throw new IllegalArgumentException("no readings");
        }
        double sum = 0;
        for (String reading : readings) {
            try {
                sum += Double.parseDouble(reading);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("invalid reading: " + reading, e);
            }
        }
        return sum / readings.size();
    }

    /** The reading rounded to whole degrees: "21.5" → 22, "21.4" → 21. */
    static long rounded(String reading) {
        return Math.round(Double.parseDouble(reading));
    }
}
