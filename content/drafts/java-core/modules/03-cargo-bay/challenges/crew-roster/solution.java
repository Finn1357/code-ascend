import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;

public class CrewRoster {
    /** The callsigns trimmed and in capitals, each once, sorted alphabetically; blank entries are dropped. */
    static List<String> uniqueSorted(List<String> callsigns) {
        TreeSet<String> unique = new TreeSet<>();
        for (String callsign : callsigns) {
            String clean = callsign.trim().toUpperCase();
            if (!clean.isEmpty()) unique.add(clean);
        }
        return new ArrayList<>(unique);
    }

    /** Groups "NAME:DECK" assignments by deck number: {2=[NOVA, ORION], 1=[VEGA]} — names in input order. */
    static Map<Integer, List<String>> byDeck(List<String> assignments) {
        Map<Integer, List<String>> decks = new TreeMap<>();
        for (String assignment : assignments) {
            String[] parts = assignment.split(":");
            int deck = Integer.parseInt(parts[1]);
            decks.computeIfAbsent(deck, d -> new ArrayList<>()).add(parts[0]);
        }
        return decks;
    }
}
