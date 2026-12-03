import java.util.ArrayList;
import java.util.List;

public class PowerParse {
    /** " 42 " → 42. Not a whole number → NumberFormatException; outside 0..100 → IllegalArgumentException. */
    static int parseLevel(String raw) {
        return 0;
    }

    /** Like parseLevel, but returns `fallback` for every invalid input instead of throwing. */
    static int parseOr(String raw, int fallback) {
        return 0;
    }

    /** All valid levels in input order; invalid entries are skipped. */
    static List<Integer> parseAll(List<String> raws) {
        return new ArrayList<>();
    }
}
