public class AccessDenied {
    /** true for the roles "admin" and "engineer". */
    static boolean canEnter(String role) {
        return role.equals("admin") || role.equals("engineer");
    }

    /** "OPEN" when the code matches the expected one AND fewer than 3 attempts failed; otherwise "LOCKED". */
    static String door(String code, String expected, int failedAttempts) {
        if (code.equals(expected) && failedAttempts < 3) {
            return "OPEN";
        }
        return "LOCKED";
    }
}
