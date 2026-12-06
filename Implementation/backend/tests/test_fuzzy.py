import pytest
try:
    from fuzzy.membership import triangular, shoulder_left, shoulder_right
    from fuzzy.defuzzifier import centroid_defuzzify
    from fuzzy.engine import evaluate_fuzzy_watering
except ImportError:
    from backend.fuzzy.membership import triangular, shoulder_left, shoulder_right
    from backend.fuzzy.defuzzifier import centroid_defuzzify
    from backend.fuzzy.engine import evaluate_fuzzy_watering

def test_membership_functions():
    assert triangular(10, 5, 10, 15) == 1.0
    assert triangular(5, 5, 10, 15) == 0.0
    assert triangular(7.5, 5, 10, 15) == pytest.approx(0.5, 0.01)

    assert shoulder_left(1, 2, 5) == 1.0
    assert shoulder_left(2, 2, 5) == 1.0
    assert shoulder_left(3.5, 2, 5) == pytest.approx(0.5, 0.01)
    assert shoulder_left(6, 2, 5) == 0.0

    assert shoulder_right(30, 33, 38) == 0.0
    assert shoulder_right(35.5, 33, 38) == pytest.approx(0.5, 0.01)
    assert shoulder_right(40, 33, 38) == 1.0

def test_centroid_defuzzifier():
    factor, _ = centroid_defuzzify({})
    assert factor == 1.0

    factor_med, _ = centroid_defuzzify({"Medium": 1.0})
    assert 0.90 < factor_med < 1.10

    factor_hot, _ = centroid_defuzzify({"VeryHigh": 1.0})
    assert factor_hot > 1.25

def test_hot_dry_soil_needs_high_water():
    res = evaluate_fuzzy_watering(
        temp=32.0,
        soil_moisture=15.0,
        humidity=30.0,
        base_water_ml=250
    )
    assert res["finalFuzzyFactor"] >= 1.25
    assert res["suggestedWaterMl"] >= 300
    assert res["shouldSkipOrMinimal"] is False

def test_cold_wet_soil_skips_water():
    res = evaluate_fuzzy_watering(
        temp=12.0,
        soil_moisture=80.0,
        humidity=85.0,
        base_water_ml=250
    )
    assert res["finalFuzzyFactor"] <= 0.20
    assert res["suggestedWaterMl"] == 0
    assert res["shouldSkipOrMinimal"] is True

def test_moderate_dry_soil_needs_water():
    res = evaluate_fuzzy_watering(
        temp=22.0,
        soil_moisture=20.0,
        humidity=50.0,
        base_water_ml=250
    )
    assert res["finalFuzzyFactor"] >= 1.0
    assert res["suggestedWaterMl"] >= 250
    assert res["shouldSkipOrMinimal"] is False

def test_moderate_moist_soil():
    res = evaluate_fuzzy_watering(
        temp=20.0,
        soil_moisture=50.0,
        humidity=60.0,
        base_water_ml=250
    )
    assert res["finalFuzzyFactor"] <= 0.70
    assert res["suggestedWaterMl"] < 200

def test_practical_rounding():
    res = evaluate_fuzzy_watering(
        temp=25.0,
        soil_moisture=25.0,
        humidity=45.0,
        base_water_ml=250
    )
    assert res["suggestedWaterMl"] % 10 == 0
