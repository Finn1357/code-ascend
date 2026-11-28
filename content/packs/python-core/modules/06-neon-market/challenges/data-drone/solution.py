class Drone:
    def __init__(self, name, battery=100):
        self.name = name
        self.battery = battery
        self.position = 0

    def fly(self, distance):
        if distance <= 0:
            raise ValueError("distance must be positive")
        flown = min(distance, self.battery)
        self.position += flown
        self.battery -= flown
        return flown

    def status(self):
        return f"{self.name} @ {self.position} [{self.battery}%]"


if __name__ == "__main__":
    hawk = Drone("Hawk")
    hawk.fly(30)
    print(hawk.status())
