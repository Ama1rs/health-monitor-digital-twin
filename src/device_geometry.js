import * as THREE from 'three';

/**
 * Generates a high-fidelity procedural representation of the actual wrist-worn
 * health monitor prototype as built in hardware, based on reference images.
 *
 * Physical composition (bottom to top):
 *   - Black velcro wrist strap (top + bottom bands)
 *   - Carrier pad (velcro hook side, the flat base)
 *   - ESP8266 / base controller PCB (dark PCB, USB-C edge)
 *   - MAX30102 PPG sensor PCB (green, under-wrist facing)
 *   - MPU-6050 IMU breakout PCB (bright blue, 8-pin header on left)
 *   - Hot-glue blobs (translucent blue-white, holding modules together)
 *   - Red / Black / Yellow wires running between boards
 *   - Small tactile push button on the base board
 */
export function createHighFidelityDevice() {
    const group = new THREE.Group();

    // â”€â”€â”€ SHARED MATERIALS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const matVelcro = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a, roughness: 0.97, metalness: 0.0
    });
    const matVelcroHook = new THREE.MeshStandardMaterial({
        color: 0x2d2d2d, roughness: 0.92, metalness: 0.0
    });
    const matPcbDark = new THREE.MeshStandardMaterial({
        color: 0x1c1c1c, roughness: 0.45, metalness: 0.08
    });
    const matPcbBlue = new THREE.MeshStandardMaterial({
        color: 0x1055bb, roughness: 0.35, metalness: 0.05,
        emissive: 0x0033aa, emissiveIntensity: 0.07
    });
    const matPcbGreen = new THREE.MeshStandardMaterial({
        color: 0x006622, roughness: 0.38, metalness: 0.06,
        emissive: 0x003311, emissiveIntensity: 0.06
    });
    const matChip = new THREE.MeshStandardMaterial({
        color: 0x0a0a0a, roughness: 0.3, metalness: 0.65
    });
    const matGold = new THREE.MeshStandardMaterial({
        color: 0xffcc88, metalness: 0.88, roughness: 0.08
    });
    const matPinBlack = new THREE.MeshStandardMaterial({
        color: 0x111111, roughness: 0.7, metalness: 0.0
    });
    const matUsbC = new THREE.MeshStandardMaterial({
        color: 0x999999, metalness: 0.9, roughness: 0.08
    });
    const matHotGlue = new THREE.MeshPhysicalMaterial({
        color: 0xaaddff, transparent: true, opacity: 0.55,
        transmission: 0.35, roughness: 0.07, thickness: 0.4
    });
    const matSensor = new THREE.MeshStandardMaterial({
        color: 0x00ff41, emissive: 0x00ff41, emissiveIntensity: 0.55,
        metalness: 0.1, roughness: 0.3
    });

    // â”€â”€â”€ VELCRO STRAP â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Upper band (toward fingers)
    const strapUpper = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.22, 5.2), matVelcro
    );
    strapUpper.position.set(0, -0.11, -3.9);
    group.add(strapUpper);

    // Lower band (toward elbow)
    const strapLower = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.22, 4.0), matVelcro
    );
    strapLower.position.set(0, -0.11, 3.3);
    group.add(strapLower);

    // Hook-side velcro strips (lighter grey)
    [[-3.9, 2.8], [3.3, 2.2]].forEach(([zCenter, len]) => {
        const strip = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.03, len), matVelcroHook
        );
        strip.position.set(0, 0.0, zCenter);
        group.add(strip);
    });

    // Carrier pad (the thick section the boards sit on)
    const carrier = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.2, 4.0), matVelcro
    );
    carrier.position.set(0, -0.10, 0);
    group.add(carrier);

    // Stitching lines along strap edges
    [-0.97, 0.97].forEach(xOff => {
        const st = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.03, 9.0),
            new THREE.MeshStandardMaterial({ color: 0x383838, roughness: 0.99 })
        );
        st.position.set(xOff, 0.01, -0.3);
        group.add(st);
    });

    // â”€â”€â”€ LAYER 0 â€” ESP32 / CONTROLLER BOARD (bottom, sits on carrier) â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const espBoard = new THREE.Group();

    // Main PCB
    const espPcb = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.1, 3.2), matPcbDark
    );
    espBoard.add(espPcb);

    // PCB dark edge rim
    const espEdge = new THREE.Mesh(
        new THREE.BoxGeometry(2.22, 0.02, 3.22),
        new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.6 })
    );
    espEdge.position.y = -0.06;
    espBoard.add(espEdge);

    // ESP8266 module (silver-shielded SoC)
    const wroom = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.14, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8, roughness: 0.25 })
    );
    wroom.position.set(0.25, 0.12, 0.2);
    espBoard.add(wroom);

    // Antenna trace cutout on ESP8266 module (thin lighter strip)
    const antenna = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.02, 0.5),
        new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.9 })
    );
    antenna.position.set(0.25, 0.19, -0.52);
    espBoard.add(antenna);

    // USB-C connector
    const usbBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.22, 0.32), matUsbC
    );
    usbBody.position.set(0, 0.11, 1.62);
    espBoard.add(usbBody);

    // USB-C void opening
    const usbOpen = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 })
    );
    usbOpen.position.set(0, 0.11, 1.74);
    espBoard.add(usbOpen);

    // USB-C top highlight ledge
    const usbLedge = new THREE.Mesh(
        new THREE.BoxGeometry(0.60, 0.03, 0.34), matUsbC
    );
    usbLedge.position.set(0, 0.22, 1.62);
    espBoard.add(usbLedge);

    // Tactile push button (black body + grey cap)
    const btnBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.18), matChip
    );
    btnBody.position.set(-0.55, 0.12, -1.1);
    espBoard.add(btnBody);
    const btnCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16),
        new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.6, roughness: 0.3 })
    );
    btnCap.position.set(-0.55, 0.22, -1.1);
    espBoard.add(btnCap);

    // Passives / capacitors
    [[0.75, 0.08, -0.55], [-0.70, 0.08, 0.75], [0.90, 0.08, 0.20]].forEach(pos => {
        const cap = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.06, 0.20),
            new THREE.MeshStandardMaterial({ color: 0xaa8833, metalness: 0.15 })
        );
        cap.position.set(...pos);
        espBoard.add(cap);
    });

    // Gold vias / test pads
    [[0.6, 0.08, -1.25], [-0.75, 0.08, -1.15], [0.0, 0.08, -1.35]].forEach(pos => {
        const via = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16),
            matGold
        );
        via.position.set(...pos);
        espBoard.add(via);
    });

    espBoard.position.set(0, 0.1, 0);
    group.add(espBoard);

    // â”€â”€â”€ LAYER 1 â€” MAX30102 PPG SENSOR BOARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const ppgBoard = new THREE.Group();

    const ppgPcb = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.08, 1.45), matPcbGreen
    );
    ppgBoard.add(ppgPcb);

    // MAX30102 chip
    const maxChip = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.08, 0.32), matChip
    );
    maxChip.position.set(0, 0.08, -0.12);
    ppgBoard.add(maxChip);

    // Red LED
    const redLed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16),
        new THREE.MeshStandardMaterial({
            color: 0xff2200, emissive: 0xff0000, emissiveIntensity: 0.5,
            metalness: 0.2, roughness: 0.25
        })
    );
    redLed.position.set(-0.12, 0.09, 0.18);
    ppgBoard.add(redLed);

    // IR LED
    const irLed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16),
        new THREE.MeshStandardMaterial({
            color: 0x660000, emissive: 0x440000, emissiveIntensity: 0.3,
            metalness: 0.2, roughness: 0.25
        })
    );
    irLed.position.set(0.12, 0.09, 0.18);
    ppgBoard.add(irLed);

    // Optical window (green-tinted dome over LEDs)
    const lens = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 24, 24), matSensor
    );
    lens.scale.set(1, 0.28, 1);
    lens.name = 'SensorLens';
    lens.position.set(0, 0.1, 0.12);
    ppgBoard.add(lens);

    // Decoupling caps
    [[0.32, 0.06, -0.48], [-0.32, 0.06, -0.48]].forEach(pos => {
        const c = new THREE.Mesh(
            new THREE.BoxGeometry(0.09, 0.05, 0.12),
            new THREE.MeshStandardMaterial({ color: 0x996633, metalness: 0.15 })
        );
        c.position.set(...pos);
        ppgBoard.add(c);
    });

    ppgBoard.position.set(0, 0.28, 0);
    group.add(ppgBoard);

    // â”€â”€â”€ LAYER 2 â€” MPU-6050 IMU BREAKOUT BOARD (top-most PCB) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const mpuBoard = new THREE.Group();

    // Blue PCB body
    const mpuPcb = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.08, 1.98), matPcbBlue
    );
    mpuBoard.add(mpuPcb);

    // MPU-6050 QFN chip (slightly raised, dark, centered)
    const mpuChip = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.08, 0.55), matChip
    );
    mpuChip.position.set(0.05, 0.08, 0);
    mpuBoard.add(mpuChip);

    // 8-pin header housing on LEFT side (VCC, GND, SCL, SDA, XDA, XCL, AD0, INT)
    const houseLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.10, 0.88), matPinBlack
    );
    houseLeft.position.set(-0.79, 0.08, 0.08);
    mpuBoard.add(houseLeft);
    for (let i = 0; i < 8; i++) {
        const pin = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.20, 0.04), matGold
        );
        pin.position.set(-0.79, 0.14, -0.315 + i * 0.09);
        mpuBoard.add(pin);
    }

    // 4-pin header on RIGHT side (INT, AD0, XCL, XDA)
    const houseRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.10, 0.42), matPinBlack
    );
    houseRight.position.set(0.79, 0.08, 0.22);
    mpuBoard.add(houseRight);
    for (let i = 0; i < 4; i++) {
        const pin2 = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.20, 0.04), matGold
        );
        pin2.position.set(0.79, 0.14, 0.04 + i * 0.09);
        mpuBoard.add(pin2);
    }

    // Small voltage regulator & passives
    const vreg = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.07, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.4 })
    );
    vreg.position.set(0.44, 0.08, -0.58);
    mpuBoard.add(vreg);

    [[-0.20, 0.06, -0.58], [0.10, 0.06, -0.58]].forEach(pos => {
        const sm = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.06, 0.12),
            new THREE.MeshStandardMaterial({ color: 0xaa8833, metalness: 0.1 })
        );
        sm.position.set(...pos);
        mpuBoard.add(sm);
    });

    mpuBoard.position.set(0, 0.45, 0);
    group.add(mpuBoard);

    // â”€â”€â”€ HOT GLUE BLOBS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const gluePositions = [
        { pos: [0.62,  0.58,  0.38], s: [0.52, 0.38, 0.44] },
        { pos: [-0.60, 0.56,  0.30], s: [0.46, 0.32, 0.54] },
        { pos: [0.48,  0.62, -0.52], s: [0.40, 0.30, 0.42] },
        { pos: [-0.42, 0.54, -0.46], s: [0.50, 0.28, 0.40] },
        { pos: [0.0,   0.52,  0.62], s: [0.58, 0.26, 0.38] },
        { pos: [0.58,  0.54, -0.10], s: [0.34, 0.34, 0.44] },
    ];
    gluePositions.forEach(({ pos, s }) => {
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), matHotGlue);
        blob.scale.set(...s);
        blob.position.set(...pos);
        group.add(blob);
    });

    // â”€â”€â”€ COLORED WIRES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    function createWire(points, color) {
        const curve = new THREE.CatmullRomCurve3(
            points.map(p => new THREE.Vector3(...p))
        );
        const geo = new THREE.TubeGeometry(curve, 28, 0.028, 8, false);
        const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.55 });
        return new THREE.Mesh(geo, mat);
    }

    // Red â€” VCC
    group.add(createWire([
        [-0.50, 0.15, 0.85], [-0.68, 0.35, 0.50],
        [-0.78, 0.50, 0.10], [-0.78, 0.60, -0.28],
        [-0.65, 0.65, -0.58]
    ], 0xdd1111));

    // 2nd red
    group.add(createWire([
        [0.38, 0.14, 0.90], [0.64, 0.38, 0.55],
        [0.68, 0.54, 0.18], [0.52, 0.62, -0.18]
    ], 0xee2222));

    // Black â€” GND
    group.add(createWire([
        [-0.48, 0.14, 1.0],  [-0.58, 0.30, 0.65],
        [-0.74, 0.42, 0.25], [-0.76, 0.52, -0.12],
        [-0.70, 0.60, -0.50]
    ], 0x111111));

    // Yellow â€” data / I2C
    group.add(createWire([
        [0.48, 0.16, 0.82], [0.70, 0.36, 0.46],
        [0.78, 0.54, 0.04], [0.68, 0.64, -0.32],
        [0.52, 0.67, -0.62]
    ], 0xddcc00));

    return group;
}
