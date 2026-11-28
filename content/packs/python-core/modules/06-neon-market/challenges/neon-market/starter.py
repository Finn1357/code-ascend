"""PROJECT: NEON MARKET — shop system and checkout terminal.

Milestones (each one is tested after the previous one passes):
  1. Catalog online     format_price(), find_product()
  2. Cart core          Cart.add(), Cart.remove(), Cart.items(), Cart.count()
  3. Pricing engine     Cart.subtotal(), Cart.apply_code(), Cart.discount(), Cart.total()
  4. Checkout terminal  receipt(), main()

All prices are integers in cents.
"""

CATALOG = {
    "CHIP": {"name": "Neural Chip", "price": 1250},
    "CABLE": {"name": "Fiber Cable", "price": 199},
    "DRONE": {"name": "Courier Drone", "price": 8900},
    "VISOR": {"name": "AR Visor", "price": 4500},
}

# code -> (kind, value): "percent" takes value % off the subtotal, "flat" takes value cents off.
DISCOUNTS = {
    "NEON10": ("percent", 10),
    "GLITCH5": ("flat", 500),
}


# ---------------------------------------------------------------- milestone 1: catalog


def format_price(cents):
    """1250 -> "12.50 cr", 5 -> "0.05 cr"."""
    raise NotImplementedError("milestone 1")


def find_product(code):
    """Return the CATALOG entry for code (case-insensitive).

    Unknown codes raise ValueError("unknown product: <code>") using the code as given.
    """
    raise NotImplementedError("milestone 1")


# ---------------------------------------------------------------- milestones 2 + 3: cart


class Cart:
    def __init__(self):
        # TODO: product code (upper case) -> quantity, plus the active discount code (or None)
        pass

    def add(self, code, qty=1):
        """Add qty units of a product. Codes are case-insensitive.

        Raise ValueError("quantity must be positive") for qty <= 0 and let
        find_product raise for unknown products.
        """
        raise NotImplementedError("milestone 2")

    def remove(self, code, qty=1):
        """Remove up to qty units and return how many were actually removed.

        Removing all units removes the line. If the product is not in the cart,
        raise ValueError("not in cart: <code>").
        """
        raise NotImplementedError("milestone 2")

    def items(self):
        """A copy of the cart contents: {"CHIP": 2, ...} in the order products were added."""
        raise NotImplementedError("milestone 2")

    def count(self):
        """Total number of units in the cart."""
        raise NotImplementedError("milestone 2")

    def subtotal(self):
        """Sum of price * quantity in cents."""
        raise NotImplementedError("milestone 3")

    def apply_code(self, code):
        """Activate a discount code (case-insensitive). The latest code replaces earlier ones.

        Unknown codes raise ValueError("invalid discount code: <code>").
        """
        raise NotImplementedError("milestone 3")

    def discount(self):
        """Discount in cents: percent codes -> subtotal * percent // 100,
        flat codes -> the flat value but never more than the subtotal. No code -> 0."""
        raise NotImplementedError("milestone 3")

    def total(self):
        """Subtotal minus discount."""
        raise NotImplementedError("milestone 3")


# ---------------------------------------------------------------- milestone 4: checkout


def receipt(cart):
    """Multi-line receipt (no trailing newline):

    NEON MARKET // RECEIPT
    2 x Neural Chip: 25.00 cr
    1 x Fiber Cable: 1.99 cr
    Subtotal: 26.99 cr
    Discount: -2.69 cr      <- only if the discount is greater than 0
    Total: 24.30 cr
    """
    raise NotImplementedError("milestone 4")


def main():
    """Interactive terminal. Reads commands until "checkout" or end of input:

      add <code> [qty]      prints "+ <qty> x <name>"
      remove <code> [qty]   prints "- <removed> x <name>"
      code <discount>       prints "Code <DISCOUNT> applied"
      checkout              prints the receipt and ends

    Empty lines are ignored. Any ValueError is printed as "! <message>" and the
    loop continues. Unknown commands raise ValueError("unknown command: <word>").
    """
    cart = Cart()
    while True:
        try:
            line = input()
        except EOFError:
            break
        # TODO: handle the commands
        pass


if __name__ == "__main__":
    main()
