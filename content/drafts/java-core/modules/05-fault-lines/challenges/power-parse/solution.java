import java.util.ArrayList;
import java.util.List;

public class PowerParse {
    /** " 42 " → 42. Not a whole number → NumberFormatException; outside 0..100 → IllegalArgumentException. */
    static int parseLevel(String raw) {
        int value = Integer.parseInt(raw.trim());
        if (value < 0 || value > 100) {
            throw new IllegalArgumentException("level out of range: " + value);
        }
        return value;
    }

    /** Like parseLevel, but returns `fallback` for every invalid input instead of throwing. */
    static int parseOr(String raw, int fallback) {
        try {
            return parseLevel(raw);
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    /** All valid levels in input order; invalid entries are skipped. */
    static List<Integer> parseAll(List<String> raws) {
        List<Integer> levels = new ArrayList<>();
        for (String raw : raws) {
            try {
                levels.add(parseLevel(raw));
            } catch (IllegalArgumentException e) {
                // invalid entries are skipped on purpose
            }
        }
        return levels;
    }
}
