const strongSignals = (readings, min) => readings.filter((r) => r >= min).map((r) => `${r}dB`);

const totalPower = (readings) => readings.reduce((sum, r) => sum + r, 0);
