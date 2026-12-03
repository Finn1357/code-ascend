import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class CargoManifest {
    /** One crate: its id, the kind of cargo and its weight in kg. A negative weight is an IllegalArgumentException. */
    record Crate(String id, String kind, int weight) {}

    /** The total weight of all crates. */
    static int totalWeight(List<Crate> crates) {
        return 0;
    }

    /** The heaviest crate (the first one wins a tie), or null for an empty manifest. */
    static Crate heaviest(List<Crate> crates) {
        return null;
    }

    /** The total weight per kind of cargo, e.g. {ore=140, ice=30}. */
    static Map<String, Integer> weightByKind(List<Crate> crates) {
        return Map.of();
    }

    /** The crates of one kind as a new list, lightest first. */
    static List<Crate> ofKind(List<Crate> crates, String kind) {
        return new ArrayList<>();
    }
}
