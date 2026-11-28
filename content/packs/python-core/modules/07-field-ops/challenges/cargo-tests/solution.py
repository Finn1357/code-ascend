from cargo_limits import clamp_load, pack_crates


def test_normal_load_is_kept():
    assert clamp_load(40, 100) == 40


def test_negative_weight_becomes_zero():
    assert clamp_load(-5, 100) == 0


def test_weight_above_limit_is_capped():
    assert clamp_load(150, 100) == 100


def test_crate_that_fits_exactly_is_packed():
    assert pack_crates([50, 50], 100) == [50, 50]


def test_packing_stops_at_first_crate_that_does_not_fit():
    assert pack_crates([60, 50, 10], 100) == [60]
