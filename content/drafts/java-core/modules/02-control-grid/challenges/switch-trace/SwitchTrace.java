public class SwitchTrace {
    static String classify(int code) {
        return switch (code / 100) {
            case 2 -> "ok";
            case 4 -> "client";
            case 5 -> "server";
            default -> "unknown";
        };
    }

    public static void main(String[] args) {
        System.out.println(classify(204));
        System.out.println(classify(404) + "/" + classify(499));
        System.out.println(classify(99));
        String mode = new String("night");
        System.out.println(mode == "night" ? "same object" : "different objects");
        System.out.println(mode.equals("night") ? "same text" : "different text");
    }
}
