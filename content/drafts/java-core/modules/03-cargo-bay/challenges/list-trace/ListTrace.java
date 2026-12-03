import java.util.ArrayList;
import java.util.List;

public class ListTrace {
    public static void main(String[] args) {
        List<Integer> bays = new ArrayList<>(List.of(5, 1, 4, 1));
        bays.remove(1);
        System.out.println(bays);
        bays.remove(Integer.valueOf(1));
        System.out.println(bays);
        bays.add(1, 9);
        System.out.println(bays + " " + bays.size());

        int[] a = {1, 2, 3};
        int[] b = a;
        b[0] = 99;
        System.out.println(a[0]);

        List<String> names = new ArrayList<>(List.of("ore", "ice"));
        List<String> copy = new ArrayList<>(names);
        copy.add("fuel");
        System.out.println(names.size() + " " + copy.size());
    }
}
