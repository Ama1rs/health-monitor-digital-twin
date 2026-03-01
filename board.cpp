#include <Wire.h>
#include <ArduinoJson.h>         // Install: ArduinoJson by Benoit Blanchon

// Fix I2C_BUFFER_LENGTH conflict between ESP8266 Wire.h and SparkFun library
#ifdef I2C_BUFFER_LENGTH
#undef I2C_BUFFER_LENGTH
#endif
#define I2C_BUFFER_LENGTH 32

#include "MAX30105.h"            // SparkFun MAX3010x library
#include "heartRate.h"           // Included with SparkFun library
#include "MPU6050.h"

MAX30105 particleSensor;
MPU6050 mpu;

// Sensor availability flags (never halt if a sensor fails)
bool hasMAX30102 = false;
bool hasMPU6050  = false;

// Heart rate calculation
const byte RATE_SIZE = 4;
byte rates[RATE_SIZE];
byte rateSpot = 0;
long lastBeat = 0;
float beatsPerMinute;
int beatAvg;

int sampleCount = 0;

// --- I2C Bus Scanner: reports every device address found ---
void scanI2C() {
    Serial.print("{\"i2c_scan\":[");
    bool first = true;
    for (byte addr = 1; addr < 127; addr++) {
        Wire.beginTransmission(addr);
        if (Wire.endTransmission() == 0) {
            if (!first) Serial.print(",");
            Serial.print("\"0x");
            if (addr < 16) Serial.print("0");
            Serial.print(addr, HEX);
            Serial.print("\"");
            first = false;
        }
        yield();  // Feed WDT during scan
    }
    Serial.println("]}");
    Serial.flush();
}

void setup() {
    Serial.begin(115200);
    delay(500);  // Let serial + USB CDC stabilize after boot
    Serial.println();  // Clear any boot garbage
    Serial.println("{\"status\":\"booting\"}");
    Serial.flush();

    // Try default ESP8266 I2C pins first (GPIO4=SDA, GPIO5=SCL)
    Wire.begin(4, 5);
    Wire.setClock(100000);  // 100 kHz — safe for all wiring lengths

    // Scan I2C bus — this tells us exactly what's connected
    scanI2C();

    // --- Init MAX30102 (addr 0x57) — don't halt if missing ---
    hasMAX30102 = particleSensor.begin(Wire, 100000);
    if (hasMAX30102) {
        particleSensor.setup(0x1F, 4, 2, 100, 411, 4096);
        Serial.println("{\"status\":\"MAX30102 OK\"}");
    } else {
        Serial.println("{\"warn\":\"MAX30102 not found at 0x57\"}");
    }
    Serial.flush();

    // --- Init MPU-6050 (addr 0x68 or 0x69) — don't halt if missing ---
    mpu.initialize();
    hasMPU6050 = mpu.testConnection();
    if (hasMPU6050) {
        Serial.println("{\"status\":\"MPU6050 OK\"}");
    } else {
        Serial.println("{\"warn\":\"MPU6050 not found at 0x68\"}");
    }
    Serial.flush();

    Serial.println("{\"status\":\"ready\"}");
    Serial.flush();
}

void loop() {
    long redValue = 0;
    long irValue  = 0;
    bool pulse    = false;
    float spo2    = 0;
    float roll    = 0;
    float pitch   = 0;

    // --- MAX30102: Read if available ---
    if (hasMAX30102) {
        if (particleSensor.available()) {
            redValue = particleSensor.getRed();
            irValue  = particleSensor.getIR();
            particleSensor.nextSample();
        } else {
            particleSensor.check();
        }

        if (checkForBeat(irValue)) {
            long delta = millis() - lastBeat;
            lastBeat = millis();
            beatsPerMinute = 60 / (delta / 1000.0);
            pulse = true;

            if (beatsPerMinute < 255 && beatsPerMinute > 20) {
                rates[rateSpot++] = (byte)beatsPerMinute;
                rateSpot %= RATE_SIZE;
                beatAvg = 0;
                for (byte x = 0; x < RATE_SIZE; x++) beatAvg += rates[x];
                beatAvg /= RATE_SIZE;
            }
        }

        float ratio = (irValue > 0) ? ((float)redValue / (float)irValue) : 1.0;
        spo2 = 110.0 - 25.0 * ratio;
        spo2 = constrain(spo2, 85.0, 100.0);
    }

    // --- MPU-6050: Read if available ---
    if (hasMPU6050) {
        int16_t ax, ay, az, gx, gy, gz;
        mpu.getMotion6(&ax, &ay, &az, &gx, &gy, &gz);

        float accelX = ax / 16384.0;
        float accelY = ay / 16384.0;
        float accelZ = az / 16384.0;

        roll  = atan2(accelY, accelZ) * 180.0 / PI;
        pitch = atan2(-accelX, sqrt(accelY * accelY + accelZ * accelZ)) * 180.0 / PI;
    }

    // --- ESP8266 System Telemetry ---
    uint32_t freeHeap = ESP.getFreeHeap() / 1024;
    uint32_t cpuFreq  = ESP.getCpuFreqMHz();
    float volt = analogRead(A0) * (4.2 / 1023.0);

    // --- Serialize to JSON ---
    StaticJsonDocument<384> doc;
    doc["o2"]    = (int)(spo2 * 10) / 10.0;
    doc["bp"]    = "120/80";
    doc["pulse"] = pulse;
    doc["roll"]  = (int)(roll * 10) / 10.0;
    doc["pitch"] = (int)(pitch * 10) / 10.0;
    doc["heap"]  = freeHeap;
    doc["cpu"]   = cpuFreq;
    doc["temp"]  = 0;
    doc["volt"]  = (int)(volt * 100) / 100.0;
    doc["freq"]  = 10;
    doc["red"]   = redValue;
    doc["ir"]    = irValue;
    doc["count"] = sampleCount++;

    serializeJson(doc, Serial);
    Serial.println();
    Serial.flush();

    yield();
    delay(100);  // 10 Hz
}