from cargo_limits import clamp_load, pack_crates


def test_normal_load_is_kept():
    assert clamp_load(40, 100) == 40


# Add more tests below. Every function whose name starts with test_ is a test.
# The code under test is in cargo_limits.py next to this file — read its docstrings.
# Good tests check the edges: negative values, the exact limit, values above it ...
