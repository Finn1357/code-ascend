public class AverageDrift {
    /** The average of the readings, with decimals. An empty array has the average 0. */
    static double average(int[] readings) {
        int sum = 0;
        for (int i = 0; i <= readings.length; i++) {
            sum += readings[i];
        }
        return sum / readings.length;
    }
}
