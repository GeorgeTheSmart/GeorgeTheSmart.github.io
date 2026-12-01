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

export const blobVertex = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uFreq;
uniform vec2 uPointer;
uniform float uVelocity;
varying vec3 vNormal;
varying vec3 vViewPos;
varying float vDisp;
${noise}

float field(vec3 p){
  float t = uTime * 0.25;
  float n = snoise(p * uFreq + vec3(t, t * 0.7, -t));
  n += 0.22 * snoise(p * uFreq * 1.8 - vec3(t * 1.3));
  // pointer pulls a bulge toward the mouse
  vec3 dir = normalize(vec3(uPointer, 0.6));
  float pull = pow(max(dot(normalize(p), dir), 0.0), 6.0) * 0.35;
  return n * (uAmp + abs(uVelocity) * 0.25) + pull;
}

vec3 displace(vec3 p){ return p + normalize(p) * field(p); }

void main(){
  vec3 p = displace(position);
  // recompute normals by finite differences on the tangent plane
  float e = 0.01;
  vec3 t = normalize(cross(normal, vec3(0.0, 1.0, 0.001)));
  vec3 b = normalize(cross(normal, t));
  vec3 pt = displace(position + t * e);
  vec3 pb = displace(position + b * e);
  vec3 n = normalize(cross(pt - p, pb - p));
  vNormal = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vViewPos = -mv.xyz;
  vDisp = field(position);
  gl_Position = projectionMatrix * mv;
}
`

export const blobFragment = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewPos;
varying float vDisp;

// thin-film style iridescence via a cosine palette
vec3 iridescence(float t){
  return 0.5 + 0.5 * cos(6.28318 * (vec3(1.0) * t + vec3(0.0, 0.33, 0.67)));
}

void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);

  vec3 base = mix(uColorA, uColorB, smoothstep(-0.4, 0.5, vDisp + N.y * 0.3));
  vec3 film = iridescence(fres * 1.4 + vDisp * 0.8 + uTime * 0.03);

  // two soft "studio" lights
  vec3 L1 = normalize(vec3(0.6, 0.8, 0.5));
  vec3 L2 = normalize(vec3(-0.8, -0.3, 0.4));
  float d = max(dot(N, L1), 0.0) * 0.6 + max(dot(N, L2), 0.0) * 0.25;
  float spec = pow(max(dot(reflect(-L1, N), V), 0.0), 48.0);

  vec3 col = base * (0.18 + d);
  col = mix(col, film, fres * 0.75);
  col += spec * 0.9 + fres * uColorB * 0.6;
  gl_FragColor = vec4(col, 1.0);
}
`

export const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uSpread;
attribute float aSeed;
varying float vAlpha;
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
  float size = mix(1.0, 3.2, fract(aSeed * 13.7));
  gl_PointSize = size * uPixelRatio * (8.0 / -mv.z);
  vAlpha = smoothstep(18.0, 3.0, -mv.z) * (0.35 + 0.65 * fract(aSeed * 7.3));
}
`

export const particleFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * vAlpha);
}
`
