# Wearable Health Monitor — Digital Twin

Browser-based 3D interface for visualizing biometric data from a wrist-worn sensor module over USB Serial.

---

## 1. Components & Software

### Hardware

| Component | Role |
|-----------|------|
| **ESP8266** (NodeMCU / Wemos D1 Mini) | Main MCU — reads sensors, streams JSON over Serial at 115200 baud |
| **MAX30102** | PPG sensor — Red + IR LEDs for heart rate and SpO₂ |
| **MPU-6050** | 6-axis IMU — accelerometer + gyroscope for wrist orientation |
| **Li-Po battery + A0 divider** | Power source — voltage read via analog pin A0 |

I2C wiring (default ESP8266 pins): SDA → GPIO4, SCL → GPIO5, clock 100 kHz.

### Firmware Libraries (Arduino / PlatformIO)

- `ArduinoJson` — JSON serialization
- `SparkFun MAX3010x` — sensor driver + built-in `checkForBeat()`
- `MPU6050` (I2Cdevlib) — IMU driver
- `Wire` — I2C bus

### Web App (Digital Twin)

| Dependency | Version | Purpose |
|------------|---------|---------|
| **Three.js** | 0.160 | 3D rendering of the device model |
| **GSAP** | 3.12 | Scroll-based animation and transitions |
| **Vite** | 5.x | Dev server and build tool |

**Browser requirement:** Chrome, Edge, or Brave (Web Serial API needed for live hardware connection). Firefox/Safari work in mock-data mode only.

### Setup

```bash
npm install
npm run dev
```

Open the localhost URL (e.g. `http://localhost:5174`).

---

## 2. How It Works

### Data Flow

```
MAX30102 + MPU-6050
        │  (I2C)
        ▼
     ESP8266  ──── Serial @ 115200 ────►  Browser (Web Serial API)
        │                                       │
   reads A0 voltage                       Parses JSON lines
                                                │
                                          Three.js scene updates
                                          telemetry panels refresh
```

1. **Firmware (`board.cpp`)** runs a 10 Hz loop:
   - Reads Red/IR values from MAX30102, runs `checkForBeat()` for BPM.
   - Computes SpO₂ using a simple Red/IR ratio: `SpO₂ = 110 − 25 × (Red/IR)`, clamped 85–100%.
   - Reads accelerometer from MPU-6050, converts to roll/pitch via `atan2`.
   - Reads battery voltage from A0.
   - Serializes everything as a single JSON line and prints to Serial.

2. **Web app** connects via the Web Serial API (`src/serial.js`), parses each JSON line, and feeds data into:
   - A procedurally generated 3D smartwatch model (`src/device_geometry.js`) that rotates to match real wrist orientation.
   - Live telemetry panels showing heart rate, SpO₂, battery, system stats, and a raw PPG waveform.
   - Color-coded alerts (green/yellow/red) based on vital-sign thresholds.

3. **Mock mode** — if no hardware is connected, the app generates simulated data so the UI can be developed and demoed standalone.

### Serial JSON Format

```json
{"o2":98.5,"bp":"120/80","pulse":true,"roll":5.2,"pitch":-3.1,"heap":245,"cpu":80,"temp":0,"volt":3.85,"freq":10,"red":12500,"ir":11200,"count":1250}
```

### Project Structure

| File | Purpose |
|------|---------|
| `board.cpp` | ESP8266 firmware — sensor reading + JSON streaming |
| `src/main.js` | Three.js scene, rendering loop, telemetry processing |
| `src/serial.js` | Web Serial connection with auto-reconnect and line buffering |
| `src/device_geometry.js` | Procedural 3D smartwatch model |
| `index.html` | UI layout and panels |
| `style.css` | Dark terminal-style theme, responsive layout |
| `screenshots/` | UI captures shown below |

---

## Screenshots

Captured in **mock mode** (no hardware connected) at 1440×900, 2× DPI. Click any preview for the full-resolution image.

| State | Preview |
| :--- | :--- |
| **Standby** — assembled 3D device, awaiting data | [<img src="./screenshots/01-standby-assembled.png" alt="Standby view with assembled 3D device" width="420" />](./screenshots/01-standby-assembled.png) |
| **Mock mode — healthy** — live telemetry at ~98% SpO₂ | [<img src="./screenshots/02-mock-healthy.png" alt="Mock mode healthy telemetry" width="420" />](./screenshots/02-mock-healthy.png) |
| **Exploded view** — scroll-driven separation of sensor layers | [<img src="./screenshots/03-exploded-view.png" alt="Exploded 3D view" width="420" />](./screenshots/03-exploded-view.png) |
| **Critical SpO₂** — low-O₂ alert (red vitals + sensor lens) | [<img src="./screenshots/04-critical-low-o2.png" alt="Critical low SpO2 alert" width="420" />](./screenshots/04-critical-low-o2.png) |
| **High temp (fever)** — elevated temperature scenario | [<img src="./screenshots/05-high-temp-fever.png" alt="High temperature fever scenario" width="420" />](./screenshots/05-high-temp-fever.png) |
| **Abnormal (all)** — combined critical alert state | [<img src="./screenshots/06-abnormal-alerts.png" alt="Abnormal all-alerts state" width="420" />](./screenshots/06-abnormal-alerts.png) |

---

## 3. Current Status

**Working:**
- ESP8266 firmware boots, scans I2C, gracefully handles missing sensors.
- MAX30102 reads raw Red/IR, detects beats via SparkFun `checkForBeat()`, computes a 4-sample BPM average.
- MPU-6050 provides roll/pitch from accelerometer data.
- Battery voltage read from A0.
- 10 Hz JSON stream over Serial is stable.
- Web app connects, parses, and visualizes all telemetry in real time.
- 3D model reflects live orientation data.
- Mock data mode works for offline development.
- CSV/JSON data export functional.

**Known Limitations:**
- SpO₂ is calculated using a naive `Red/IR` ratio — not the proper AC/DC method. Readings are unstable and inaccurate.
- No signal filtering on any sensor channel — raw values are noisy.
- No motion rejection — movement causes false BPM spikes and bad SpO₂.
- Blood pressure field (`bp`) is hardcoded `"120/80"` — not measured.
- Temperature field is always `0` (ESP8266 has no on-chip temp sensor like ESP32).
- Orientation is raw accelerometer only — drifts and is noisy without filtering.
- Mechanical sensor mount has no ambient light blocking, causing inconsistent PPG readings.

---

## 4. Improvements

**1. Replace raw Red/IR ratio with proper AC/DC SpO₂ method** 
- Extract DC component using a moving average over the signal.
- AC = signal − DC (the pulsatile component).
- Compute R = (AC_red / DC_red) / (AC_ir / DC_ir).
- Apply calibrated formula: SpO₂ = 104 − 17 × R (or fit your own A − B×R).
- This single change will drastically improve SpO₂ stability and accuracy.

**2. Add signal filtering** 
- Apply a low-pass filter to Red and IR channels.
- Use a moving average window of 8–16 samples.
- Optionally add a median filter to reject single-sample spikes.
- Removes noise and jitter from the PPG waveform.

**3. Motion rejection using MPU-6050** 
- Compute acceleration magnitude: √(ax² + ay² + az²).
- If it deviates significantly from 1g, the wrist is moving.
- During motion: skip beat detection and SpO₂ calculation, hold last-known-good values.
- Eliminates false BPM readings caused by wrist movement.

**4. Improve mechanical sensor mount** 
- Block ambient light leakage around the MAX30102 optical window.
- Add a raised ring or gasket to ensure consistent skin pressure.
- Use an opaque enclosure — any light leak corrupts PPG data.
- Bad mechanics = bad data, regardless of software quality.

**5. Increase sensor hardware averaging**
- Set MAX30102 sample averaging to 8 or 16 (currently 4).
- Tune LED current and ADC range for your skin type.
- Produces a smoother raw waveform before any software filtering.

**6. Use peak-to-peak AC measurement**
- Instead of single-sample AC, compute peak-to-peak amplitude over one full heartbeat cycle.
- Use that as the AC value in the R ratio.
- More accurate and stable SpO₂.

**7. Filter battery voltage**
- Smooth A0 readings with a moving average to eliminate ADC fluctuation.

**8. Filter accelerometer data**
- Low-pass filter accelerometer values before computing roll/pitch.
- Reduces orientation jitter.

**9. Complementary or Kalman filter for orientation**
- Fuse accelerometer + gyroscope data for smooth, drift-free orientation tracking.

**10. Adaptive threshold beat detection**
- Replace the fixed-threshold `checkForBeat()` with a dynamic threshold that adapts to signal amplitude.
- Improves detection across different skin tones and sensor pressures.

**11. Person-specific SpO₂ calibration**
- Measure against a certified pulse oximeter.
- Fit your own calibration constants A and B in: SpO₂ = A − B × R.

**12. Temperature compensation**
- LED output and skin optical properties change with temperature.
- Compensate readings if a temperature sensor is available.
