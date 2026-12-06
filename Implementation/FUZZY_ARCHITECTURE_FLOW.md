# 27-Rule Mamdani Fuzzy Inference Architecture

This document describes the 2-dataset data-driven Fuzzy Logic system for plant hydration calibrated by real sensor readings, pot volume, and 27 Mamdani IF-THEN rules.

---

## Architecture Diagram

```mermaid
flowchart TD
    D1["<b>Dataset 1: Plant Catalog</b><br/>30 Plant Species<br/>Base Water (ml/L) & Watering Frequency (Days/Wk)"] --> BASE["<b>Base Water Calculation</b><br/>Base ml = (ml/L) × Pot Volume (L)"]
    D2["<b>Dataset 2: Real Sensor Records</b><br/>• Jasmine (200 records)<br/>• Tomato (100 records)"] --> SENS["<b>Random Sensor Sampling</b><br/>Soil Moisture (%), Temp (°C), Humidity (%)"]
    
    SENS --> FUZZ["<b>Input Fuzzification (3 Inputs)</b><br/>• Temperature: Cold, Moderate, Hot<br/>• Soil Moisture: Dry, Moist, Wet<br/>• Humidity: Low, Medium, High"]
    
    FUZZ --> RULES["<b>27 Mamdani IF-THEN Rules</b><br/>3 × 3 × 3 Full Rule Matrix<br/>MIN t-norm firing strength α_k"]
    
    RULES --> DEFUZZ["<b>Centroid Defuzzification (COA)</b><br/>Consequents: None, VeryLow, Low, Medium, High, VeryHigh<br/>Calculates Crisp Factor z* ∈ [0.0, 1.6]"]
    
    BASE --> FINAL["<b>Crisp Water Volume Output</b><br/>Suggested ml = round10(Base ml × z*)<br/>Verbal Advice in Words + Crisp Bracket"]
    DEFUZZ --> FINAL
    
    FINAL --> EMAIL["<b>Care Circle Email Dispatch</b><br/>Pushed to Friend's Email on Scheduled Date:<br/>• Total Water Quantity (ml)<br/>• Fuzzy explanation in words<br/>• Crisp values (z*, Soil %, Temp °C, Hum %)<br/>• Log-in prompt once watered"]
    
    FINAL --> APP["<b>App UI & Water Logging</b><br/>Watered by Friend/User Name logged"]
```

---

## 1. The Two Datasets

### Dataset 1: Botanical Catalog (`plant_catalog.csv`)
Extracted from `plant_watering_dataset-2.numbers`. Contains **30 plant species** with:
- **Base Water Quantity (1L Pot)**: ml per 1 litre pot volume (e.g., Jasmine = 220 ml/L, Tomato = 280 ml/L).
- **Watering Frequency (Days/Week)**: Recommended watering frequency per week (e.g., Jasmine = 3 days/week, Tomato = 2 days/week).

$$\text{Base Water (ml)} = (\text{Water ml/L from Dataset 1}) \times (\text{Pot Volume in Litres})$$

### Dataset 2: Real Sensor Readings
Provides fluctuating real environmental and substrate sensor telemetry:
- **Jasmine (`keladi_jasmine_200_fluctuating_records.csv`)**: 200 rows of fluctuating `Temperature (°C)`, `Soil Moisture (%)`, and `Humidity (%)`.
- **Tomato (`tomato_irrigation_100_fluctuating_records.csv`)**: 100 rows of fluctuating `Temperature (°C)`, `Soil Moisture` (analog 0–700 calibrated to 0–100%), and `Humidity (%)`.

---

## 2. The Three Fuzzy Inputs

Membership functions defined over normalized real-world sensor domains:

### A. Temperature ($T$) [Domain: $0^\circ\text{C} - 45^\circ\text{C}$]
- **Cold**: Trapezoidal $[0, 0, 10, 18]$
- **Moderate**: Triangular $[15, 22, 28]$
- **Hot**: Trapezoidal $[25, 33, 45, 45]$

### B. Soil Moisture ($SM$) [Domain: $0\% - 100\%$]
- **Dry**: Trapezoidal $[0, 0, 15, 30]$
- **Moist**: Triangular $[20, 45, 70]$
- **Wet**: Trapezoidal $[60, 75, 100, 100]$

### C. Relative Humidity ($RH$) [Domain: $0\% - 100\%$]
- **Low**: Trapezoidal $[0, 0, 30, 45]$
- **Medium**: Triangular $[35, 55, 75]$
- **High**: Trapezoidal $[65, 80, 100, 100]$

---

## 3. The Six Output Consequents

The output domain represents the **Watering Adjustment Multiplier** $z \in [0.0, 1.6]$:

| Linguistic Term | Center Peak | Range | Physical Meaning |
|---|---|---|---|
| **None** | $0.00$ | $[0.0, 0.15]$ | Skip watering / 0 ml pour (soil is wet or freezing) |
| **VeryLow** | $0.25$ | $[0.10, 0.45]$ | Minimal sip (cold/high humidity damp conditions) |
| **Low** | $0.60$ | $[0.40, 0.80]$ | Reduced pour (cooler or moist conditions) |
| **Medium** | $1.00$ | $[0.80, 1.20]$ | Standard baseline hydration |
| **High** | $1.35$ | $[1.15, 1.50]$ | Increased pour (dry soil or warm weather) |
| **VeryHigh** | $1.60$ | $[1.40, 1.60]$ | Maximum hydration (hot, dry soil, arid air) |

---

## 4. The 27 Mamdani IF-THEN Rules

Every combination of Temperature (3) $\times$ Soil Moisture (3) $\times$ Humidity (3) is explicitly mapped:

```
R1:  IF Temp is Cold     AND Soil is Dry   AND Humidity is Low    THEN Water is Low
R2:  IF Temp is Cold     AND Soil is Dry   AND Humidity is Medium THEN Water is Low
R3:  IF Temp is Cold     AND Soil is Dry   AND Humidity is High   THEN Water is VeryLow
R4:  IF Temp is Cold     AND Soil is Moist AND Humidity is Low    THEN Water is VeryLow
R5:  IF Temp is Cold     AND Soil is Moist AND Humidity is Medium THEN Water is VeryLow
R6:  IF Temp is Cold     AND Soil is Moist AND Humidity is High   THEN Water is None
R7:  IF Temp is Cold     AND Soil is Wet   AND Humidity is Low    THEN Water is None
R8:  IF Temp is Cold     AND Soil is Wet   AND Humidity is Medium THEN Water is None
R9:  IF Temp is Cold     AND Soil is Wet   AND Humidity is High   THEN Water is None

R10: IF Temp is Moderate AND Soil is Dry   AND Humidity is Low    THEN Water is High
R11: IF Temp is Moderate AND Soil is Dry   AND Humidity is Medium THEN Water is High
R12: IF Temp is Moderate AND Soil is Dry   AND Humidity is High   THEN Water is Medium
R13: IF Temp is Moderate AND Soil is Moist AND Humidity is Low    THEN Water is Medium
R14: IF Temp is Moderate AND Soil is Moist AND Humidity is Medium THEN Water is Medium
R15: IF Temp is Moderate AND Soil is Moist AND Humidity is High   THEN Water is Low
R16: IF Temp is Moderate AND Soil is Wet   AND Humidity is Low    THEN Water is None
R17: IF Temp is Moderate AND Soil is Wet   AND Humidity is Medium THEN Water is None
R18: IF Temp is Moderate AND Soil is Wet   AND Humidity is High   THEN Water is None

R19: IF Temp is Hot      AND Soil is Dry   AND Humidity is Low    THEN Water is VeryHigh
R20: IF Temp is Hot      AND Soil is Dry   AND Humidity is Medium THEN Water is VeryHigh
R21: IF Temp is Hot      AND Soil is Dry   AND Humidity is High   THEN Water is High
R22: IF Temp is Hot      AND Soil is Moist AND Humidity is Low    THEN Water is High
R23: IF Temp is Hot      AND Soil is Moist AND Humidity is Medium THEN Water is Medium
R24: IF Temp is Hot      AND Soil is Moist AND Humidity is High   THEN Water is Low
R25: IF Temp is Hot      AND Soil is Wet   AND Humidity is Low    THEN Water is VeryLow
R26: IF Temp is Hot      AND Soil is Wet   AND Humidity is Medium THEN Water is None
R27: IF Temp is Hot      AND Soil is Wet   AND Humidity is High   THEN Water is None
```

---

## 5. Centroid Defuzzification (Center of Area)

1. For each rule $k$:
   $$\alpha_k = \min(\mu_{T_k}(T), \mu_{SM_k}(SM), \mu_{RH_k}(RH))$$
2. Aggregate output membership across the continuous universe $z \in [0.0, 1.6]$:
   $$\mu_{\text{agg}}(z) = \max_{k=1}^{27} (\min(\alpha_k, \mu_{C_k}(z)))$$
3. Calculate crisp multiplier $z^*$ using Center of Area integration:
   $$z^* = \frac{\int_{0.0}^{1.6} z \cdot \mu_{\text{agg}}(z) \, dz}{\int_{0.0}^{1.6} \mu_{\text{agg}}(z) \, dz}$$
4. Calculate final suggested water volume:
   $$V_{\text{suggested}} = \begin{cases} 0 & \text{if } z^* < 0.20 \text{ or dominant soil is Wet} \\ \max(10, \text{round}_{10}(\text{Base Water} \times z^*)) & \text{otherwise} \end{cases}$$

## 6. Care Circle Email Reminders

When triggered on the scheduled watering date:
- Sent to the user's friend email address.
- **Total Water Quantity (ml)**: Exact suggested volume in ml.
- **Fuzzy Logic Explanation in Words**: Clear linguistic reasoning (e.g., *"Substantially increase water"*, *"Maintain standard hydration"*, *"Drastically reduce water (minimal pour)"*).
- **Crisp Values**: Crisp multiplier $z^*$, Base volume in ml, and sensor readings (Soil Moisture %, Temperature °C, Humidity %).
- **Application Login Prompt**: Direct prompt asking the friend to log into the application once watered.
- **Logging**: When confirmed, logs the watering session under that person's name (e.g. *"Watered by Alex Carter"*).
