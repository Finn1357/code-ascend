import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class CrewRoster {
    /** The callsigns trimmed and in capitals, each once, sorted alphabetically; blank entries are dropped. */
    static List<String> uniqueSorted(List<String> callsigns) {
        return new ArrayList<>();
    }

    /** Groups "NAME:DECK" assignments by deck number: {2=[NOVA, ORION], 1=[VEGA]} — names in input order. */
    static Map<Integer, List<String>> byDeck(List<String> assignments) {
        return new TreeMap<>();
    }
}
