import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class CargoManifest {
    /** One crate: its id, the kind of cargo and its weight in kg. A negative weight is an IllegalArgumentException. */
    record Crate(String id, String kind, int weight) {
        Crate {
            if (weight < 0) throw new IllegalArgumentException("negative weight: " + weight);
        }
    }

    /** The total weight of all crates. */
    static int totalWeight(List<Crate> crates) {
        int total = 0;
        for (Crate crate : crates) {
            total += crate.weight();
        }
        return total;
    }

    /** The heaviest crate (the first one wins a tie), or null for an empty manifest. */
    static Crate heaviest(List<Crate> crates) {
        Crate best = null;
        for (Crate crate : crates) {
            if (best == null || crate.weight() > best.weight()) best = crate;
        }
        return best;
    }

    /** The total weight per kind of cargo, e.g. {ore=140, ice=30}. */
    static Map<String, Integer> weightByKind(List<Crate> crates) {
        Map<String, Integer> totals = new LinkedHashMap<>();
        for (Crate crate : crates) {
            totals.merge(crate.kind(), crate.weight(), Integer::sum);
        }
        return totals;
    }

    /** The crates of one kind as a new list, lightest first. */
    static List<Crate> ofKind(List<Crate> crates, String kind) {
        List<Crate> result = new ArrayList<>();
        for (Crate crate : crates) {
            if (crate.kind().equals(kind)) result.add(crate);
        }
        result.sort(Comparator.comparingInt(Crate::weight));
        return result;
    }
}
