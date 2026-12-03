public class FinallyTrace {
    static int attempt(String raw) {
        try {
            System.out.println("try " + raw);
            int value = Integer.parseInt(raw);
            return value * 2;
        } catch (NumberFormatException e) {
            System.out.println("catch");
            return -1;
        } finally {
            System.out.println("finally");
        }
    }

    public static void main(String[] args) {
        System.out.println(attempt("21"));
        System.out.println(attempt("x"));
        try {
            int[] slots = new int[2];
            slots[2] = 1;
            System.out.println("stored");
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("out of bounds");
        }
        System.out.println("done");
    }
}
