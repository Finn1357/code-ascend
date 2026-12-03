public class AlertRouter {
    /** "critical" or "fatal" → 3, "warning" → 2, "info" or "notice" → 1, anything else → 0. */
    static int priority(String level) {
        return switch (level) {
            case "critical", "fatal" -> 3;
            case "warning" -> 2;
            case "info", "notice" -> 1;
            default -> 0;
        };
    }

    /** "page", "ticket", "log" or "drop" — decided by the priority of the level (see the briefing). */
    static String route(String level, boolean onCall) {
        return switch (priority(level)) {
            case 3 -> "page";
            case 2 -> onCall ? "page" : "ticket";
            case 1 -> "log";
            default -> "drop";
        };
    }
}
