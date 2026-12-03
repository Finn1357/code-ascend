public class LoopTrace {
    public static void main(String[] args) {
        int total = 0;
        for (int i = 1; i <= 4; i++) {
            if (i == 3) continue;
            total += i;
        }
        System.out.println(total);

        int n = 10;
        int steps = 0;
        while (n != 1) {
            n = n % 2 == 0 ? n / 2 : 3 * n + 1;
            steps++;
        }
        System.out.println(steps);

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 3; i++) {
            for (int j = 0; j <= i; j++) {
                sb.append(j);
            }
            sb.append(' ');
        }
        System.out.println(sb.toString().trim());
    }
}
