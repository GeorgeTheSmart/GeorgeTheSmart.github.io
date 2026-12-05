// Shaders for the hero microchip: animated data pulses on PCB traces,
// a glowing die, and a dotted board grid.

export const traceVertex = /* glsl */ `
attribute float aDist;
attribute float aLen;
attribute float aSeed;
varying float vDist;
varying float vLen;
varying float vSeed;
varying float vR;
void main(){
  vDist = aDist; vLen = aLen; vSeed = aSeed;
  vR = length(position.xz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const traceFragment = /* glsl */ `
uniform float uFade;
uniform float uTime;
uniform float uWave; // radius of the click wave running out along the traces
uniform float uBoost; // its strength, 0 when idle
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vDist;
varying float vLen;
varying float vSeed;
varying float vR;
void main(){
  float speed = 0.45 + vSeed * 0.5;
  float head = fract(uTime * speed * 0.35 + vSeed * 7.13) * (vLen + 0.8);
  float d = head - vDist;
  float pulse = step(0.0, d) * smoothstep(0.45, 0.0, d);
  vec3 base = mix(uColorA, uColorB, vSeed) * 0.35;
  vec3 col = base + mix(uColorB, vec3(1.0), 0.35) * pulse * 1.6;
  float fade = smoothstep(3.2, 1.6, vR);
  float wave = uBoost * exp(-pow((vR - uWave) * 4.0, 2.0));
  col += mix(uColorA, vec3(1.0), 0.5) * wave * 2.2;
  gl_FragColor = vec4(col, (0.45 + pulse + wave) * fade * uFade);
}
`

export const viaVertex = /* glsl */ `
uniform float uPixelRatio;
attribute float aSeed;
varying float vSeed;
void main(){
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 5.0 * uPixelRatio * (6.0 / -mv.z);
}
`

export const viaFragment = /* glsl */ `
uniform float uFade;
uniform float uTime;
uniform vec3 uColorB;
varying float vSeed;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float ring = smoothstep(0.5, 0.35, d) * smoothstep(0.12, 0.25, d);
  float blink = 0.4 + 0.6 * smoothstep(0.6, 1.0, sin(uTime * 2.0 + vSeed * 30.0));
  gl_FragColor = vec4(uColorB * (0.6 + blink), ring * (0.5 + 0.5 * blink) * uFade);
}
`

export const uvVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// Engraved, glowing pattern on the chip lid: logic grid, active cells, pulsing core.
export const dieFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float box = max(abs(p.x), abs(p.y));
  vec2 g = abs(fract(vUv * 14.0) - 0.5);
  float grid = smoothstep(0.46, 0.5, max(g.x, g.y));
  vec2 id = floor(vUv * 14.0);
  float h = hash(id);
  float cell = step(0.74, h) * (0.5 + 0.5 * sin(uTime * 2.2 + h * 40.0));
  float cellShape = smoothstep(0.42, 0.3, max(g.x, g.y));
  float core = smoothstep(0.26, 0.0, box - 0.06) * (0.65 + 0.35 * sin(uTime * 1.6));
  float ring = smoothstep(0.018, 0.0, abs(box - 0.44));
  float frame = smoothstep(0.015, 0.0, abs(box - 0.9));
  vec3 col = uColorA * grid * 0.28
           + mix(uColorA, uColorB, h) * cell * cellShape * 0.9
           + uColorB * core * 0.9
           + vec3(0.85) * (ring * 0.45 + frame * 0.3);
  float edge = smoothstep(1.0, 0.94, box);
  gl_FragColor = vec4(col * edge * 0.6, 1.0);
}
`

// Faint dotted PCB grid under the chip.
export const boardFragment = /* glsl */ `
uniform float uFade;
uniform vec3 uColorA;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  vec2 g = fract(vUv * 46.0) - 0.5;
  float dot = smoothstep(0.12, 0.05, length(g));
  float fade = smoothstep(1.0, 0.25, r);
  gl_FragColor = vec4(mix(vec3(0.5), uColorA, 0.5), dot * fade * 0.35 * uFade);
}
`
