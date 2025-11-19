
// @ts-nocheck
import { GoogleGenAI, Type } from "@google/genai";

/**
 * VisionAura Pro - Logic
 * Stack: p5.js (Instance Mode) + Gemini API
 */

// --- AI Configuration ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Lista de Prompts Creativos (Estilos VJ)
const creativePrompts = [
    "Cyberpunk neon grid with glitches and bright magenta lights",
    "Sacred geometry mandala rotating with golden fire colors",
    "Liquid chrome metal flowing in slow motion with blue tint",
    "Retro synthwave sunset 80s style with purple grid",
    "Minimalist Bauhaus geometric shapes in red, yellow, blue",
    "Bioluminescent deep sea creatures floating in darkness",
    "Matrix digital rain with green code falling",
    "Fractal crystals shattering in infinite space",
    "Vaporwave aesthetic with pink statues and palm trees",
    "High contrast black and white optical illusion tunnel",
    "Smooth blue ocean waves liquid style",
    "Digital red audio bars reactive mesh",
    "Green holographic terrain wireframe"
];

// Configuración Visual Global (Estado)
const visualState = {
  mode: 'circular', // 'circular', 'polygons', 'psychedelic', 'wave_ai'
  colors: ['#ff0000', '#00ff00', '#0000ff'], // Colores actuales (Managed by Pickers now)
  shapeSides: 3,
  complexity: 0.5,
  speed: 1.0,
  effects: {
    feedback: 20, // Alpha trail (0-255, lower is longer trail)
    mirror: false,
    glitch: false
  },
  // New Style Properties
  style: {
      hueSpeed: 0,
      strokeWidth: 2,
      fill: false,
      blendMode: 'BLEND'
  },
  // Specific parameters for AI Wave mode
  waveParams: {
      style: 'ribbon', // ribbon, bars, mesh
      amplitude: 1.0,
      density: 50
  },
  // Particle Settings
  particles: {
      shape: 'circle', // circle, square, cross, line
      motion: 'float', // float, rain, snow, noise, zoom, bounce
      colorMode: 'palette', // palette, white, random
      count: 80,
      sizeScalar: 4,
      lifetime: 255
  }
};

// Node Gain/Slider State (Interactive Nodes)
const nodeGains = {
    bass: 1.0,
    mid: 1.0,
    treble: 1.0,
    master: 1.0
};

// Connection State (Cabling)
// Keys format: 'sourceID_destID'
const connectionState = {
    audio_fft: true,
    fft_bass: true,
    fft_mid: true,
    fft_treble: true,
    bass_comp: true,
    mid_comp: true,
    treble_comp: true,
    ai_comp: true
};

// Function exposed to global scope to handle SVG clicks
window.toggleNodeConnection = (id) => {
    if (connectionState.hasOwnProperty(id)) {
        connectionState[id] = !connectionState[id];
    }
};

// Layer Configuration (New Feature)
const layerConfig = {
    visual: { active: true, x: 0, y: 0, scale: 1.0 },
    image: { active: true, x: 0, y: 0, scale: 1.0 },
    particles: { active: true, x: 0, y: 0, scale: 1.0 },
    wave: { active: true, x: 0, y: 0, scale: 1.0 } 
};

// Función para llamar a Gemini
async function generateVisualConfig(prompt) {
  const statusEl = document.getElementById('ai-status');
  const btnGen = document.getElementById('btn-generate');
  
  if(!prompt || prompt.trim() === "") return;

  try {
    if(statusEl) statusEl.style.background = '#00ffcc'; // Active LED
    btnGen.disabled = true;
    btnGen.innerText = "...";

    const model = "gemini-2.5-flash";
    
    const schema = {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          enum: ["circular", "polygons", "psychedelic", "wave_ai"],
          description: "Algorithm style. Use 'wave_ai' if prompt describes waves, terrain, or linear audio visualizers."
        },
        colors: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Palette HEX codes. Must provide exactly 3 colors."
        },
        shapeSides: { type: Type.INTEGER },
        complexity: { type: Type.NUMBER },
        speed: { type: Type.NUMBER },
        mirror: { type: Type.BOOLEAN, description: "Active kaleidoscope?" },
        glitch: { type: Type.BOOLEAN, description: "Active glitch effect?" },
        waveStyle: {
            type: Type.STRING,
            enum: ["ribbon", "bars", "mesh"],
            description: "Only if mode is wave_ai. Style of the wave."
        }
      },
      required: ["mode", "colors"]
    };

    const response = await ai.models.generateContent({
      model: model,
      contents: `Translate this visual prompt into creative coding parameters: "${prompt}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: schema
      }
    });

    const config = JSON.parse(response.text);
    console.log("AI Config:", config);

    visualState.mode = config.mode;
    // Update Pickers based on AI response
    if(config.colors && config.colors.length >= 3) {
        document.getElementById('col-primary').value = config.colors[0];
        document.getElementById('col-secondary').value = config.colors[1];
        document.getElementById('col-accent').value = config.colors[2];
        visualState.colors = config.colors;
    }

    visualState.shapeSides = config.shapeSides || 3;
    visualState.complexity = config.complexity || 0.5;
    visualState.speed = config.speed || 1.0;
    
    if(config.mode === 'wave_ai') {
        visualState.waveParams.style = config.waveStyle || 'ribbon';
        document.getElementById('color-theme').value = 'wave_ai';
    } else {
        document.getElementById('color-theme').value = 'custom';
    }
    
    // Set FX from AI
    document.getElementById('chk-mirror').checked = config.mirror || false;
    document.getElementById('chk-glitch').checked = config.glitch || false;
    visualState.effects.mirror = config.mirror;
    visualState.effects.glitch = config.glitch;

  } catch (error) {
    console.error(error);
    alert("Error al generar visual. Intenta de nuevo.");
  } finally {
    if(statusEl) statusEl.style.background = 'transparent';
    btnGen.disabled = false;
    btnGen.innerText = "Generate";
  }
}

// --- Node Editor Visualization Logic ---
const updateNodeGraph = (bass, mid, treble, waveform, spectrum) => {
    const container = document.getElementById('node-editor');
    if(container.style.display === 'none' || !container.style.display) return;

    const cables = document.getElementById('node-cables');
    
    // Update Value Displays (Raw Value * Gain)
    document.getElementById('val-low').innerText = Math.floor(bass);
    document.getElementById('val-mid').innerText = Math.floor(mid);
    document.getElementById('val-hi').innerText = Math.floor(treble);

    // Update Gain Displays
    document.getElementById('gain-low').innerText = `x${nodeGains.bass.toFixed(1)}`;
    document.getElementById('gain-mid').innerText = `x${nodeGains.mid.toFixed(1)}`;
    document.getElementById('gain-hi').innerText = `x${nodeGains.treble.toFixed(1)}`;
    document.getElementById('gain-comp').innerText = `x${nodeGains.master.toFixed(1)}`;

    // --- DRAW MINI VISUALS INSIDE NODES ---
    const cvsWave = document.getElementById('node-canvas-wave');
    if(cvsWave) {
        const ctx = cvsWave.getContext('2d');
        ctx.clearRect(0, 0, cvsWave.width, cvsWave.height);
        ctx.strokeStyle = '#00ffcc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const step = Math.ceil(waveform.length / cvsWave.width);
        for(let i=0; i<cvsWave.width; i++) { 
             const waveIndex = Math.floor(i * step) % waveform.length;
             const val = waveform[waveIndex]; // -1 to 1
             const x = i;
             const y = (1 + val) * (cvsWave.height/2); 
             if(i===0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    const cvsFft = document.getElementById('node-canvas-fft');
    if(cvsFft) {
        const ctx = cvsFft.getContext('2d');
        ctx.clearRect(0, 0, cvsFft.width, cvsFft.height);
        ctx.fillStyle = '#0099ff';
        const bandWidth = cvsFft.width / 30; 
        for(let i=0; i<30; i++) {
            const amp = spectrum[i * 2] || 0;
            const h = (amp/255) * cvsFft.height;
            ctx.fillRect(i * bandWidth, cvsFft.height - h, bandWidth - 1, h);
        }
    }

    // Highlight Logic
    const highlight = (id, energy) => {
        const el = document.getElementById(id);
        if(energy > 100) el.classList.add('active');
        else el.classList.remove('active');
    };
    highlight('node-low', bass);
    highlight('node-mid', mid);
    highlight('node-hi', treble);
    highlight('node-comp', (bass+mid+treble)/3);

    // Connection Coordinates & Logic
    // Updated coordinates for new node layout size 500x300
    const definitions = [
        { id: 'audio_fft', from: [110, 60], to: [140, 60], energy: 255 },       
        { id: 'fft_bass', from: [220, 60], to: [260, 40], energy: bass },      
        { id: 'fft_mid', from: [220, 60], to: [260, 100], energy: mid },      
        { id: 'fft_treble', from: [220, 60], to: [260, 160], energy: treble },   
        { id: 'bass_comp', from: [350, 40], to: [380, 120], energy: bass },     
        { id: 'mid_comp', from: [350, 100], to: [380, 120], energy: mid },     
        { id: 'treble_comp', from: [350, 160], to: [380, 120], energy: treble },  
        { id: 'ai_comp', from: [350, 240], to: [380, 120], energy: 100 }      
    ];

    let svgHTML = '';
    definitions.forEach(def => {
        // Check if enabled in state
        const isEnabled = connectionState[def.id];
        const active = isEnabled && def.energy > 100;
        
        // Visual styling
        let classes = 'cable';
        if (active) classes += ' active';
        if (!isEnabled) classes += ' disabled';

        const dx = (def.to[0] - def.from[0]) * 0.5;
        const pathD = `M${def.from[0]} ${def.from[1]} C ${def.from[0]+dx} ${def.from[1]}, ${def.to[0]-dx} ${def.to[1]}, ${def.to[0]} ${def.to[1]}`;
        
        // We add onclick to the path using the global function
        svgHTML += `<path d="${pathD}" class="${classes}" data-id="${def.id}" onclick="window.toggleNodeConnection('${def.id}')" />`;
    });
    cables.innerHTML = svgHTML;
    document.getElementById('fps-counter').innerText = Math.floor(frameRateVal);
};
let frameRateVal = 60;


// --- P5.js Sketch ---
const initSketch = () => {
  if (!window.p5) {
    setTimeout(initSketch, 100);
    return;
  }

  const sketch = (p) => {
    let mic, soundFile, videoFile, fft, userImg, originalUserImg;
    let particles = [];
    let rotationAngle = 0;
    let isMicActive = false;
    let isFilePlaying = false;
    let isVideoPlaying = false;
    let isBPMActive = false;
    let bpmValue = 128;

    // Recording variables
    let mediaRecorder;
    let recordedChunks = [];
    let isRecording = false;
    let recordingStartTime = 0;
    
    // Palette references
    const picker1 = document.getElementById('col-primary');
    const picker2 = document.getElementById('col-secondary');
    const picker3 = document.getElementById('col-accent');
    const sliderHue = document.getElementById('slider-hue-speed');
    const sliderStroke = document.getElementById('slider-stroke');
    const chkFill = document.getElementById('chk-fill');
    const selectBlend = document.getElementById('select-blend');

    class Particle {
      constructor() {
        this.reset(visualState.particles.motion);
      }

      reset(motion) {
          // Initialize position based on motion type
          if(motion === 'rain' || motion === 'snow') {
              this.pos = p.createVector(p.random(p.width), p.random(-100, 0));
              this.vel = p.createVector(0, p.random(2, 5));
          } else if (motion === 'zoom') {
              this.pos = p.createVector(p.random(-p.width/4, p.width/4), p.random(-p.height/4, p.height/4));
              this.vel = this.pos.copy().normalize().mult(p.random(1, 3));
          } else if (motion === 'bounce') {
              this.pos = p.createVector(p.random(p.width), p.random(p.height));
              this.vel = p.createVector(p.random(-3, 3), p.random(-3, 3));
          } else {
              // Float & Noise
              this.pos = p.createVector(p.random(-p.width/2, p.width/2), p.random(-p.height/2, p.height/2));
              this.vel = p.createVector(p.random(-1, 1), p.random(-1, 1));
          }
          
          this.lifespan = visualState.particles.lifetime;
          this.baseSize = p.random(2, 6);
          this.noiseOffset = p.createVector(p.random(1000), p.random(1000));
          this.colorOffset = p.random(360); // For rainbow mode
          this.collisionFlash = 0; // Counter for flash effect
      }

      update(energySpeed) {
        const motion = visualState.particles.motion;
        let speedMult = p.map(energySpeed, 0, 255, 1, 5 * (visualState.speed * 0.2));
        this.lifespan -= 2; // Decay

        if(this.collisionFlash > 0) this.collisionFlash -= 20;

        if(motion === 'noise') {
            this.noiseOffset.add(0.01 * speedMult, 0.01 * speedMult);
            let angle = p.noise(this.noiseOffset.x, this.noiseOffset.y) * p.TWO_PI * 2;
            this.vel = p5.Vector.fromAngle(angle).mult(1.5);
            this.pos.add(this.vel.copy().mult(speedMult));
        } 
        else if (motion === 'zoom') {
            // Accelerate outwards
            let dist = this.pos.mag();
            speedMult = p.map(dist, 0, p.width, 1, 5);
            this.pos.add(this.vel.copy().mult(speedMult));
        } 
        else if (motion === 'bounce') {
             this.pos.add(this.vel.copy().mult(speedMult * 0.5));
             // Collision Logic with Canvas Edges (relative to center translated 0,0 or Top-Left depending on draw context)
             // NOTE: Particles are drawn in Layer Config translation. We assume layer is centered for simplicity in bounce,
             // but since 'bounce' sets random(width), let's assume World Space 0 to width/height.
             
             if(this.pos.x < -p.width/2 || this.pos.x > p.width/2) {
                 this.vel.x *= -1;
                 this.collisionFlash = 255;
             }
             if(this.pos.y < -p.height/2 || this.pos.y > p.height/2) {
                 this.vel.y *= -1;
                 this.collisionFlash = 255;
             }
        }
        else {
            // Standard movement (Float, Rain)
            this.pos.add(this.vel.copy().mult(speedMult));
        }

        // Boundary checks & Reset / Death
        if (this.lifespan <= 0) {
            this.reset(motion);
            return;
        }

        if(motion === 'rain' || motion === 'snow') {
             if(this.pos.y > p.height/2) {
                 this.reset(motion);
             }
        } else if (motion === 'zoom') {
            if(this.pos.x < -p.width/2 || this.pos.x > p.width/2 || this.pos.y < -p.height/2 || this.pos.y > p.height/2) {
                 this.reset(motion);
            }
        } else if (motion !== 'bounce') {
            // Wrap around for Float/Noise
            if (this.pos.x < -p.width/2) this.pos.x = p.width/2;
            if (this.pos.x > p.width/2) this.pos.x = -p.width/2;
            if (this.pos.y < -p.height/2) this.pos.y = p.height/2;
            if (this.pos.y > p.height/2) this.pos.y = -p.height/2;
        }
      }

      show(energySize, currentPalette) {
        p.noStroke();
        let col;
        const cm = visualState.particles.colorMode;

        if(cm === 'white') {
            col = p.color(255, 200);
        } else if (cm === 'random') {
            p.colorMode(p.HSB);
            col = p.color((this.colorOffset + p.frameCount) % 360, 80, 100, 0.8);
            p.colorMode(p.RGB);
        } else {
            // Palette
            let hex = currentPalette[Math.floor(this.noiseOffset.x * 10) % currentPalette.length];
            col = p.color(hex);
            col.setAlpha(200);
        }

        // Collision Feedback override
        if(this.collisionFlash > 0) {
            col = p.color(255, 255, 255, this.collisionFlash);
        } else {
            // Fade out based on life
            let alpha = p.map(this.lifespan, 0, visualState.particles.lifetime, 0, 255);
            col.setAlpha(alpha);
        }

        p.fill(col);
        
        // Shape Logic
        let pulse = p.map(energySize, 0, 255, 1, 2);
        // Apply User Size Scalar
        let size = this.baseSize * pulse * (visualState.particles.sizeScalar / 4);
        
        const shape = visualState.particles.shape;

        if(shape === 'square') {
            p.rectMode(p.CENTER);
            p.rect(this.pos.x, this.pos.y, size, size);
        } else if (shape === 'cross') {
             p.stroke(col);
             p.strokeWeight(size/3);
             p.line(this.pos.x - size, this.pos.y, this.pos.x + size, this.pos.y);
             p.line(this.pos.x, this.pos.y - size, this.pos.x, this.pos.y + size);
        } else if (shape === 'line') {
             p.stroke(col);
             p.strokeWeight(Math.max(1, size/3));
             let len = size * 3;
             let angle = this.vel.heading();
             p.push();
             p.translate(this.pos.x, this.pos.y);
             p.rotate(angle);
             p.line(0, 0, len, 0);
             p.pop();
        } else {
            p.circle(this.pos.x, this.pos.y, size);
        }
      }
    }

    // Helper to re-init particle array when density changes
    const updateParticleCount = () => {
        particles = [];
        for(let i=0; i<visualState.particles.count; i++) {
            particles.push(new Particle());
        }
    };

    // UI Refs
    const btnMic = document.getElementById('btn-mic');
    const btnPlay = document.getElementById('btn-play');
    const btnVideo = document.getElementById('btn-video');
    const btnBPM = document.getElementById('btn-bpm');
    const bpmControls = document.getElementById('bpm-controls');
    const inputBPM = document.getElementById('input-bpm');

    const sliderFeedback = document.getElementById('slider-feedback');
    const sliderSpeed = document.getElementById('slider-speed');
    const chkMirror = document.getElementById('chk-mirror');
    const chkGlitch = document.getElementById('chk-glitch');
    const sliderCircle = document.getElementById('slider-circle');
    const selectFilter = document.getElementById('image-filter');
    
    // Recording UI Refs
    const btnRecord = document.getElementById('btn-record');
    const chkTransparent = document.getElementById('chk-transparent');
    const recordTime = document.getElementById('record-time');

    // Particle UI Refs
    const selPartShape = document.getElementById('part-shape');
    const selPartMotion = document.getElementById('part-motion');
    const selPartColor = document.getElementById('part-color');
    const rngPartCount = document.getElementById('part-count');
    const rngPartSize = document.getElementById('part-size');
    const rngPartLife = document.getElementById('part-life');

    // Setup Layers
    const setupLayerControl = (key) => {
        const chkActive = document.getElementById(`layer-${key}-active`);
        const rangeX = document.getElementById(`layer-${key}-x`);
        const rangeY = document.getElementById(`layer-${key}-y`);
        const rangeScale = document.getElementById(`layer-${key}-scale`);

        if(chkActive) chkActive.onchange = (e) => layerConfig[key].active = e.target.checked;
        if(rangeX) rangeX.oninput = (e) => layerConfig[key].x = parseInt(e.target.value);
        if(rangeY) rangeY.oninput = (e) => layerConfig[key].y = parseInt(e.target.value);
        if(rangeScale) rangeScale.oninput = (e) => layerConfig[key].scale = parseFloat(e.target.value);
    };
    
    const setupNodeInteractions = () => {
        const setupDrag = (id, gainKey) => {
            const el = document.getElementById(id);
            let startX, startGain;

            const onMouseMove = (e) => {
                const dx = e.clientX - startX;
                const deltaGain = dx / 100;
                let newGain = startGain + deltaGain;
                newGain = Math.max(0, Math.min(4.0, newGain));
                nodeGains[gainKey] = newGain;
            };

            const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                el.style.background = ''; 
            };

            el.addEventListener('mousedown', (e) => {
                e.preventDefault(); 
                startX = e.clientX;
                startGain = nodeGains[gainKey];
                
                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
            });
            
            el.addEventListener('dblclick', () => {
                nodeGains[gainKey] = 1.0;
            });
        };

        setupDrag('node-low', 'bass');
        setupDrag('node-mid', 'mid');
        setupDrag('node-hi', 'treble');
        setupDrag('node-comp', 'master');
    };


    const applyImageFilter = () => {
        if (!originalUserImg) return;
        userImg = originalUserImg.get();
        const filterType = selectFilter.value;
        if (filterType === 'none') return;

        if (filterType === 'GRAY') userImg.filter(p.GRAY);
        else if (filterType === 'INVERT') userImg.filter(p.INVERT);
        else if (filterType === 'THRESHOLD') userImg.filter(p.THRESHOLD);
        else if (filterType === 'POSTERIZE') userImg.filter(p.POSTERIZE, 4);
        else if (filterType === 'BLUR') userImg.filter(p.BLUR, 3);
    };
    
    // Helper: Get Shifted Colors
    const getCurrentPalette = () => {
        const cols = [picker1.value, picker2.value, picker3.value];
        const speed = parseInt(sliderHue.value);
        
        if(speed === 0) return cols.map(c => p.color(c));
        
        // Hue Shift logic
        p.colorMode(p.HSB);
        const offset = p.frameCount * speed;
        const shifted = cols.map(c => {
            let original = p.color(c);
            let h = (p.hue(original) + offset) % 360;
            return p.color(h, p.saturation(original), p.brightness(original));
        });
        p.colorMode(p.RGB); // Reset
        return shifted;
    };

    // --- Draw Functions ---

    const drawAIWave = (waveform, spectrum, bass, currentPalette) => {
        const style = visualState.waveParams.style;
        
        p.push();
        // Center it or place slightly lower
        if(style !== 'mesh') p.translate(-p.width/2, 0); 
        
        if(style === 'ribbon') {
             if(!visualState.style.fill) p.noFill();
             
             // Draw multiple overlapping sine waves
             for(let j=0; j<3; j++) {
                 let c = currentPalette[j % currentPalette.length];
                 c.setAlpha(200);
                 p.stroke(c);
                 if(visualState.style.fill) { c.setAlpha(50); p.fill(c); }

                 p.beginShape();
                 for(let i=0; i<p.width; i+=10) {
                     let waveIdx = Math.floor(p.map(i, 0, p.width, 0, waveform.length));
                     let waveVal = waveform[waveIdx];
                     
                     let y = waveVal * 200 * sliderCircle.value/100;
                     y += Math.sin(i*0.02 + p.frameCount*0.05) * 50;
                     
                     p.vertex(i, y);
                 }
                 p.endShape();
             }
        } else if (style === 'bars') {
            // 3D-ish bars
            p.rectMode(p.CENTER);
            p.noStroke();
            const barCount = 64;
            const w = p.width / barCount;
            
            for(let i=0; i<barCount; i++) {
                let specIdx = Math.floor(p.map(i, 0, barCount, 0, spectrum.length/2));
                let val = spectrum[specIdx];
                
                let h = p.map(val, 0, 255, 10, p.height * 0.6) * (sliderCircle.value/150);
                
                let c = currentPalette[i % currentPalette.length];
                p.fill(c);
                p.rect(i * w, 0, w - 2, h);
                
                // Reflection
                c.setAlpha(50);
                p.fill(c);
                p.rect(i * w, h/2 + h/2 + 5, w-2, h/2);
            }
        } else if (style === 'mesh') {
            // Wireframe Terrain
            let c = currentPalette[0];
            p.stroke(c);
            if(visualState.style.fill) { 
                let fillC = currentPalette[1];
                fillC.setAlpha(50);
                p.fill(fillC);
            } else {
                p.noFill();
            }

            p.rotateX(60);
            
            let w = 40; // grid size
            let colsCount = p.width/w;
            let rowsCount = 20;
            
            p.translate(-p.width/2, -p.height/2);
            
            for(let y=0; y<rowsCount; y++) {
                p.beginShape(p.TRIANGLE_STRIP);
                for(let x=0; x<colsCount; x++) {
                    let waveIdx = Math.floor(p.map(x, 0, colsCount, 0, waveform.length));
                    let z = waveform[waveIdx] * 150;
                    z += p.map(spectrum[x%30], 0, 255, 0, 100);
                    
                    p.vertex(x*w, y*w, z);
                    p.vertex(x*w, (y+1)*w, z);
                }
                p.endShape();
            }
        }
        p.pop();
    };

    const drawPolygons = (spectrum, bass, mid, currentPalette) => {
        if(!visualState.style.fill) p.noFill();
        
        let sides = visualState.shapeSides || 3;
        let count = 8 + (visualState.complexity * 15);
        
        for (let i = 0; i < count; i++) {
            let ind = Math.floor(p.map(i, 0, count, 0, spectrum.length/2)); 
            let amp = spectrum[ind];
            
            let r = p.map(i, 0, count, 20, p.width/2.5);
            let audioAdd = p.map(amp, 0, 255, 0, sliderCircle.value * 0.8);
            
            let c = currentPalette[i % currentPalette.length];
            
            p.stroke(c);
            if(visualState.style.fill) { c.setAlpha(50); p.fill(c); }
            
            p.push();
            let dir = i % 2 === 0 ? 1 : -1;
            p.rotate(rotationAngle * dir * (i*0.1 + 1));
            p.rotate(p.map(bass, 0, 255, 0, 10) * dir);
            
            polygon(0, 0, r + audioAdd, sides);
            p.pop();
        }
    };

    function polygon(x, y, radius, npoints) {
        let angle = 360 / npoints;
        p.beginShape();
        for (let a = 0; a < 360; a += angle) {
            let sx = x + p.cos(a) * radius;
            let sy = y + p.sin(a) * radius;
            p.vertex(sx, sy);
        }
        p.endShape(p.CLOSE);
    }

    const drawPsychedelic = (spectrum, bass, currentPalette) => {
        if(!visualState.style.fill) p.noFill();
        
        let t = p.frameCount * 0.01 * (visualState.speed * 0.5);
        p.beginShape();
        for (let i = 0; i < 360; i += 4) {
            let xoff = p.map(p.cos(i), -1, 1, 0, visualState.complexity * 3);
            let yoff = p.map(p.sin(i), -1, 1, 0, visualState.complexity * 3);
            let n = p.noise(xoff + t, yoff + t);
            
            let r = p.map(n, 0, 1, 50, sliderCircle.value * 2.5);
            r += p.map(bass, 0, 255, 0, 50);
            
            let x = r * p.cos(i);
            let y = r * p.sin(i);
            
            let c = currentPalette[Math.floor(p.map(i, 0, 360, 0, currentPalette.length)) % currentPalette.length];
            
            p.stroke(c);
             // Dynamic stroke for psychedelic
            p.strokeWeight((2 + (bass/80)) * (sliderStroke.value/2));
            p.vertex(x, y);
        }
        p.endShape(p.CLOSE);
    };

    const drawCircular = (spectrum, bass, sensitivity, currentPalette) => {
        if(!visualState.style.fill) p.noFill();

        p.beginShape();
        let len = spectrum.length;
        for (let i = 0; i < len; i++) {
            let angle = p.map(i, 0, len, 0, 360);
            let amp = spectrum[i];
            // Base size logic adjusted for layout
            let rBase = (userImg || videoFile) ? (p.min(p.width, p.height) * 0.35) : 100;
            let r = rBase + p.map(amp, 0, 255, 10, sensitivity);
            let x = r * p.cos(angle);
            let y = r * p.sin(angle);
            
            let c = currentPalette[Math.floor(p.map(i, 0, len, 0, currentPalette.length))];
            
            p.stroke(c);
            if(visualState.style.fill) { c.setAlpha(100); p.fill(c); }
            p.vertex(x, y);
        }
        p.endShape(p.CLOSE);
    };

    // --- State Reset Helper ---
    const resetInputs = (mode) => {
        btnMic.classList.remove('active');
        btnPlay.classList.remove('active');
        btnVideo.classList.remove('active');
        btnBPM.classList.remove('active');
        
        if(mode !== 'mic') { if(isMicActive) { mic.stop(); isMicActive = false; btnMic.classList.remove('active'); } }
        if(mode !== 'file') { if(soundFile && soundFile.isPlaying()) { soundFile.pause(); isFilePlaying = false; } }
        if(mode !== 'video') { 
            if(videoFile) { 
                videoFile.stop(); 
                videoFile.hide(); 
                isVideoPlaying = false; 
            } 
        }
        if(mode !== 'bpm') { isBPMActive = false; bpmControls.style.display = 'none'; }
    };

    // --- Recording Functions ---
    const startRecording = () => {
        recordedChunks = [];
        const canvas = document.querySelector('canvas');
        const stream = canvas.captureStream(30); 
        const options = { mimeType: 'video/webm; codecs=vp9' };
        try {
            mediaRecorder = new MediaRecorder(stream, options);
        } catch (e) {
            mediaRecorder = new MediaRecorder(stream);
        }
        mediaRecorder.ondataavailable = (event) => { if (event.data.size > 0) recordedChunks.push(event.data); };
        mediaRecorder.onstop = exportVideo;
        mediaRecorder.start();
        isRecording = true;
        recordingStartTime = Date.now();
        btnRecord.classList.add('recording');
        requestAnimationFrame(updateRecordTimer);
    };

    const stopRecording = () => {
        mediaRecorder.stop();
        isRecording = false;
        btnRecord.classList.remove('recording');
        recordTime.innerText = "00:00";
    };

    const updateRecordTimer = () => {
        if(isRecording) {
            const diff = Date.now() - recordingStartTime;
            const secs = Math.floor(diff / 1000);
            const mins = Math.floor(secs / 60);
            recordTime.innerText = `${mins.toString().padStart(2, '0')}:${(secs%60).toString().padStart(2, '0')}`;
            requestAnimationFrame(updateRecordTimer);
        }
    };

    const exportVideo = () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `VisionAura_Export_${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
    };

    p.setup = () => {
      // IMPORTANT CHANGE: Attach to viewport container, NOT full window
      const container = document.getElementById('canvas-container');
      const cnv = p.createCanvas(container.offsetWidth, container.offsetHeight);
      cnv.parent('canvas-container');
      
      p.angleMode(p.DEGREES);
      p.imageMode(p.CENTER);
      mic = new p5.AudioIn();
      fft = new p5.FFT(0.7, 128);
      updateParticleCount();

      // Listeners
      document.getElementById('btn-toggle-nodes').onclick = () => {
          const el = document.getElementById('node-editor');
          if(el.style.display === 'block') {
              el.style.display = 'none';
              el.classList.remove('visible');
          } else {
              el.style.display = 'block';
              el.classList.add('visible');
          }
      };
      
      document.getElementById('btn-reset-params').onclick = () => {
          sliderCircle.value = 150;
          sliderSpeed.value = 10;
      };

      document.getElementById('btn-reset-fx').onclick = () => {
          sliderFeedback.value = 50;
          chkMirror.checked = false;
          chkGlitch.checked = false;
          visualState.effects.mirror = false;
          visualState.effects.glitch = false;
      };

      const layerResetBtns = document.getElementsByClassName('btn-reset-layer');
      for(let btn of layerResetBtns) {
          btn.onclick = (e) => {
              const key = e.target.getAttribute('data-target');
              if(key && layerConfig[key]) {
                  layerConfig[key].x = 0;
                  layerConfig[key].y = 0;
                  layerConfig[key].scale = 1.0;
                  layerConfig[key].active = true;
                  
                  // Safety check for HTML elements
                  const elX = document.getElementById(`layer-${key}-x`);
                  const elY = document.getElementById(`layer-${key}-y`);
                  const elScale = document.getElementById(`layer-${key}-scale`);
                  const elActive = document.getElementById(`layer-${key}-active`);

                  if(elX) elX.value = 0;
                  if(elY) elY.value = 0;
                  if(elScale) elScale.value = 1.0;
                  if(elActive) elActive.checked = true;
              }
          };
      }

      // Particle Listeners
      selPartShape.onchange = (e) => visualState.particles.shape = e.target.value;
      selPartMotion.onchange = (e) => {
          visualState.particles.motion = e.target.value;
          // Reset particles so they adapt to new motion logic
          particles.forEach(pt => pt.reset(e.target.value));
      };
      selPartColor.onchange = (e) => visualState.particles.colorMode = e.target.value;
      rngPartCount.oninput = (e) => {
          visualState.particles.count = parseInt(e.target.value);
          updateParticleCount();
      };
      if(rngPartSize) rngPartSize.oninput = (e) => visualState.particles.sizeScalar = parseInt(e.target.value);
      if(rngPartLife) rngPartLife.oninput = (e) => visualState.particles.lifetime = parseInt(e.target.value);


      btnMic.onclick = () => {
        p.userStartAudio();
        resetInputs('mic');

        if (!isMicActive) {
            mic.start();
            fft.setInput(mic);
            isMicActive = true;
            btnMic.classList.add('active');
        } else {
            mic.stop();
            isMicActive = false;
            btnMic.classList.remove('active');
        }
      };

      document.getElementById('audio-input').onchange = (e) => {
        const file = e.target.files[0];
        if(file) {
            const url = URL.createObjectURL(file);
            const type = file.type;
            
            if(type.includes('video')) {
                // Load Video
                if(videoFile) { videoFile.remove(); } // Clear prev video element
                videoFile = p.createVideo(url, () => {
                    videoFile.hide();
                    videoFile.loop(); 
                    videoFile.volume(0); // Mute playback, analyze audio via FFT
                    btnVideo.disabled = false;
                    
                    // Auto-start
                    resetInputs('video');
                    fft.setInput(videoFile);
                    isVideoPlaying = true;
                    btnVideo.classList.add('active');
                });
            } else {
                // Load Audio
                if(soundFile) soundFile.stop();
                soundFile = p.loadSound(url, () => { btnPlay.disabled = false; });
            }
        }
      };

      btnPlay.onclick = () => {
        p.userStartAudio();
        if(!soundFile) return;
        if(soundFile.isPlaying()) {
            soundFile.pause();
            isFilePlaying = false;
            btnPlay.classList.remove('active');
        } else {
            resetInputs('file');
            soundFile.play();
            fft.setInput(soundFile);
            isFilePlaying = true;
            btnPlay.classList.add('active');
        }
      };

      btnVideo.onclick = () => {
         p.userStartAudio();
         if(!videoFile) return;
         if(isVideoPlaying) {
             videoFile.pause();
             isVideoPlaying = false;
             btnVideo.classList.remove('active');
         } else {
             resetInputs('video');
             videoFile.loop();
             fft.setInput(videoFile);
             isVideoPlaying = true;
             btnVideo.classList.add('active');
         }
      };

      btnBPM.onclick = () => {
          if(isBPMActive) {
              isBPMActive = false;
              btnBPM.classList.remove('active');
              bpmControls.style.display = 'none';
          } else {
              p.userStartAudio();
              resetInputs('bpm');
              isBPMActive = true;
              btnBPM.classList.add('active');
              bpmControls.style.display = 'block';
          }
      };

      inputBPM.oninput = (e) => bpmValue = parseInt(e.target.value) || 128;

      document.getElementById('image-input').onchange = (e) => {
          const file = e.target.files[0];
          if(file) {
              p.loadImage(URL.createObjectURL(file), img => {
                  originalUserImg = img; 
                  applyImageFilter();    
              });
          }
      };

      selectFilter.onchange = () => applyImageFilter();

      // UPDATED GENERATE HANDLER
      document.getElementById('btn-generate').onclick = () => {
          const userPrompt = document.getElementById('ai-prompt').value;
          const preset = document.getElementById('ai-style-preset').value;
          const combinedPrompt = preset ? `${preset}. ${userPrompt}` : userPrompt;
          generateVisualConfig(combinedPrompt);
      };
      
      document.getElementById('btn-random-prompt').onclick = () => {
          const randomP = creativePrompts[Math.floor(Math.random() * creativePrompts.length)];
          document.getElementById('ai-prompt').value = randomP;
      };
      
      // Theme Selection Update
      document.getElementById('color-theme').onchange = (e) => {
          const t = e.target.value;
          if(t === 'custom') return;
          
          visualState.mode = 'circular';
          let newColors = ['#ffffff', '#ffffff', '#ffffff'];

          if(t === 'wave_ai') {
              visualState.mode = 'wave_ai';
              visualState.waveParams.style = 'ribbon'; 
          }
          else if(t === 'inferno') newColors = ['#ff0000', '#ff8800', '#ffff00'];
          else if(t === 'arctic') newColors = ['#00ffff', '#0088ff', '#ffffff'];
          else if(t === 'cyberpunk') newColors = ['#ff00ff', '#00ffff', '#ffff00'];
          else if(t === 'toxic') newColors = ['#00ff00', '#88ff00', '#aa00ff'];
          else newColors = ['#ff0000', '#00ff00', '#0000ff'];
          
          // Update Pickers
          picker1.value = newColors[0];
          picker2.value = newColors[1];
          picker3.value = newColors[2];
      };
      
      // Style Inputs
      chkFill.onchange = (e) => visualState.style.fill = e.target.checked;
      selectBlend.onchange = (e) => visualState.style.blendMode = e.target.value;
      
      chkTransparent.onchange = (e) => {
          // No need to change body class anymore, as we handle canvas bg in CSS
      };

      btnRecord.onclick = () => {
          if(!isRecording) startRecording();
          else stopRecording();
      };

      setupLayerControl('visual');
      setupLayerControl('image');
      setupLayerControl('particles');
      setupLayerControl('wave');
      setupNodeInteractions();
    };

    p.draw = () => {
      frameRateVal = p.frameRate();
      visualState.speed = sliderSpeed.value / 10;
      rotationAngle += 0.2 * visualState.speed; 
      
      // Get Style Params
      const strokeW = parseInt(sliderStroke.value);
      p.strokeWeight(strokeW);
      
      // Get Palette with Hue Shift
      const currentPalette = getCurrentPalette();

      let spectrum, waveform, bass, mid, treble;

      if (isBPMActive) {
          // Simulation (Same as before)
          let bpm = bpmValue;
          let beatInterval = 60.0 / bpm; 
          let time = p.millis() / 1000.0;
          let beatProgress = (time % beatInterval) / beatInterval;
          let kickEnvelope = Math.exp(-beatProgress * 10); 
          bass = kickEnvelope * 255;
          mid = p.noise(time) * 100 + (Math.sin(time * 10) * 20);
          treble = p.noise(time + 100) * 80;
          waveform = [];
          for(let i=0; i<128; i++) {
             let angle = p.map(i, 0, 128, 0, p.TWO_PI * 2);
             let amp = 0.5 + (kickEnvelope * 0.5);
             waveform.push(Math.sin(angle + time * 10) * amp);
          }
          spectrum = [];
          for(let i=0; i<128; i++) {
              if(i < 10) spectrum.push(bass); 
              else if (i < 50) spectrum.push(mid);
              else spectrum.push(treble);
          }
      } else {
          spectrum = fft.analyze();
          waveform = fft.waveform(); 
          bass = fft.getEnergy("bass");
          mid = fft.getEnergy("mid");
          treble = fft.getEnergy("treble");
      }
      
      // Apply Node Connection Logic
      if (!connectionState['audio_fft']) {
          bass = 0; mid = 0; treble = 0; spectrum.fill(0); waveform.fill(0);
      } else {
          if (!connectionState['fft_bass']) bass = 0;
          if (!connectionState['fft_mid']) mid = 0;
          if (!connectionState['fft_treble']) treble = 0;
      }

      // Apply Node Gains
      bass *= nodeGains.bass;
      mid *= nodeGains.mid;
      treble *= nodeGains.treble;
      const master = nodeGains.master;
      
      let renderBass = connectionState['bass_comp'] ? bass * master : 0;
      let renderMid = connectionState['mid_comp'] ? mid * master : 0;
      let renderTreble = connectionState['treble_comp'] ? treble * master : 0;

      updateNodeGraph(bass, mid, treble, waveform, spectrum);

      if (chkTransparent.checked) {
          p.clear(); 
      } else {
          let alphaVal = p.map(sliderFeedback.value, 0, 255, 255, 10);
          // Use theme dark bg for trails
          p.background(10, 10, 15, alphaVal);
      }

      p.push();
      // Apply Blend Mode
      const bm = visualState.style.blendMode;
      if(bm === 'ADD') p.blendMode(p.ADD);
      else if(bm === 'DIFFERENCE') p.blendMode(p.DIFFERENCE);
      else if(bm === 'SCREEN') p.blendMode(p.SCREEN);
      else if(bm === 'OVERLAY') p.blendMode(p.OVERLAY);
      else if(bm === 'MULTIPLY') p.blendMode(p.MULTIPLY);
      else if(bm === 'HARD_LIGHT') p.blendMode(p.HARD_LIGHT);
      else p.blendMode(p.BLEND);

      if(chkGlitch.checked && p.random() > 0.85) {
          let shiftX = p.random(-15, 15);
          let shiftY = p.random(-5, 5);
          p.translate(shiftX, shiftY);
          if(renderBass > 150) p.tint(255, 200, 200); 
      } else {
          p.noTint();
      }

      p.translate(p.width/2, p.height/2);

      const drawScene = () => {
          // Layer 1: Particles
          if (layerConfig.particles.active) {
              p.push();
              p.translate(layerConfig.particles.x, layerConfig.particles.y);
              p.scale(layerConfig.particles.scale);
              for (let pt of particles) {
                  pt.update(renderBass);
                  pt.show(renderTreble, currentPalette);
              }
              p.pop();
          }

          // Layer 2: User Image OR Video Source
          if (layerConfig.image.active) {
              p.push();
              p.translate(layerConfig.image.x, layerConfig.image.y);
              p.scale(layerConfig.image.scale);
              
              // Prioritize Video if active
              if (isVideoPlaying && videoFile) {
                  // Video Logic
                  let zoom = p.map(renderBass, 0, 255, 1, 1.1); 
                  p.scale(zoom);
                  // Fit video to screen
                  let fit = p.min(p.width / videoFile.width, p.height / videoFile.height) * 0.8;
                  p.image(videoFile, 0, 0, videoFile.width * fit, videoFile.height * fit);
              } else if (userImg) {
                  // Image Logic
                  let zoom = p.map(renderBass, 0, 255, 1, 1.3);
                  p.scale(zoom);
                  p.rotate(p.map(renderMid, 0, 255, -3, 3));
                  let fit = p.min(p.width / userImg.width, p.height / userImg.height) * 0.45;
                  p.image(userImg, 0, 0, userImg.width * fit, userImg.height * fit);
              }
              p.pop();
          }

          // Layer 3: Main Visual
          if (layerConfig.visual.active) {
              p.push();
              p.translate(layerConfig.visual.x, layerConfig.visual.y);
              p.scale(layerConfig.visual.scale);
              
              // Rotate unless using AI Wave mode
              if(visualState.mode !== 'circular' && visualState.mode !== 'wave_ai') p.rotate(rotationAngle * 0.2);
              
              if (visualState.mode === 'polygons') drawPolygons(spectrum, renderBass, renderMid, currentPalette);
              else if (visualState.mode === 'psychedelic') drawPsychedelic(spectrum, renderBass, currentPalette);
              else if (visualState.mode === 'wave_ai') drawAIWave(waveform, spectrum, renderBass, currentPalette);
              else drawCircular(spectrum, renderBass, sliderCircle.value, currentPalette);
              p.pop();
          }
      };

      drawScene();

      if(chkMirror.checked) {
         p.scale(-1, 1);
         drawScene();
         if(visualState.complexity > 0.8) {
             p.scale(1, -1);
             drawScene();
         }
      }

      p.pop(); 

      // Reset blend mode for UI/Waveform overlay
      p.blendMode(p.BLEND);

      // Layer 4: Mini Waveform
      if (layerConfig.wave.active) {
          p.push();
          p.noTint(); 
          p.noFill();
          p.strokeWeight(2);
          p.stroke(currentPalette[1] || '#ffffff');
          p.strokeCap(p.ROUND);
          p.strokeJoin(p.ROUND);
          
          p.translate(0, layerConfig.wave.y); 
          p.translate(layerConfig.wave.x, 0);
          p.scale(layerConfig.wave.scale);

          p.beginShape();
          for (let i = 0; i < waveform.length; i++) {
            let x = p.map(i, 0, waveform.length, 0, p.width);
            let yCentered = p.map(waveform[i], -1, 1, -50, 50) + (p.height - 50); 
            p.vertex(x, yCentered);
          }
          p.endShape();
          p.pop();
      }
    };

    // RESIZE LOGIC for Container
    p.windowResized = () => {
        const container = document.getElementById('canvas-container');
        if(container) {
            p.resizeCanvas(container.offsetWidth, container.offsetHeight);
        }
    };
  };

  new window.p5(sketch);
};

initSketch();
