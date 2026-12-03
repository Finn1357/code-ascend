import java.util.List;
import java.util.Optional;

public class CrewLookup {
    /** The first name on the roster that starts with `prefix`, or an empty Optional. */
    static Optional<String> findByPrefix(List<String> roster, String prefix) {
        for (String name : roster) {
            if (name.startsWith(prefix)) return Optional.of(name);
        }
        return Optional.empty();
    }

    /** "found NOVA" for the first match, or "no match for X" when there is none. */
    static String describe(List<String> roster, String prefix) {
        return findByPrefix(roster, prefix).map(name -> "found " + name).orElse("no match for " + prefix);
    }

    /** The length of the first matching name, or 0 when there is none. */
    static int matchLength(List<String> roster, String prefix) {
        return findByPrefix(roster, prefix).map(String::length).orElse(0);
    }
}
