public class ObjectTrace {
    static class Probe {
        int depth;

        Probe(int depth) {
            this.depth = depth;
        }
    }

    record Point(int x, int y) {}

    static void dive(Probe p) {
        p.depth += 10;
        p = new Probe(0);
        p.depth = 999;
    }

    static void bump(int depth) {
        depth += 10;
    }

    public static void main(String[] args) {
        Probe a = new Probe(5);
        Probe b = a;
        b.depth = 7;
        System.out.println(a.depth);

        dive(a);
        System.out.println(a.depth);

        int d = 5;
        bump(d);
        System.out.println(d);

        System.out.println(new Point(1, 2).equals(new Point(1, 2)) + " " + (new Probe(1) == new Probe(1)));
        System.out.println(new Point(3, 4));
    }
}
