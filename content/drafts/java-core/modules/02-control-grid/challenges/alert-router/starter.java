public class AlertRouter {
    /** "critical" or "fatal" → 3, "warning" → 2, "info" or "notice" → 1, anything else → 0. */
    static int priority(String level) {
        return 0;
    }

    /** "page", "ticket", "log" or "drop" — decided by the priority of the level (see the briefing). */
    static String route(String level, boolean onCall) {
        return "";
    }
}
