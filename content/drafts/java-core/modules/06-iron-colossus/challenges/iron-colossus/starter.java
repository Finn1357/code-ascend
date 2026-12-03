import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

public class IronColossus {
    /** One furnace order: "A7;steel;40" becomes Order[id=A7, alloy=steel, tons=40]. */
    record Order(String id, String alloy, int tons) {}

    // ------------------------------------------------------------ Stage 1 — Stabilize: three planted bugs

    /** Only the operators "chief" and "smelter" may start the furnace. */
    static boolean isAuthorized(String operator) {
        return operator == "chief" || operator == "smelter";
    }

    /** Output divided by input as a percentage, with decimals: efficiency(45, 60) is 75.0. */
    static double efficiency(int output, int input) {
        return output / input * 100;
    }

    /** The highest temperature of the readings. There is always at least one reading. */
    static int peak(int[] temperatures) {
        int max = temperatures[0];
        for (int i = 1; i < temperatures.length - 1; i++) {
            if (temperatures[i] > max) max = temperatures[i];
        }
        return max;
    }

    // ------------------------------------------------------------ Stage 2 — Rebuild

    /**
     * Parses "A7;steel;40" into an Order. Spaces around each part are ignored.
     * Throws IllegalArgumentException for: not exactly three parts, an empty id or alloy,
     * tons that are not a whole number, tons below 1.
     */
    static Order parseOrder(String line) {
        // TODO: rebuild
        return null;
    }

    /** Total tons per alloy over all VALID lines (invalid lines are skipped), alloys in alphabetical order. */
    static Map<String, Integer> tonsByAlloy(List<String> lines) {
        // TODO: rebuild — reuse parseOrder
        return new TreeMap<>();
    }

    // ------------------------------------------------------------ Stage 3 — Purge: no changes needed below

    /** The alloy with the most tons, if there is at least one valid order. */
    static Optional<String> heaviestAlloy(List<String> lines) {
        String best = null;
        int bestTons = 0;
        for (Map.Entry<String, Integer> entry : tonsByAlloy(lines).entrySet()) {
            if (entry.getValue() > bestTons) {
                best = entry.getKey();
                bestTons = entry.getValue();
            }
        }
        return Optional.ofNullable(best);
    }

    /** The furnace report: refuses unauthorized operators, otherwise one line per alloy and the heaviest alloy. */
    static List<String> report(String operator, List<String> lines) {
        if (!isAuthorized(operator)) {
            throw new IllegalStateException("operator " + operator + " is not authorized");
        }
        List<String> out = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : tonsByAlloy(lines).entrySet()) {
            out.add(entry.getKey() + ": " + entry.getValue() + " t");
        }
        out.add("heaviest: " + heaviestAlloy(lines).orElse("none"));
        return out;
    }
}
