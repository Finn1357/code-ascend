# MISSION: DATA DRONE
# Implement the Drone class described in the briefing.


class Drone:
    def __init__(self, name, battery=100):
        # TODO: store name, battery and position (starts at 0)
        pass

    def fly(self, distance):
        # TODO: validate, move as far as the battery allows, return the distance flown
        pass

    def status(self):
        # TODO: e.g. "Hawk @ 30 [70%]"
        pass


if __name__ == "__main__":
    hawk = Drone("Hawk")
    hawk.fly(30)
    print(hawk.status())
