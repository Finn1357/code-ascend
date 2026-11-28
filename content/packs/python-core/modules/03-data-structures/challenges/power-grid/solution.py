def power_draw(devices, watts_each=60):
    return devices * watts_each


def grid_status(load, capacity):
    if load > capacity:
        return "OVERLOAD"
    if load >= 0.8 * capacity:
        return "WARNING"
    return "STABLE"


def daily_cost(watts, hours, price_per_kwh=0.3):
    kilowatt_hours = watts / 1000 * hours
    return round(kilowatt_hours * price_per_kwh, 2)


if __name__ == "__main__":
    print(power_draw(3))
    print(grid_status(90, 100))
    print(daily_cost(1000, 5))
