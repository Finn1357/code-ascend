# MISSION: POWER GRID
# Implement the three functions described in the briefing. Every function must RETURN its result.


def power_draw(devices, watts_each=60):
    # TODO
    pass


def grid_status(load, capacity):
    # TODO: "OVERLOAD", "WARNING" or "STABLE"
    pass


def daily_cost(watts, hours, price_per_kwh=0.3):
    # TODO: cost rounded to 2 decimals
    pass


if __name__ == "__main__":
    print(power_draw(3))
    print(grid_status(90, 100))
    print(daily_cost(1000, 5))
