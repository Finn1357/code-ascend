"""PROJECT: NEON MARKET — reference solution."""

CATALOG = {
    "CHIP": {"name": "Neural Chip", "price": 1250},
    "CABLE": {"name": "Fiber Cable", "price": 199},
    "DRONE": {"name": "Courier Drone", "price": 8900},
    "VISOR": {"name": "AR Visor", "price": 4500},
}

DISCOUNTS = {
    "NEON10": ("percent", 10),
    "GLITCH5": ("flat", 500),
}


def format_price(cents):
    return f"{cents // 100}.{cents % 100:02d} cr"


def find_product(code):
    product = CATALOG.get(code.upper())
    if product is None:
        raise ValueError(f"unknown product: {code}")
    return product


class Cart:
    def __init__(self):
        self._items = {}
        self._code = None

    def add(self, code, qty=1):
        if qty <= 0:
            raise ValueError("quantity must be positive")
        find_product(code)
        key = code.upper()
        self._items[key] = self._items.get(key, 0) + qty

    def remove(self, code, qty=1):
        key = code.upper()
        if key not in self._items:
            raise ValueError(f"not in cart: {code}")
        removed = min(qty, self._items[key])
        self._items[key] -= removed
        if self._items[key] == 0:
            del self._items[key]
        return removed

    def items(self):
        return dict(self._items)

    def count(self):
        return sum(self._items.values())

    def subtotal(self):
        return sum(CATALOG[code]["price"] * qty for code, qty in self._items.items())

    def apply_code(self, code):
        key = code.upper()
        if key not in DISCOUNTS:
            raise ValueError(f"invalid discount code: {code}")
        self._code = key

    def discount(self):
        if self._code is None:
            return 0
        kind, value = DISCOUNTS[self._code]
        if kind == "percent":
            return self.subtotal() * value // 100
        return min(value, self.subtotal())

    def total(self):
        return self.subtotal() - self.discount()


def receipt(cart):
    lines = ["NEON MARKET // RECEIPT"]
    for code, qty in cart.items().items():
        product = CATALOG[code]
        lines.append(f"{qty} x {product['name']}: {format_price(product['price'] * qty)}")
    lines.append(f"Subtotal: {format_price(cart.subtotal())}")
    if cart.discount() > 0:
        lines.append(f"Discount: -{format_price(cart.discount())}")
    lines.append(f"Total: {format_price(cart.total())}")
    return "\n".join(lines)


def handle(cart, words):
    """Execute one command. Returns False when the session should end."""
    command = words[0].lower()
    if command == "add":
        qty = int(words[2]) if len(words) > 2 else 1
        cart.add(words[1], qty)
        print(f"+ {qty} x {find_product(words[1])['name']}")
    elif command == "remove":
        qty = int(words[2]) if len(words) > 2 else 1
        removed = cart.remove(words[1], qty)
        print(f"- {removed} x {find_product(words[1])['name']}")
    elif command == "code":
        cart.apply_code(words[1])
        print(f"Code {words[1].upper()} applied")
    elif command == "checkout":
        print(receipt(cart))
        return False
    else:
        raise ValueError(f"unknown command: {words[0]}")
    return True


def main():
    cart = Cart()
    while True:
        try:
            line = input()
        except EOFError:
            break
        words = line.split()
        if not words:
            continue
        try:
            if not handle(cart, words):
                break
        except ValueError as error:
            print(f"! {error}")


if __name__ == "__main__":
    main()
