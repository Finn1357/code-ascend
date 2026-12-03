import java.util.List;
import java.util.Optional;

public class CrewLookup {
    /** The first name on the roster that starts with `prefix`, or an empty Optional. */
    static Optional<String> findByPrefix(List<String> roster, String prefix) {
        return Optional.empty();
    }

    /** "found NOVA" for the first match, or "no match for X" when there is none. */
    static String describe(List<String> roster, String prefix) {
        return "";
    }

    /** The length of the first matching name, or 0 when there is none. */
    static int matchLength(List<String> roster, String prefix) {
        return -1;
    }
}
