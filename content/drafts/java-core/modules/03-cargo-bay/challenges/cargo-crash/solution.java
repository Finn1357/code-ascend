import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class CargoCrash {
    /** The standard crew NOVA and ORION, followed by the extra names. */
    static List<String> assemble(List<String> extra) {
        List<String> crew = new ArrayList<>(List.of("NOVA", "ORION"));
        crew.addAll(extra);
        return crew;
    }

    /** How many crates of `item` the inventory holds; 0 when the item is not listed. */
    static int stock(Map<String, Integer> inventory, String item) {
        return inventory.getOrDefault(item, 0);
    }

    /** The total of all crates. */
    static int total(int[] crates) {
        int sum = 0;
        for (int i = 0; i < crates.length; i++) {
            sum += crates[i];
        }
        return sum;
    }
}
