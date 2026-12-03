import java.util.List;
import java.util.Map;

public class CargoCrash {
    /** The standard crew NOVA and ORION, followed by the extra names. */
    static List<String> assemble(List<String> extra) {
        List<String> crew = List.of("NOVA", "ORION");
        crew.addAll(extra);
        return crew;
    }

    /** How many crates of `item` the inventory holds; 0 when the item is not listed. */
    static int stock(Map<String, Integer> inventory, String item) {
        int count = inventory.get(item);
        return count;
    }

    /** The total of all crates. */
    static int total(int[] crates) {
        int sum = 0;
        for (int i = 1; i < crates.length; i++) {
            sum += crates[i];
        }
        return sum;
    }
}
