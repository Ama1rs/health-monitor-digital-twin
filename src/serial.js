/**
 * Handles Web Serial connection with line buffering, error recovery, and data smoothing.
 * Also enables a "Mock Mode" for development without physical hardware.
 */
export class SerialHandler {
    constructor() {
        this.port = null;
        this.reader = null;
        this.decoder = new TextDecoder();
        this.buffer = '';
        this.isConnected = false;
        this.onData = () => { }; // Callback
        this.onError = () => { }; // Error callback
        this.isMocking = false;
        this.mockScenario = 'HEALTHY'; // Default scenario
        this.portName = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        
        // Data smoothing using moving average
        this.smoothingWindows = {
            o2: [],
            temp: []
        };
        this.windowSize = 3;
    }

    /**
     * Initiates the serial connection.
     */
    async connect() {
        if (!navigator.serial) {
            this.onError("Web Serial not supported by this browser.");
            return false;
        }

        try {
            this.port = await navigator.serial.requestPort();
            await this.port.open({ baudRate: 115200 }); // Standard ESP8266 baud
            
            // Extract port name from port info
            this.portName = this.port.getInfo().usbProductId ? 
                `USB (${this.port.getInfo().usbProductId})` : 'Serial Port';
            
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.readLoop();
            return true;
        } catch (err) {
            this.onError(`Connection failed: ${err.message}`);
            return false;
        }
    }

    /**
     * Disconnects from the serial port.
     */
    async disconnect() {
        try {
            if (this.reader) {
                this.reader.cancel();
                this.reader.releaseLock();
            }
            if (this.port) {
                await this.port.close();
            }
            this.isConnected = false;
            this.portName = null;
            return true;
        } catch (err) {
            this.onError(`Disconnect error: ${err.message}`);
            return false;
        }
    }

    /**
     * Reads from the serial stream, buffering chunks until a newline is found.
     */
    async readLoop() {
        // Prevent multiple loops
        if (this.port && this.port.readable) {
            this.reader = this.port.readable.getReader();
            try {
                while (true) {
                    const { value, done } = await this.reader.read();
                    if (done) {
                        this.reader.releaseLock();
                        this.handleDisconnect();
                        break;
                    }
                    if (value) {
                        this.handleChunk(value);
                    }
                }
            } catch (error) {
                this.onError(`Read error: ${error.message}`);
                this.handleDisconnect();
            }
        }
    }

    /**
     * Handles unexpected disconnections with auto-reconnect.
     */
    async handleDisconnect() {
        this.isConnected = false;
        
        if (this.reconnectAttempts < this.maxReconnectAttempts && !this.isMocking) {
            this.reconnectAttempts++;
            const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1);
            console.log(`Auto-reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`);
            
            setTimeout(() => {
                this.connect();
            }, delay);
        }
    }

    handleChunk(value) {
        // stream: true prevents corrupted multi-byte chars at chunk boundaries
        const text = this.decoder.decode(value, { stream: true });
        this.buffer += text;

        // Split by newline
        const lines = this.buffer.split('\n');

        // The last segment is incomplete, save it back to buffer
        this.buffer = lines.pop();

        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.length === 0) continue;

            // Must start with '{' to be valid JSON — discard boot garbage & fragments
            if (trimmed[0] !== '{') {
                console.log('[SerialHandler] Skipping non-JSON:', trimmed.substring(0, 80));
                continue;
            }

            try {
                const data = JSON.parse(trimmed);

                // Handle diagnostic messages from firmware (don't pass to UI)
                if (data.status) {
                    console.log('[SerialHandler] Board status:', data.status);
                    continue;
                }
                if (data.warn) {
                    console.warn('[SerialHandler] Board warning:', data.warn);
                    continue;
                }
                if (data.error) {
                    console.error('[SerialHandler] Board error:', data.error);
                    continue;
                }
                if (data.i2c_scan) {
                    console.log('[SerialHandler] I2C devices found:', data.i2c_scan.join(', ') || 'NONE');
                    continue;
                }

                // Normal sensor data — smooth and dispatch
                const smoothedData = this.smoothData(data);
                this.onData(smoothedData);
            } catch (e) {
                console.warn('[SerialHandler] JSON parse error:', e.message, '| Raw:', trimmed.substring(0, 80));
            }
        }
    }

    /**
     * Apply moving average smoothing to reduce sensor noise.
     */
    smoothData(data) {
        const smoothed = { ...data };

        if (data.o2) {
            this.addToWindow('o2', parseFloat(data.o2));
            smoothed.o2 = this.getMovingAverage('o2').toFixed(1);
        }

        if (data.temp) {
            this.addToWindow('temp', parseFloat(data.temp));
            smoothed.temp = this.getMovingAverage('temp').toFixed(1);
        }

        return smoothed;
    }

    addToWindow(key, value) {
        this.smoothingWindows[key].push(value);
        if (this.smoothingWindows[key].length > this.windowSize) {
            this.smoothingWindows[key].shift();
        }
    }

    getMovingAverage(key) {
        const window = this.smoothingWindows[key];
        if (window.length === 0) return 0;
        return window.reduce((a, b) => a + b, 0) / window.length;
    }

    /**
     * Simulation of hardware for visual testing.
     * Emits O2 and BP data consistent with a healthy (or stressed) human.
     */
    setMockScenario(scenario = 'HEALTHY') {
        this.mockScenario = scenario;
    }

    startMockMode() {
        this.isMocking = true;
        this.mockInterval = setInterval(() => {
            const time = Date.now() / 1000;
            
            // Define scenario ranges
            let o2Value, tempValue;
            
            switch(this.mockScenario) {
                case 'LOW_O2':  // Critical O2 level
                    o2Value = 88 + (Math.sin(time) * 1);
                    tempValue = 37.0 + (Math.sin(time * 0.5) * 0.3);
                    break;
                case 'HIGH_TEMP':  // Fever condition
                    o2Value = 96 + (Math.sin(time) * 0.5);
                    tempValue = 39.8 + (Math.sin(time * 0.3) * 0.8);
                    break;
                case 'ABNORMAL':  // All critical
                    o2Value = 87 + (Math.sin(time) * 1.5);
                    tempValue = 40.2 + (Math.sin(time * 0.2) * 1);
                    break;
                default:  // HEALTHY
                    o2Value = 98 + (Math.sin(time) * 0.5);
                    tempValue = 36.8 + (Math.sin(time * 0.5) * 0.2);
            }
            
            const pulse = (Math.sin(time * 5) > 0.8);

            // Simulated MPU-6050 data (degrees)
            const roll = Math.sin(time * 0.5) * 20;
            const pitch = Math.cos(time * 0.3) * 15;

            // Hardware Telemetry (ESP8266-realistic)
            const heap = 35 + Math.floor(Math.random() * 10);  // ESP8266: ~40-50 KB free
            const freq = 100 + Math.floor(Math.random() * 5);
            const red = 12000 + Math.floor(Math.sin(time * 5) * 500);
            const ir = 11500 + Math.floor(Math.sin(time * 5) * 450);

            this.onData({
                o2: o2Value.toFixed(1),
                pulse: pulse,
                roll: roll,
                pitch: pitch,
                heap: heap,
                cpu: 80,    // ESP8266 runs at 80 or 160 MHz
                temp: 0,    // ESP8266 has no internal temp sensor
                volt: (3.7 + Math.random() * 0.2).toFixed(2),
                freq: freq,
                red: red,
                ir: ir,
                count: Math.floor(time * 10)
            });
        }, 100);
    }

    toggleMock() {
        if (!this.isMocking) this.startMockMode();
        else {
            clearInterval(this.mockInterval);
            this.isMocking = false;
        }
    }
}
