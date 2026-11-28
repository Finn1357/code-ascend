---
id: classes-and-objects
title: Classes & Objects
skills: [py.classes]
minutes: 12
summary: Bundle data and the functions that work on it into your own types.
---

So far your data lived in dicts and lists, and functions operated on them from the outside. A **class** lets you define a new type that carries its own data (*attributes*) and its own behaviour (*methods*).

```python run
class Ship:
    def __init__(self, name, fuel):
        self.name = name
        self.fuel = fuel

    def burn(self, amount):
        self.fuel -= amount
        return self.fuel

    def describe(self):
        return f"{self.name} ({self.fuel} fuel)"

a = Ship("Nomad", 50)
b = Ship("Wraith", 20)
a.burn(15)
print(a.describe())
print(b.describe())
```

```output
Nomad (35 fuel)
Wraith (20 fuel)
```

- `class Ship:` defines the blueprint. `Ship("Nomad", 50)` builds an **object** (an *instance*) from it.
- `__init__` runs automatically when the object is created and sets up its attributes.
- `self` is the object the method is working on. `a.burn(15)` calls `burn` with `self = a`.
- Every object has its own attributes: burning fuel on `a` does not touch `b`.

## Methods guard their data

Methods are the right place to enforce rules, so an object can never end up in an invalid state. Constants shared by all instances can live on the class itself.

```python run
class Account:
    FEE = 2

    def __init__(self, owner):
        self.owner = owner
        self.balance = 0

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("deposit must be positive")
        self.balance += amount - Account.FEE

acct = Account("Nova")
acct.deposit(50)
print(acct.owner, acct.balance)
try:
    acct.deposit(-1)
except ValueError as error:
    print("rejected:", error)
```

```output
Nova 48
rejected: deposit must be positive
```

## Objects can hold collections

Attributes can be any value — including lists and dicts. Give every instance its **own** collection in `__init__`:

```python run
class Crew:
    def __init__(self):
        self.members = []

    def hire(self, name):
        self.members.append(name)
        return len(self.members)

alpha = Crew()
beta = Crew()
alpha.hire("Nova")
alpha.hire("Kai")
print(alpha.members, beta.members)
```

```output
['Nova', 'Kai'] []
```

:::warning
Create mutable attributes inside `__init__` (`self.members = []`), not as class attributes. A list defined directly on the class would be shared by every instance — the same trap as mutable default arguments.
:::

:::check
? What is `self` inside a method?
- The class itself
- [x] The object the method was called on
- A reserved keyword for the first argument of every function
- A global variable
> When you call `a.burn(15)`, Python passes `a` as `self` automatically.
:::

:::check
? When does `__init__` run?
- When the class is defined
- [x] Every time a new object is created from the class
- Only when you call `obj.__init__()` yourself
- When the program ends
> `Ship("Nomad", 50)` creates the object and immediately calls `__init__` on it.
:::

:::check
? After `a = Ship("A", 10)`, `b = Ship("B", 10)` and `a.burn(5)`, what is `b.fuel`?
- 5
- [x] 10
- 15
- An error
> Each instance has its own attributes. Changing `a` does not affect `b`.
:::
