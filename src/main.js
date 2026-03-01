import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SerialHandler } from './serial.js';

// Register GSAP plugins
gsap.registerPlugin(ScrollTrigger);

// --- CONFIG ---
const CONFIG = {
    colors: {
        bg: 0x0a0a0c,
        accent: 0x00ff41,
        pcb_esp32: 0x222222, // Lighter black
        pcb_sensor: 0x006622, // Brighter green
        pcb_motion: 0x1055bb, // True MPU-6050 breakout blue
        metal: 0xccddee,
        glass: 0x88ccff,
    }
};

// --- SCENE SETUP ---
const canvas = document.querySelector('#webgl');
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colors.bg);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(6, 4, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.6;

// --- LIGHTING ---
const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 3);
keyLight.position.set(5, 10, 5);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x00ff41, 1.0);
fillLight.position.set(-5, 0, 5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 2.0);
rimLight.position.set(-5, 5, -5);
scene.add(rimLight);

const pointLight = new THREE.PointLight(0x00ff41, 1.0, 10);
pointLight.position.set(2, 2, 2);
scene.add(pointLight);

// --- MODEL LAYERS ---
const deviceGroup = new THREE.Group();
const motionPivot = new THREE.Group();
deviceGroup.add(motionPivot);
scene.add(deviceGroup);

// LAYER 4: LOGIC FOUNDATION (ESP8266) 
const logicFoundation = new THREE.Group();

// Main PCB with beveled edges appearance
const esp32Pcb = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.1, 3.5),
    new THREE.MeshStandardMaterial({
        color: CONFIG.colors.pcb_esp32,
        roughness: 0.4,
        metalness: 0.1,
        side: THREE.DoubleSide
    })
);
logicFoundation.add(esp32Pcb);

// PCB edge/rim (darker, to show depth)
const pcbEdge = new THREE.Mesh(
    new THREE.BoxGeometry(2.52, 0.02, 3.52),
    new THREE.MeshStandardMaterial({
        color: 0x0a0a0a,
        roughness: 0.6,
        metalness: 0.05
    })
);
pcbEdge.position.y = -0.06;
logicFoundation.add(pcbEdge);

// ESP8266 Module (larger, more prominent)
const wroom = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.15, 1.5),
    new THREE.MeshStandardMaterial({ 
        color: 0x555555, 
        metalness: 0.8, 
        roughness: 0.3,
        emissive: 0x111111,
        emissiveIntensity: 0.2
    })
);
wroom.position.set(0.3, 0.1, 0.3);
logicFoundation.add(wroom);

// Small capacitors/passives (scattered)
const capMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xaa8833, 
    metalness: 0.2, 
    roughness: 0.5 
});
[[0.8, 0.08, -0.6], [-0.7, 0.08, 0.8], [1.0, 0.08, 0.2]].forEach(pos => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.2), capMaterial);
    cap.position.set(...pos);
    logicFoundation.add(cap);
});

// Voltage regulator (SOP package)
const vreg = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.06, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.4, roughness: 0.4 })
);
vreg.position.set(-0.5, 0.08, -0.8);
logicFoundation.add(vreg);

// USB-C Port (wider, squarer than micro-USB)
const usbPort = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.22, 0.32),
    new THREE.MeshStandardMaterial({
        color: 0x888888,
        metalness: 0.9,
        roughness: 0.1
    })
);
usbPort.position.set(0, 0.09, 1.77);
logicFoundation.add(usbPort);

// USB-C inner oval void (the actual port opening)
const usbCInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.14, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.3, roughness: 0.9 })
);
usbCInner.position.set(0, 0.09, 1.89);
logicFoundation.add(usbCInner);

// USB-C shell top highlight
const usbShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.60, 0.03, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xbbcccc, metalness: 0.95, roughness: 0.05 })
);
usbShield.position.set(0, 0.21, 1.77);
logicFoundation.add(usbShield);

// Test points (small vias)
[[0.6, 0.08, -1.3], [-0.8, 0.08, -1.2], [0.0, 0.08, -1.4]].forEach(pos => {
    const via = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.9, roughness: 0.05 })
    );
    via.position.set(...pos);
    logicFoundation.add(via);
});

motionPivot.add(logicFoundation);

// LAYER 3: MOTION ENGINE (MPU-6050)
const motionEngine = new THREE.Group();

// Base PCB
const mpuPcb = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.08, 1.5),
    new THREE.MeshStandardMaterial({
        color: CONFIG.colors.pcb_motion,
        roughness: 0.35,
        emissive: 0x0033aa,
        emissiveIntensity: 0.08,
        side: THREE.DoubleSide
    })
);
motionEngine.add(mpuPcb);

// PCB edge
const mpuEdge = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.02, 1.52),
    new THREE.MeshStandardMaterial({
        color: 0x004400,
        roughness: 0.5,
        metalness: 0.05
    })
);
mpuEdge.position.y = -0.05;
motionEngine.add(mpuEdge);

// MPU-6050 IC (BGA package - larger, darker)
const mpuChip = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.08, 0.6),
    new THREE.MeshStandardMaterial({ 
        color: 0x0a0a0a, 
        metalness: 0.7, 
        roughness: 0.3 
    })
);
mpuChip.position.set(0, 0.08, 0);
motionEngine.add(mpuChip);

// Small passives around IMU
[[0.4, 0.06, -0.4], [-0.4, 0.06, 0.4], [0.3, 0.06, 0.3]].forEach(pos => {
    const comp = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.04, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x996633, metalness: 0.2 })
    );
    comp.position.set(...pos);
    motionEngine.add(comp);
});

// Gold test pads
[[0.6, 0.06, 0.6], [-0.6, 0.06, 0.6], [0.6, 0.06, -0.6], [-0.6, 0.06, -0.6]].forEach(pos => {
    const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.95 })
    );
    pad.position.set(...pos);
    motionEngine.add(pad);
});

// Pin header row on left side of MPU-6050 board (8 pins: VCC, GND, SCL, SDA, XDA, XCL, AD0, INT)
const pinMat = new THREE.MeshStandardMaterial({ color: 0xffcc88, metalness: 0.85, roughness: 0.1 });
const pinHousingMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7, metalness: 0.0 });
// 8-pin black housing strip
const pinHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.1, 0.9),
    pinHousingMat
);
pinHousing.position.set(-0.82, 0.08, 0.05);
motionEngine.add(pinHousing);
// 8 individual gold pins
for (let i = 0; i < 8; i++) {
    const pin = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.18, 0.04),
        pinMat
    );
    pin.position.set(-0.82, 0.12, -0.315 + i * 0.09);
    motionEngine.add(pin);
}
// Second pin header row on right side (INT, AD0, XCL, XDA)
const pinHousing2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.1, 0.45),
    pinHousingMat
);
pinHousing2.position.set(0.82, 0.08, 0.23);
motionEngine.add(pinHousing2);
for (let i = 0; i < 4; i++) {
    const pin2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.18, 0.04),
        pinMat
    );
    pin2.position.set(0.82, 0.12, 0.05 + i * 0.09);
    motionEngine.add(pin2);
}
// Voltage regulator / small 3-pin IC on the board
const mpu3pin = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.4 })
);
mpu3pin.position.set(0.45, 0.07, -0.55);
motionEngine.add(mpu3pin);
// Two small decoupling caps near IC
[[-0.2, 0.06, -0.55], [0.1, 0.06, -0.55]].forEach(pos => {
    const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xaa8833, metalness: 0.1 })
    );
    cap.position.set(...pos);
    motionEngine.add(cap);
});

motionEngine.position.y = 0.15;
motionPivot.add(motionEngine);

// LAYER 2: HEALTH MODULE (MAX30102)
const healthModule = new THREE.Group();

// Base PCB
const maxPcb = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.08, 1.5),
    new THREE.MeshStandardMaterial({
        color: CONFIG.colors.pcb_sensor,
        roughness: 0.3,
        emissive: CONFIG.colors.pcb_sensor,
        emissiveIntensity: 0.1,
        side: THREE.DoubleSide
    })
);
healthModule.add(maxPcb);

// PCB edge
const maxEdge = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.02, 1.52),
    new THREE.MeshStandardMaterial({
        color: 0x003300,
        roughness: 0.5,
        metalness: 0.05
    })
);
maxEdge.position.y = -0.05;
healthModule.add(maxEdge);

// Sensor mounting bracket (raised platform)
const sensorBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.04, 0.8),
    new THREE.MeshStandardMaterial({
        color: 0x1a3a1a,
        roughness: 0.4,
        metalness: 0.1
    })
);
sensorBracket.position.set(0, 0.08, 0);
healthModule.add(sensorBracket);

// MAX30102 Sensor IC (center)
const maxChip = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.08, 0.35),
    new THREE.MeshStandardMaterial({ 
        color: 0x001a00, 
        metalness: 0.6, 
        roughness: 0.35,
        emissive: 0x003300,
        emissiveIntensity: 0.15
    })
);
maxChip.position.set(0, 0.1, -0.15);
healthModule.add(maxChip);

// Red LED (620nm) - positioned for wrist contact
const redLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 16),
    new THREE.MeshStandardMaterial({ 
        color: 0xff3333, 
        metalness: 0.4, 
        roughness: 0.3,
        emissive: 0xff0000,
        emissiveIntensity: 0.3
    })
);
redLed.scale.set(1, 0.4, 1);
redLed.position.set(-0.1, 0.1, 0.15);
healthModule.add(redLed);

// IR LED (880nm) - next to red LED
const irLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 16),
    new THREE.MeshStandardMaterial({ 
        color: 0x331100, 
        metalness: 0.4, 
        roughness: 0.3,
        emissive: 0x660000,
        emissiveIntensity: 0.2
    })
);
irLed.scale.set(1, 0.4, 1);
irLed.position.set(0.1, 0.1, 0.15);
healthModule.add(irLed);

// Photodiode (detector)
const photodiode = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 16, 16),
    new THREE.MeshStandardMaterial({ 
        color: 0x0033ff, 
        metalness: 0.5, 
        roughness: 0.2,
        emissive: 0x0066ff,
        emissiveIntensity: 0.2
    })
);
photodiode.scale.set(1, 0.3, 1);
photodiode.position.set(0, 0.09, 0.3);
healthModule.add(photodiode);

// Optical window/lens (glass dome)
const sensorLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 32, 32),
    new THREE.MeshPhysicalMaterial({ 
        color: 0x00ff41,
        transparent: true,
        opacity: 0.15,
        transmission: 0.9,
        roughness: 0.05,
        emissive: 0x00ff41,
        emissiveIntensity: 0.5
    })
);
sensorLens.scale.set(1, 0.3, 1);
sensorLens.position.set(0, 0.1, 0.15);
sensorLens.name = 'SensorLens';
healthModule.add(sensorLens);

// Decoupling capacitors
[[0.35, 0.06, -0.5], [-0.35, 0.06, -0.5]].forEach(pos => {
    const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.04, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x996633, metalness: 0.2 })
    );
    cap.position.set(...pos);
    healthModule.add(cap);
});

healthModule.position.y = 0.3;
motionPivot.add(healthModule);

// --- HOT GLUE BLOBS (translucent, holding components together) ---
const hotGlueMat = new THREE.MeshPhysicalMaterial({
    color: 0xaaccee,
    transparent: true,
    opacity: 0.52,
    transmission: 0.35,
    roughness: 0.08,
    thickness: 0.4
});
const glueBlobs = [
    { pos: [0.7,  0.55,  0.35], scale: [0.55, 0.38, 0.45] },
    { pos: [-0.65, 0.52, 0.28], scale: [0.48, 0.32, 0.55] },
    { pos: [0.5,  0.58, -0.5],  scale: [0.40, 0.30, 0.42] },
    { pos: [-0.4, 0.50, -0.45], scale: [0.52, 0.28, 0.40] },
    { pos: [0.0,  0.48,  0.6],  scale: [0.60, 0.25, 0.38] },
    { pos: [0.6,  0.50, -0.1],  scale: [0.35, 0.34, 0.44] },
];
glueBlobs.forEach(({ pos, scale }) => {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), hotGlueMat);
    blob.scale.set(...scale);
    blob.position.set(...pos);
    motionPivot.add(blob);
});

// --- COLORED WIRES ---
function createWire(points, color) {
    const curve = new THREE.CatmullRomCurve3(
        points.map(p => new THREE.Vector3(...p))
    );
    const geo = new THREE.TubeGeometry(curve, 24, 0.028, 8, false);
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.55 });
    return new THREE.Mesh(geo, mat);
}

// Red wire — VCC power from board to MPU
motionPivot.add(createWire([
    [-0.55, 0.12, 0.85],
    [-0.70, 0.32, 0.50],
    [-0.80, 0.46, 0.10],
    [-0.80, 0.55, -0.25],
    [-0.68, 0.60, -0.55]
], 0xdd1111));

// Second red wire going to sensor side
motionPivot.add(createWire([
    [0.40, 0.12, 0.90],
    [0.65, 0.38, 0.55],
    [0.70, 0.52, 0.20],
    [0.55, 0.60, -0.15]
], 0xee2222));

// Black wire — GND
motionPivot.add(createWire([
    [-0.50, 0.12, 1.0],
    [-0.60, 0.28, 0.65],
    [-0.75, 0.40, 0.25],
    [-0.78, 0.50, -0.10],
    [-0.72, 0.58, -0.48]
], 0x111111));

// Yellow wire — I2C / data
motionPivot.add(createWire([
    [0.50, 0.15, 0.80],
    [0.72, 0.35, 0.45],
    [0.80, 0.52, 0.05],
    [0.70, 0.62, -0.30],
    [0.55, 0.65, -0.60]
], 0xddcc00));

// Small tactile push button on top of ESP8266 board
const btnBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5, metalness: 0.4 })
);
btnBody.position.set(-0.6, 0.15, -1.2);
logicFoundation.add(btnBody);
const btnCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.3, metalness: 0.6 })
);
btnCap.position.set(-0.6, 0.25, -1.2);
logicFoundation.add(btnCap);

// Position & orient device — centred in the right-hand model area
deviceGroup.position.set(1.0, -0.2, 0);
deviceGroup.scale.set(0.72, 0.72, 0.72);

// Slight tilt so the top face (sensors) is clearly visible
deviceGroup.rotation.set(0.35, -0.45, 0);

// --- EXPLODED VIEW ANIMATION ---
const tl = gsap.timeline({
    scrollTrigger: {
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        scrub: 1.5,
    }
});

tl.to(logicFoundation.position, { y: -1.5, duration: 1 }, 0)
    .to(motionEngine.position,  { y: 1.5,  duration: 1 }, 0)
    .to(healthModule.position,  { y: 3.5,  duration: 1 }, 0)
    .to(deviceGroup.rotation,   { y: -0.45 + (-0.5), x: 0.35 + 0.35, duration: 1 }, 0);

// --- SPATIAL MIRRORING & TELEMETRY ---
const serial = new SerialHandler();
const btn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const mockBtn = document.getElementById('mock-btn');
const statusVal = document.getElementById('status-val');
const statusBadge = document.getElementById('status-badge');
const portInfo = document.getElementById('port-info');
const portNameEl = document.getElementById('port-name');
const o2Val = document.getElementById('o2-val');
const uptimeVal = document.getElementById('uptime-val');
const errorMsg = document.getElementById('error-message');
const loadingOverlay = document.getElementById('loading-overlay');

let startTime = null;
let telemetryHistory = []; // For data export
let currentDataSource = 'none'; // Track: 'mock', 'real', or 'none'

// Function to clear all UI data
function clearAllData() {
    // Clear vital signs
    document.getElementById('o2-val').innerText = '--';
    
    // Clear hardware state
    document.getElementById('heap-val').innerText = '-- KB';
    document.getElementById('cpu-val').innerText = '-- MHz';
    document.getElementById('temp-val').innerText = 'N/A';
    document.getElementById('hall-val').innerText = '-- dBm';
    document.getElementById('volt-val').innerText = '--V';
    
    // Clear transmission health
    document.getElementById('freq-val').innerText = '-- Hz';
    document.getElementById('uptime-val').innerText = '00:00:00';
    
    // Clear sensor raw telemetry
    document.getElementById('red-val').innerText = '--';
    document.getElementById('ir-val').innerText = '--';
    document.getElementById('count-val').innerText = '0';
    
    // Clear status indicators
    document.getElementById('o2-status').innerText = '(PENDING)';
    
    // Reset classes
    document.getElementById('o2-val').className = 'vital-value';
    document.getElementById('temp-val').className = 'spec-value';
    document.getElementById('o2-status').className = 'vital-status';
    
    // Clear telemetry history
    telemetryHistory = [];
}

// Hide loading overlay after 2 seconds
setTimeout(() => {
    loadingOverlay.classList.add('hidden');
}, 2000);

// --- ALERT THRESHOLD RANGES ---
const THRESHOLDS = {
    o2: { critical: 90, warning: 95, normal: 100 },
    temp: { critical: 40, warning: 38, normal: 36.5 }
};

function getThresholdStatus(value, thresholdKey) {
    const val = parseFloat(value);
    const thresholds = THRESHOLDS[thresholdKey];
    
    if (thresholdKey === 'o2') {
        // O2: lower is worse
        if (val <= thresholds.critical) return 'critical';
        if (val <= thresholds.warning) return 'warning';
    } else if (thresholdKey === 'systolic') {
        // Systolic: higher is worse
        if (val >= thresholds.critical) return 'critical';
        if (val >= thresholds.warning) return 'warning';
    } else if (thresholdKey === 'temp') {
        // Temperature: higher is worse
        if (val >= thresholds.critical) return 'critical';
        if (val >= thresholds.warning) return 'warning';
    }
    return 'normal';
}

function updateValueWithAnimation(element, newValue) {
    if (element.innerText !== newValue) {
        element.classList.add('updating');
        element.innerText = newValue;
        setTimeout(() => element.classList.remove('updating'), 300);
    }
}

function showError(message) {
    errorMsg.innerText = message;
    errorMsg.classList.add('show');
    statusBadge.classList.remove('active');
    statusBadge.classList.add('error');
    setTimeout(() => {
        errorMsg.classList.remove('show');
    }, 5000);
}

// Connect Button
btn.addEventListener('click', async () => {
    const success = await serial.connect();

    if (success && serial.isConnected) {
        currentDataSource = 'real';
        clearAllData();
        startTime = Date.now();
        statusVal.innerText = "LINK ESTABLISHED";
        statusVal.classList.add('active');
        statusBadge.classList.add('active');
        btn.style.display = 'none';
        disconnectBtn.style.display = 'flex';
        portInfo.style.display = 'flex';
        portNameEl.innerText = serial.portName;
        mockBtn.disabled = true;
        mockBtn.style.opacity = '0.5';
    }
});

// Disconnect Button
disconnectBtn.addEventListener('click', async () => {
    const success = await serial.disconnect();
    
    if (success) {
        currentDataSource = 'none';
        clearAllData();
        startTime = null;
        statusVal.innerText = "STANDBY";
        statusVal.classList.remove('active');
        statusBadge.classList.remove('active');
        btn.style.display = 'flex';
        disconnectBtn.style.display = 'none';
        portInfo.style.display = 'none';
        mockBtn.disabled = false;
        mockBtn.style.opacity = '1';
    }
});

// Mock Mode Toggle
mockBtn.addEventListener('click', () => {
    serial.toggleMock();
    
    if (serial.isMocking) {
        currentDataSource = 'mock';
        clearAllData();
        mockBtn.classList.add('active');
        btn.disabled = true;
        btn.style.opacity = '0.5';
        startTime = Date.now();
        statusVal.innerText = "MOCK MODE ACTIVE";
        statusVal.classList.add('active');
        statusBadge.classList.add('active');
        portInfo.style.display = 'flex';
        portNameEl.innerText = "MOCK";
        document.getElementById('scenario-selector').style.display = 'flex';
    } else {
        currentDataSource = 'none';
        clearAllData();
        mockBtn.classList.remove('active');
        btn.disabled = false;
        btn.style.opacity = '1';
        startTime = null;
        statusVal.innerText = "STANDBY";
        statusVal.classList.remove('active');
        statusBadge.classList.remove('active');
        portInfo.style.display = 'none';
        document.getElementById('scenario-selector').style.display = 'none';
    }
});

// Scenario Selector for Mock Mode
const scenarioSelect = document.getElementById('scenario-select');
scenarioSelect?.addEventListener('change', (e) => {
    const scenario = e.target.value;
    serial.setMockScenario(scenario);
    console.log(`Mock scenario changed to: ${scenario}`);
});

// Data Export
document.getElementById('export-csv').addEventListener('click', () => {
    if (telemetryHistory.length === 0) {
        showError('No data to export');
        return;
    }
    
    const csv = convertToCSV(telemetryHistory);
    downloadFile(csv, 'telemetry-data.csv', 'text/csv');
});

document.getElementById('export-json').addEventListener('click', () => {
    if (telemetryHistory.length === 0) {
        showError('No data to export');
        return;
    }
    
    const json = JSON.stringify(telemetryHistory, null, 2);
    downloadFile(json, 'telemetry-data.json', 'application/json');
});

function convertToCSV(data) {
    if (!data || data.length === 0) return '';
    
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map(row => 
        Object.values(row).map(val => 
            typeof val === 'string' ? `"${val}"` : val
        ).join(',')
    );
    
    return [headers, ...rows].join('\n');
}

function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Update Uptime
setInterval(() => {
    if (startTime) {
        const diff = Math.floor((Date.now() - startTime) / 1000);
        const h = String(Math.floor(diff / 3600)).padStart(2, '0');
        const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
        const s = String(diff % 60).padStart(2, '0');
        uptimeVal.innerText = `${h}:${m}:${s}`;
    }
}, 1000);

// Model Visual Reactions to Vital Signs
function updateModelHealthState(value, metric) {
    let intensity = 0.3;
    let glowColor = 0x00ff41; // Default: healthy green

    if (metric === 'o2') {
        // O2: 90-100% range
        if (value >= 95) {
            glowColor = 0x00ff41; // Bright green - healthy
            intensity = 0.4;
        } else if (value >= 90) {
            glowColor = 0xffaa00; // Orange - warning
            intensity = 0.5;
        } else {
            glowColor = 0xff3333; // Red - critical
            intensity = 0.7;
        }
    } else if (metric === 'temp') {
        // Temperature: 36-40°C range
        if (value <= 37.5) {
            glowColor = 0x00ff41; // Green - normal
            intensity = 0.3;
        } else if (value <= 38.5) {
            glowColor = 0xffaa00; // Orange - elevated
            intensity = 0.5;
        } else {
            glowColor = 0xff3333; // Red - high fever
            intensity = 0.7;
        }
    }
    
    const colorObj = new THREE.Color(glowColor);
    
    // Update sensor lens
    if (sensorLens && sensorLens.material) {
        sensorLens.material.emissive = colorObj;
        sensorLens.material.emissiveIntensity = intensity;
        sensorLens.material.needsUpdate = true;
    }
    
    // Update PCB components glow
    if (healthModule && Array.isArray(healthModule.children)) {
        healthModule.children.forEach(child => {
            if (child.material && child.material.emissive !== undefined) {
                child.material.emissive = colorObj;
                child.material.emissiveIntensity = intensity * 0.2;
                child.material.needsUpdate = true;
            }
        });
    }
}

serial.onError = (error) => {
    showError(error);
};

serial.onData = (data) => {
    // Only process data from current source - prevent mixing
    if (currentDataSource === 'none') return;

    // Record telemetry for export
    telemetryHistory.push({
        timestamp: new Date().toISOString(),
        ...data
    });
    
    // Keep only last 1000 samples to avoid memory issues
    if (telemetryHistory.length > 1000) {
        telemetryHistory.shift();
    }

    // Vitals with Alert Thresholds
    if (data.o2) {
        const o2Status = getThresholdStatus(data.o2, 'o2');
        o2Val.className = `vital-value ${o2Status}`;
        updateValueWithAnimation(o2Val, data.o2);
        updateStatusWithAnimation(document.getElementById('o2-status'), o2Status);
        
        // Model reaction: Display glow changes based on O2 level
        updateModelHealthState(parseFloat(data.o2), 'o2');
    }
    
    // Hardware & Transmission Telemetry
    if (data.heap) updateValueWithAnimation(document.getElementById('heap-val'), `${data.heap} KB`);
    if (data.cpu) updateValueWithAnimation(document.getElementById('cpu-val'), `${data.cpu} MHz`);
    
    if (data.temp) {
        const tempStatus = getThresholdStatus(data.temp, 'temp');
        document.getElementById('temp-val').className = `spec-value ${tempStatus}`;
        updateValueWithAnimation(document.getElementById('temp-val'), `${data.temp} °C`);
        
        // Model reaction: PCB color glow based on temperature
        updateModelHealthState(parseFloat(data.temp), 'temp');
    }
    
    if (data.hall != null) updateValueWithAnimation(document.getElementById('hall-val'), `${data.hall} dBm`);
    if (data.volt) updateValueWithAnimation(document.getElementById('volt-val'), `${data.volt}V`);
    if (data.freq != null) updateValueWithAnimation(document.getElementById('freq-val'), `${data.freq} Hz`);

    // Raw Sensor PPG Stream
    if (data.red != null) updateValueWithAnimation(document.getElementById('red-val'), data.red);
    if (data.ir  != null) updateValueWithAnimation(document.getElementById('ir-val'),  data.ir);
    if (data.count != null) updateValueWithAnimation(document.getElementById('count-val'), data.count);

    // Spatial Mirroring (MPU-6050) - DISABLED during mock mode to prevent swaying
    if (currentDataSource === 'real' && data.roll !== undefined && data.pitch !== undefined) {
        gsap.to(motionPivot.rotation, {
            x: THREE.MathUtils.degToRad(data.pitch),
            z: -THREE.MathUtils.degToRad(data.roll),
            duration: 0.2,
            overwrite: true,
            ease: "power2.out"
        });
    }

    // Pulse Effect (Heartbeat throb)
    if (data.pulse && sensorLens) {
        const o2Value = parseFloat(data.o2) || 95;
        gsap.to(sensorLens.material, {
            emissive: (o2Value > 95) ? 0x00ff41 : 0xff0000,
            emissiveIntensity: 2.5,
            duration: 0.1,
            yoyo: true,
            repeat: 1
        });

        gsap.to(motionPivot.scale, {
            x: 1.04, y: 1.04, z: 1.04,
            duration: 0.1,
            yoyo: true,
            repeat: 1,
            overwrite: 'auto'
        });
    }
};

function updateStatusWithAnimation(element, status) {
    if (element) {
        element.className = `vital-status ${status}`;
        const statusText = status === 'critical' ? 'CRITICAL' : 
                          status === 'warning' ? 'WARNING' : 'NORMAL';
        updateValueWithAnimation(element, `(${statusText})`);
    }
}

// --- RENDER LOOP ---
function animate() {
    requestAnimationFrame(animate);

    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
