public class SignalLabel {
    /** "strong" from 70, "ok" from 30, otherwise "weak"; strengths outside 0..100 are "invalid". */
    static String label(int strength) {
        if (strength < 0 || strength > 100) return "invalid";
        if (strength >= 70) return "strong";
        if (strength >= 30) return "ok";
        return "weak";
    }

    /** "NOVA: strong" — the name in capitals, a colon, the label. */
    static String report(String name, int strength) {
        return name.toUpperCase() + ": " + label(strength);
    }
}
