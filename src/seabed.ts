import * as T from 'three';

const tau = Math.PI * 2;
const surface = 8.1;
export const seaLevel = surface;
export function floorHeight(x: number, z: number) {
  return (
    0.28 * Math.sin(x * 0.18 + z * 0.13) +
    0.21 * Math.cos(z * 0.25 - x * 0.085) +
    0.12 * Math.sin(z * 0.42 + x * 0.28)
  );
}
function randomAt(a: number, b: number) {
  let s = Math.imul(a + 9781, 374761393) ^ Math.imul(b + 6271, 668265263);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
const worldVertex = `varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const tone = `#include <tonemapping_fragment>\n#include <colorspace_fragment>`;
const noise = `float hash(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(127.1,311.7)))*43758.5453);}float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`;
// A smoothly warped pair of wave fields makes the dancing filaments on the bottom and surface.
const waterLight = `float caustic(vec2 p,float t){p+=.46*vec2(sin(p.y*1.35+t*.32)+sin(p.x*.9-p.y*.6),cos(p.x*1.17-t*.21));vec2 i=floor(p),f=fract(p);float a=5.,b=5.;for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){vec2 g=vec2(float(x),float(y));vec2 o=.5+.36*sin(6.2831*vec2(hash(i+g),hash(i+g+12.73))+t*.22);vec2 d=g+o-f;float h=dot(d,d);if(h<a){b=a;a=h;}else{b=min(h,b);}}}return 1.-smoothstep(.0,.13,b-a);}`;
function makeBlade() {
  const pos: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12,
      w = Math.pow(Math.sin(Math.PI * t), 0.55) * (0.28 - 0.12 * t) + 0.012;
    const x = 0.45 * t * t + 0.115 * Math.sin(t * 7),
      z = 0.1 * Math.sin(t * 5);
    pos.push(x - w, t, z, x, t, z + 0.09 * Math.sin(t * Math.PI), x + w, t + 0.015, z);
    if (i < 12) {
      const j = i * 3;
      indices.push(j, j + 3, j + 1, j + 1, j + 3, j + 4, j + 1, j + 4, j + 2, j + 2, j + 4, j + 5);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function makePlate() {
  const p: number[] = [],
    colors: number[] = [],
    ind: number[] = [];
  const n = 28;
  const rings = [
    [0.04, 0.05],
    [0.45, 0.17],
    [0.8, 0.29],
    [1, 0.47],
    [0.98, 0.51],
    [0.73, 0.39],
    [0.3, 0.28],
    [0.03, 0.22],
  ];
  for (let j = 0; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const [r, h] = rings[j]!,
        a = (i / n) * tau,
        rad = r! * (1 + 0.1 * Math.sin(a * 5) + 0.055 * Math.cos(a * 8));
      p.push(
        rad * Math.cos(a),
        h! + 0.13 * r! * Math.sin(a * 4 + 0.4) + 0.065 * r! * Math.cos(a * 7),
        rad * Math.sin(a),
      );
      const c = j === 3 || j === 4 ? 1.32 : j === 5 ? 1.01 : 0.88;
      colors.push(c, c, c);
      if (j < rings.length - 1) {
        const k = j * n + i,
          l = j * n + ((i + 1) % n);
        ind.push(k, k + n, l, l, k + n, l + n);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}
function makeTube() {
  const g = new T.LatheGeometry(
    [
      [0.2, 0],
      [0.32, 0.22],
      [0.3, 0.72],
      [0.34, 0.94],
      [0.32, 1],
      [0.247, 0.99],
      [0.21, 0.83],
      [0.07, 0.59],
      [0, 0.58],
    ].map(([r, y]) => new T.Vector2(r, y)),
    12,
  );
  const colors: number[] = [];
  for (let i = 0; i < g.attributes.position!.count; i++) {
    const j = i % 9;
    const c = j === 4 || j === 5 ? 1.36 : j >= 7 ? 0.14 : j === 6 ? 0.47 : 1;
    colors.push(c, c, c);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return g;
}
function makeStar() {
  const p = [0, 0.15, 0],
    idx: number[] = [],
    colors = [1.21, 1.12, 0.99];
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < 30; i++) {
      const a = (i * tau) / 30,
        arm = Math.pow(Math.max(0, 0.5 + 0.5 * Math.cos(a * 5)), 3.1),
        r = (0.31 + 0.69 * arm) * (ring ? 1 : 0.72);
      p.push(Math.cos(a) * r, ring ? 0.014 : 0.09 - 0.035 * arm, Math.sin(a) * r);
      const light = ring ? 0.83 : 1.04 + 0.12 * arm;
      colors.push(light, light, light);
    }
  for (let i = 0; i < 30; i++) {
    const a = i + 1,
      b = ((i + 1) % 30) + 1;
    idx.push(0, b, a, a, b, b + 30, a, b + 30, a + 30);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function weatheredRock() {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      w = 1 + 0.09 * Math.sin(x * 5 + z * 2) * Math.cos(y * 3 - z * 4);
    p.setXYZ(i, x * w + 0.09 * y, y * (y > 0 ? 1 : 0.8) * w, z * w);
  }
  g.computeVertexNormals();
  return g;
}
const colored = new T.MeshStandardMaterial({ roughness: 0.89, side: T.DoubleSide });
const coloredVertex = new T.MeshStandardMaterial({
  roughness: 0.88,
  side: T.DoubleSide,
  vertexColors: true,
});
const sceneryLight = (shader: T.WebGLProgramParametersWithUniforms) => {
  shader.vertexShader =
    'varying vec3 reefWorld;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
reefWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
    );
  shader.fragmentShader =
    'varying vec3 reefWorld;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float detail=sin(reefWorld.x*12.+reefWorld.z*8.)*sin(reefWorld.y*21.-reefWorld.z*4.);float lightRings=sin(reefWorld.x*3.1+reefWorld.z*2.+1.8*sin(reefWorld.z*3.2))+sin(reefWorld.z*3.9-reefWorld.x*.9);diffuseColor.rgb*=.97+.026*detail+.095*smoothstep(1.05,1.94,lightRings);`,
    );
};
colored.onBeforeCompile = sceneryLight;
coloredVertex.onBeforeCompile = sceneryLight;
const groundShadow = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -4,
  vertexShader: `varying vec2 vUv;varying float distanceToEye;void main(){vUv=uv;vec4 p=instanceMatrix*vec4(position,1.);p.y=.28*sin(p.x*.18+p.z*.13)+.21*cos(p.z*.25-p.x*.085)+.12*sin(p.z*.42+p.x*.28)+.018;distanceToEye=distance(p.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `varying vec2 vUv;varying float distanceToEye;void main(){float r=dot(vUv-.5,vUv-.5)*4.;float a=(1.-smoothstep(.05,1.,r))*exp(-.0015*distanceToEye*distanceToEye);gl_FragColor=vec4(.08,.27,.25,a*.52);}`,
});
const shapes = {
  shade: new T.PlaneGeometry(2, 2, 8, 8).rotateX(-Math.PI / 2),
  rock: new T.DodecahedronGeometry(1, 0),
  boulder: weatheredRock(),
  bulb: new T.SphereGeometry(1, 9, 7),
  branch: new T.CylinderGeometry(0.76, 1, 1, 8),
  blade: makeBlade(),
  plate: makePlate(),
  tube: makeTube(),
  star: makeStar(),
};
type Shape = keyof typeof shapes;
type Stamp = { m: T.Matrix4; c: T.Color };
type Field = Record<Shape, Stamp[]>;
const v = new T.Vector3(),
  v2 = new T.Vector3(),
  up = new T.Vector3(0, 1, 0),
  q = new T.Quaternion(),
  eu = new T.Euler();
function stamp(
  f: Field,
  k: Shape,
  c: string,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  q.setFromEuler(eu.set(rx, ry, rz));
  f[k].push({
    m: new T.Matrix4().compose(v.set(x, y, z), q, v2.set(sx, sy, sz)),
    c: new T.Color(c),
  });
}
function twig(f: Field, c: string, a: T.Vector3, b: T.Vector3, r: number) {
  const delta = v.subVectors(b, a),
    len = delta.length();
  q.setFromUnitVectors(up, delta.normalize());
  f.branch.push({
    m: new T.Matrix4().compose(v.addVectors(a, b).multiplyScalar(0.5), q, v2.set(r, len, r)),
    c: new T.Color(c),
  });
  stamp(f, 'bulb', c, b.x, b.y, b.z, r * 0.76, r * 0.78, r * 0.76);
}
const coralColors = ['#ff7364', '#ffaf79', '#dc7aa9', '#a283db', '#ef809d'];
const stoneColors = ['#849689', '#b7ab8b', '#92a29a', '#a7aa92', '#bcac9a'];
function fan(f: Field, x: number, y: number, z: number, s: number, c: string, r: () => number) {
  const angle = r() * 2.2,
    dx = Math.cos(angle),
    dz = Math.sin(angle);
  const topColor = new T.Color(c).lerp(new T.Color('#ffe3b4'), 0.42),
    rootColor = new T.Color(c);
  function grow(a: T.Vector3, tilt: number, length: number, radius: number, level: number) {
    const swing = Math.sin(tilt) * length,
      b = new T.Vector3(
        a.x + swing * dx + (r() - 0.5) * length * 0.3,
        a.y + Math.cos(tilt) * length,
        a.z + swing * dz + (r() - 0.5) * length * 0.28,
      );
    const tint =
      '#' +
      rootColor
        .clone()
        .lerp(topColor, (3 - level) * 0.2)
        .getHexString();
    twig(f, tint, a, b, radius);
    if (!level) return;
    grow(
      b,
      tilt * 0.64 + (r() - 0.5) * 0.24,
      length * (0.63 + r() * 0.13),
      radius * 0.72,
      level - 1,
    );
    grow(
      b,
      tilt + (tilt > 0 ? -1 : 1) * (0.5 + r() * 0.49),
      length * (0.55 + r() * 0.2),
      radius * 0.67,
      level - 1,
    );
  }
  for (const tilt of [-0.88, -0.43, 0.04, 0.48, 0.92])
    grow(
      new T.Vector3(x, y - 0.05, z),
      tilt + (r() - 0.5) * 0.18,
      s * (0.42 + r() * 0.19),
      s * 0.073,
      3,
    );
}
function kelp(f: Field, x: number, y: number, z: number, s: number, r: () => number) {
  const colors = ['#539b65', '#75aa56', '#459674', '#88bd69', '#51a781'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * tau + r() * 0.6,
      h = s * (0.55 + r() * 0.6);
    stamp(
      f,
      'blade',
      colors[i % 5]!,
      x + Math.cos(a) * 0.11 * s,
      y,
      z + Math.sin(a) * 0.11 * s,
      h * 0.48,
      h,
      h * 0.55,
      0,
      a,
      (r() - 0.5) * 0.46,
    );
  }
}
function anemone(f: Field, x: number, z: number, s: number, r: () => number) {
  const y = floorHeight(x, z);
  stamp(f, 'boulder', '#a9878d', x, y, z, s * 0.92, s * 0.25, s * 0.69);
  const colors = ['#ffaf92', '#efa298', '#ffcc9a', '#f7a992'];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399,
      rad = Math.sqrt((i + 0.5) / 34) * s * 0.68,
      h = (0.3 + 0.36 * r()) * s,
      dx = Math.cos(a),
      dz = Math.sin(a),
      c = colors[i % 4]!;
    const base = new T.Vector3(x + dx * rad, y + s * 0.12, z + dz * rad),
      mid = base.clone().add(new T.Vector3(dx * s * 0.06, h * 0.58, dz * s * 0.06)),
      end = mid.clone().add(new T.Vector3(dx * s * 0.12, h * 0.42, dz * s * 0.12));
    twig(f, c, base, mid, s * 0.048);
    twig(f, c, mid, end, s * 0.041);
    stamp(f, 'bulb', '#ffd2ae', end.x, end.y, end.z, s * 0.058, s * 0.074, s * 0.058);
  }
}
function tallKelp(f: Field, x: number, z: number, h: number, r: () => number) {
  const y = floorHeight(x, z);
  for (let n = 0; n < 3; n++) {
    const angle = r() * tau,
      len = h * (0.67 + r() * 0.4),
      ox = x + (r() - 0.5) * 0.4,
      oz = z + (r() - 0.5) * 0.4;
    function point(t: number) {
      const bend = 0.2 * len * Math.sin(t * 4 + n) * t;
      return new T.Vector3(ox + bend * Math.cos(angle), y + t * len, oz + bend * Math.sin(angle));
    }
    for (let i = 1; i <= 8; i++) {
      const t = i / 8,
        a = point(t - 0.125),
        b = point(t);
      twig(f, '#619654', a, b, 0.027 * len * (1 - 0.62 * t));
      const size = len * (0.26 - 0.12 * t);
      stamp(
        f,
        'blade',
        i % 2 ? '#76ae60' : '#90b556',
        a.x,
        a.y,
        a.z,
        size * 0.92,
        size,
        size,
        0,
        angle + (i % 2) * Math.PI,
        -0.54,
      );
    }
  }
}
function garden(f: Field, x: number, z: number, s: number, variant: number, r: () => number) {
  const y = floorHeight(x, z),
    rock = stoneColors[Math.floor(r() * stoneColors.length)]!;
  stamp(f, 'shade', '#ffffff', x + 0.31 * s, y, z - 0.21 * s, 2.4 * s, 1, 1.65 * s);
  stamp(
    f,
    'boulder',
    rock,
    x,
    y - 0.18 * s,
    z,
    s * 1.55,
    s * 0.68,
    s * 0.97,
    0.12,
    r() * tau,
    0.08,
  );
  stamp(
    f,
    'rock',
    stoneColors[(variant + 2) % 5]!,
    x - 0.93 * s,
    y - 0.04 * s,
    z + 0.1 * s,
    s * 0.78,
    s * 0.54,
    s * 0.66,
    0.14,
    r() * tau,
    -0.18,
  );
  for (let j = 0; j < 5; j++) {
    const a = j * 2.39 + 0.4,
      sz = s * (0.25 + 0.28 * r());
    stamp(
      f,
      'rock',
      stoneColors[(variant + j) % 5]!,
      x + Math.cos(a) * 1.23 * s,
      y + 0.03 * s,
      z + Math.sin(a) * 0.7 * s,
      sz * 1.4,
      sz * 0.65,
      sz,
      0.22,
      r() * tau,
      0.08,
    );
  }
  const c = coralColors[variant % 5]!;
  if (variant % 3 === 0) {
    fan(f, x + 0.15 * s, y + 0.35 * s, z, s * 1.25, c, r);
    fan(f, x - 0.8 * s, y + 0.32 * s, z + 0.14 * s, s * 0.72, coralColors[(variant + 1) % 5]!, r);
  } else if (variant % 3 === 1) {
    for (let i = 0; i < 8; i++) {
      const a = r() * tau,
        rad = Math.sqrt(r()) * 0.7 * s,
        h = (0.48 + r() * 0.68) * s;
      stamp(
        f,
        'tube',
        c,
        x + Math.cos(a) * rad,
        y + 0.3 * s,
        z + Math.sin(a) * rad,
        h * 0.65,
        h,
        h * 0.65,
        (r() - 0.5) * 0.24,
        0,
        (r() - 0.5) * 0.38,
      );
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39,
        rad = (0.15 + i * 0.092) * s,
        sz = s * (0.36 + r() * 0.38);
      stamp(
        f,
        'plate',
        c,
        x + Math.cos(a) * rad,
        y + (0.86 - i * 0.071) * s,
        z + Math.sin(a) * rad,
        sz,
        sz * 0.85,
        sz,
        (r() - 0.5) * 0.44,
        a,
        (r() - 0.5) * 0.32,
      );
    }
  }
  if (variant % 4 === 0) tallKelp(f, x + 0.25 * s, z - 0.62 * s, 2.15 * s, r);
  kelp(f, x + 0.92 * s, y + 0.06 * s, z - 0.23 * s, s * (0.85 + r() * 0.65), r);
  if (variant % 2 === 0) kelp(f, x - 1.22 * s, y + 0.01 * s, z - 0.25 * s, s * 0.71, r);
}
const tile = 25;
export function makeSeabed(scene: T.Scene) {
  const time = { value: 0 },
    fogColor = new T.Color('#2698b2');
  scene.fog = new T.FogExp2(fogColor, 0.043);
  const shared = { uTime: time, uFog: { value: fogColor } };
  const sand = new T.Mesh(
    new T.PlaneGeometry(230, 230, 200, 200).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: shared,
      vertexShader: `varying vec3 vWorld;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y=.28*sin(p.x*.18+p.z*.13)+.21*cos(p.z*.25-p.x*.085)+.12*sin(p.z*.42+p.x*.28);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform float uTime;uniform vec3 uFog;varying vec3 vWorld;${noise}${waterLight}void main(){vec2 p=vWorld.xz;float d=distance(vWorld,cameraPosition);float n=noise2(p*.39)*.7+noise2(p*1.1)*.3;float ripple=sin(p.x*4.+p.y*2.3+2.7*sin(p.y*.7)+noise2(p*.9)*3.);float c=caustic(p*.92,uTime)*(.18+.82*noise2(p*.34+uTime*.05));vec3 sand=mix(vec3(.47,.51,.34),vec3(.94,.82,.54),n)+ripple*.025; sand+=vec3(.31,.32,.20)*c+hash(floor(p*100.))*.022;float fog=1.-exp(-d*d*.0015);gl_FragColor=vec4(mix(sand,uFog,fog),1.);\n${tone}\n}`,
    }),
  );
  sand.frustumCulled = false;
  scene.add(sand);
  const sky = new T.Mesh(
    new T.SphereGeometry(120, 32, 20),
    new T.ShaderMaterial({
      uniforms: shared,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: worldVertex,
      fragmentShader: `varying vec3 vWorld;uniform vec3 uFog;void main(){vec3 d=normalize(vWorld-cameraPosition);float f=smoothstep(-.06,.63,d.y);vec3 c=mix(uFog,vec3(.17,.85,.82),f);float glow=pow(max(0.,dot(d,normalize(vec3(.36,.43,-.83)))),7.);c+=vec3(.45,.31,.16)*glow*smoothstep(-.02,.40,d.y);gl_FragColor=vec4(c,1.);\n${tone}\n}`,
    }),
  );
  sky.renderOrder = -5;
  scene.add(sky);
  const ceiling = new T.Mesh(
    new T.PlaneGeometry(240, 240).rotateX(Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      vertexShader: worldVertex,
      fragmentShader: `varying vec3 vWorld;uniform float uTime;${noise}${waterLight}void main(){vec2 p=vWorld.xz;float dist=distance(cameraPosition,vWorld);float wave=caustic(vec2(p.x*.27,p.y*.65),uTime)*.52+noise2(p*.51+uTime*.08)*.33;float alpha=(.12+.68*wave)*exp(-dist*.047);gl_FragColor=vec4(vec3(.78,1.,.89),alpha);\n${tone}\n}`,
    }),
  );
  ceiling.position.y = surface;
  ceiling.renderOrder = -3;
  scene.add(ceiling);
  // Each shaft fades across its width, along its length, and into the surrounding water.
  const shaftGeometry = new T.PlaneGeometry(1, 1);
  const shaftMats: T.ShaderMaterial[] = [];
  for (let i = 0; i < 13; i++) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { uTime: time, seed: { value: i * 5.31 } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float uTime,seed;void main(){float v=vUv.y;float stripe=.71+.29*sin(vUv.x*17.+seed+uTime*.17);float a=pow(max(0.,sin(3.14159*vUv.x)),1.8)*smoothstep(0.,.65,v)*(.42+.58*v)*stripe;gl_FragColor=vec4(.81,1.,.87,a*.19);}`,
    });
    shaftMats.push(mat);
  }
  const shafts = new T.Group();
  for (let i = 0; i < shaftMats.length; i++) {
    const ray = new T.Mesh(shaftGeometry, shaftMats[i]);
    ray.position.set(((i % 7) - 3) * 5.7 + (i % 3) * 1.5, 4.7, -8 - (i % 4) * 5);
    ray.rotation.z = -0.45;
    ray.scale.set(1.05 + (i % 3) * 1.35, 16.5, 1);
    ray.renderOrder = -2;
    shafts.add(ray);
  }
  scene.add(shafts);
  const leafMaterial = colored.clone();
  leafMaterial.onBeforeCompile = (shader) => {
    sceneryLight(shader);
    shader.uniforms.reefTime = time;
    shader.vertexShader =
      'uniform float reefTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
transformed.x+=position.y*position.y*.115*sin(reefTime*1.12+instanceMatrix[3].x*.8+instanceMatrix[3].z);`,
      );
  };
  const boulders: { x: number; y: number; z: number; rx: number; ry: number; rz: number }[] = [];
  function navigableFloor(x: number, z: number) {
    let h = floorHeight(x, z);
    for (const rock of boulders) {
      const dx = (x - rock.x) / rock.rx,
        dz = (z - rock.z) / rock.rz,
        r = dx * dx + dz * dz;
      if (r < 1) h = Math.max(h, rock.y + rock.ry * Math.sqrt(1 - r));
    }
    return h;
  }
  const meshes = new Map<Shape, T.InstancedMesh>();
  let lastX = Infinity,
    lastZ = Infinity;
  function fill(cx: number, cz: number) {
    const f: Field = {
      shade: [],
      rock: [],
      boulder: [],
      bulb: [],
      branch: [],
      blade: [],
      tube: [],
      plate: [],
      star: [],
    };
    for (let tx = cx - 2; tx <= cx + 2; tx++)
      for (let tz = cz - 2; tz <= cz + 2; tz++) {
        const r = randomAt(tx, tz);
        const px = tx * tile,
          pz = tz * tile;
        if (Math.abs(tx) + Math.abs(tz) > 0) {
          const mx = px + (r() - 0.5) * 12,
            mz = pz + (r() - 0.5) * 12;
          for (let j = 0; j < 4; j++) {
            const h = 1.5 + r() ** 2 * 3.4,
              rx = mx + (r() - 0.5) * 6,
              rz = mz + (r() - 0.5) * 5;
            stamp(
              f,
              'boulder',
              '#79958c',
              rx,
              floorHeight(rx, rz) - 0.3,
              rz,
              h * (0.78 + r() * 0.75),
              h,
              h * (0.7 + r() * 0.4),
              0.13,
              r() * tau,
              0.2,
            );
          }
        }
        for (let i = 0; i < 6; i++) {
          const x = px + (r() - 0.5) * tile,
            z = pz + (r() - 0.5) * tile,
            sz = 0.58 + r() ** 2 * 1.85,
            variant = Math.floor(r() * 15);
          if (x * x + (z - 2) ** 2 < 105) continue;
          garden(f, x, z, sz, variant, r);
        }
        for (let i = 0; i < 68; i++) {
          const x = px + (r() - 0.5) * tile,
            z = pz + (r() - 0.5) * tile,
            y = floorHeight(x, z),
            s = 0.06 + r() ** 3 * 0.49;
          if (i % 11 === 0) kelp(f, x, y, z, 0.22 + r() * 0.63, r);
          else if (i % 17 === 0)
            stamp(f, 'star', '#e5865b', x, y + 0.035, z, 0.25 + s, 0.85, 0.25 + s, 0, r() * tau, 0);
          else
            stamp(
              f,
              'rock',
              stoneColors[i % 5]!,
              x,
              y - 0.025,
              z,
              s * (0.8 + r() * 0.8),
              s * 0.5,
              s,
              r() * 0.3,
              r() * tau,
              r() * 0.4,
            );
        }
      }
    if (Math.abs(cx) <= 2 && Math.abs(cz) <= 2) {
      const r = randomAt(34, 17);
      garden(f, -4.85, 1.5, 1.22, 0, r);
      garden(f, -6.8, -0.4, 1.38, 4, r);
      garden(f, 5.75, -0.4, 1.55, 2, r);
      garden(f, 7, -2.4, 1.3, 3, r);
      tallKelp(f, 6.6, -0.9, 3.8, r);
      tallKelp(f, -6.8, -1.7, 3.3, r);
      garden(f, 3.55, 2.1, 0.62, 4, r);
      anemone(f, 2.55, 2.15, 0.66, r);
      anemone(f, -3.85, 1.63, 0.69, r);
      garden(f, -7.7, -8.4, 1.85, 2, r);
      garden(f, 2.9, -12, 1.25, 1, r);
      stamp(
        f,
        'star',
        '#e68251',
        -0.94,
        floorHeight(-0.94, 1.8) + 0.045,
        1.8,
        0.43,
        1,
        0.43,
        0,
        -0.3,
        0,
      );
    }
    boulders.length = 0;
    const center = new T.Vector3(),
      scale = new T.Vector3();
    for (const rock of f.boulder) {
      rock.m.decompose(center, q, scale);
      if (
        Math.abs(center.x - cx * tile) < tile * 1.2 &&
        Math.abs(center.z - cz * tile) < tile * 1.2
      )
        boulders.push({
          x: center.x,
          y: center.y,
          z: center.z,
          rx: scale.x * 1.07,
          ry: scale.y * 1.07,
          rz: scale.z * 1.07,
        });
    }
    for (const k of Object.keys(shapes) as Shape[]) {
      const stamps = f[k];
      let mesh = meshes.get(k);
      if (!mesh || mesh.instanceMatrix.count < stamps.length) {
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        mesh = new T.InstancedMesh(
          shapes[k],
          k === 'shade'
            ? groundShadow
            : k === 'blade'
              ? leafMaterial
              : k === 'plate' || k === 'tube' || k === 'star'
                ? coloredVertex
                : colored,
          Math.ceil(stamps.length * 1.2) + 1,
        );
        mesh.frustumCulled = false;
        if (k === 'shade') mesh.renderOrder = -1;
        scene.add(mesh);
        meshes.set(k, mesh);
      }
      mesh.count = stamps.length;
      stamps.forEach((s, i) => {
        mesh!.setMatrixAt(i, s.m);
        mesh!.setColorAt(i, s.c);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  return {
    floor: navigableFloor,
    update(pos: T.Vector3, t: number) {
      time.value = t;
      sky.position.copy(pos);
      sand.position.set(Math.round(pos.x / 1.15) * 1.15, 0, Math.round(pos.z / 1.15) * 1.15);
      ceiling.position.set(pos.x, surface, pos.z);
      shafts.position.set(pos.x, 0, pos.z);
      const x = Math.round(pos.x / tile),
        z = Math.round(pos.z / tile);
      if (x !== lastX || z !== lastZ) {
        fill(x, z);
        lastX = x;
        lastZ = z;
      }
    },
  };
}
