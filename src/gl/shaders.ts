// Ashima / Stefan Gustavson 3D simplex noise (MIT)
export const noise = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`

export const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uSpread;
uniform vec2 uMouse;
uniform float uAspect;
attribute float aSeed;
varying float vAlpha;
varying float vNear;
${noise}
void main(){
  vec3 p = position * uSpread;
  float t = uTime * 0.08;
  p += vec3(
    snoise(p * 0.25 + vec3(t, 0.0, aSeed)),
    snoise(p * 0.25 + vec3(0.0, t, aSeed * 2.0)),
    snoise(p * 0.25 + vec3(aSeed * 3.0, 0.0, t))
  ) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // particles near the pointer drift aside and catch a little light
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.0);
  float near = exp(-dot(d, d) * 18.0);
  gl_Position.xy += normalize(d + 1e-4) / vec2(uAspect, 1.0) * near * 0.05 * gl_Position.w;
  vNear = near;
  float size = mix(1.0, 3.2, fract(aSeed * 13.7));
  gl_PointSize = size * uPixelRatio * (8.0 / -mv.z);
  vAlpha = smoothstep(18.0, 3.0, -mv.z) * (0.35 + 0.65 * fract(aSeed * 7.3));
}
`

export const particleFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uTint;
varying float vAlpha;
varying float vNear;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(mix(uColor, uTint, vNear * 0.8), a * vAlpha * (1.0 + vNear * 1.5));
}
`

// A faint flowing light behind the scene, printed with ordered dithering like halftone.
export const backdropVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`

export const backdropFragment = /* glsl */ `
// A cinematic stage behind the chip: slow volumetric light shafts and a halo
// radiating from it, an anamorphic lens streak through it, and a perspective
// floor of circuit lanes running to the horizon with data streaming along them.
uniform float uTime, uAmt;
uniform vec2 uRes, uMouse, uChip;
uniform vec3 uTint, uTint2;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  float asp = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.0);
  vec2 c = uChip * 0.5 * vec2(asp, 1.0);
  vec2 d = p - c;
  float r = length(d);
  float a = atan(d.y, d.x) + uMouse.x * 0.15;
  float t = uTime;

  // volumetric shafts: a few layers of angular bands drifting at different speeds
  float rays = 0.0;
  rays += pow(0.5 + 0.5 * sin(a * 5.0 + t * 0.06), 5.0) * 0.55;
  rays += pow(0.5 + 0.5 * sin(a * 11.0 - t * 0.09 + 1.3), 9.0) * 0.45;
  rays += pow(0.5 + 0.5 * sin(a * 2.0 + t * 0.035 + 2.1), 3.0) * 0.35;
  rays *= exp(-r * 1.15) * smoothstep(0.02, 0.2, r);
  // the shafts breathe slowly
  rays *= 0.8 + 0.2 * sin(t * 0.4);

  // halo around the chip
  float halo = exp(-r * r * 9.0) * 0.55 + exp(-r * 2.2) * 0.22;

  // anamorphic streak through the chip
  float streak = exp(-abs(d.y) * 140.0) * exp(-abs(d.x) * 0.7) * 0.5
               + exp(-abs(d.y) * 26.0) * exp(-abs(d.x) * 1.6) * 0.12;

  // perspective floor of circuit lanes below a horizon under the chip
  float hz = c.y - 0.2 + uMouse.y * 0.02;
  float fy = hz - p.y;
  float floorLight = 0.0, data = 0.0;
  if (fy > 0.0) {
    float z = 0.32 / fy;
    float x = (p.x - c.x * 0.4) * z;
    vec2 g = vec2(x * 1.4, z * 0.9 + t * 0.35);
    vec2 gf = abs(fract(g) - 0.5);
    vec2 w = fwidth(g) * 1.1;
    float lines = max(smoothstep(w.x, 0.0, gf.x), smoothstep(w.y, 0.0, gf.y) * 0.55);
    float depth = exp(-z * 0.11) * smoothstep(0.0, 0.05, fy);
    floorLight = lines * depth * 0.42;
    // data packets travelling toward the viewer along some lanes
    float lane = floor(g.x + 0.5);
    float on = step(0.7, hash(lane + 3.0));
    float zp = mod(hash(lane * 7.1) * 30.0 - t * (2.0 + hash(lane) * 3.0), 30.0);
    float pk = exp(-abs(z - zp) * 2.2) * smoothstep(w.x * 2.5, 0.0, gf.x);
    data = on * pk * depth * 1.4;
    // horizon glow
    floorLight += exp(-fy * 18.0) * 0.18 * exp(-abs(d.x) * 1.2);
  }

  vec2 e = vUv - 0.5;
  float vig = smoothstep(1.05, 0.2, length(e * vec2(1.0, 1.25)));

  vec3 bg = vec3(0.035, 0.035, 0.04);
  vec3 tintMix = mix(uTint, uTint2, 0.5 + 0.5 * sin(a * 2.0 + t * 0.05));
  vec3 col = bg;
  col += tintMix * rays * 0.15;
  col += mix(uTint, vec3(1.0), 0.15) * halo * 0.2;
  col += mix(vec3(1.0), uTint, 0.6) * streak * 0.22;
  col += mix(uTint2, uTint, 0.4) * floorLight * 0.34;
  col += mix(uTint, vec3(1.0), 0.35) * data * 0.5;
  col = bg + (col - bg) * vig * uAmt;
  gl_FragColor = vec4(col, 1.0);
}
`
