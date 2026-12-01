import * as T from 'three';

export type Species = 'clown' | 'tang' | 'butterfly' | 'trumpeter';
const palette = {
  clown: ['#ff7926', '#fff4d7', '#3d3635'],
  tang: ['#3875cb', '#f9cc42', '#183d67'],
  butterfly: ['#f7cf4d', '#fff3c8', '#474b48'],
  trumpeter: ['#58b4a1', '#9ed8b2', '#376e74'],
} satisfies Record<Species, string[]>;
const ball = new T.SphereGeometry(1, 18, 14),
  materialCache = new Map<string, T.MeshStandardMaterial>();
function material(c: string, metal = 0) {
  const key = c + metal;
  let m = materialCache.get(key);
  if (!m) {
    m = new T.MeshStandardMaterial({ color: c, roughness: metal ? 0.3 : 0.52, metalness: metal });
    materialCache.set(key, m);
  }
  return m;
}
function oval(
  parent: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) {
  const m = new T.Mesh(ball, material(c));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}
function tube(parent: T.Object3D, pts: number[][], radius: number, c: string, metal = 0) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])));
  const m = new T.Mesh(
    new T.TubeGeometry(curve, Math.max(12, pts.length * 5), radius, 8, false),
    material(c, metal),
  );
  parent.add(m);
  return m;
}
function trumpet(parent: T.Group) {
  const horn = new T.Group();
  parent.add(horn);
  horn.position.set(0.84, -0.095, 0.055);
  horn.rotation.z = -0.12;
  horn.scale.setScalar(0.91);
  tube(
    horn,
    [
      [0, 0, 0],
      [0.22, -0.015, 0],
      [0.42, -0.19, 0.01],
      [0.81, -0.19, 0.01],
      [0.96, -0.24, 0.015],
      [0.9, -0.34, 0.04],
      [0.53, -0.34, 0.05],
      [0.45, -0.29, 0.08],
      [0.5, -0.21, 0.1],
      [0.79, -0.205, 0.1],
      [1.02, -0.16, 0.11],
    ],
    0.032,
    '#e3a23b',
    0.42,
  );
  for (let i = 0; i < 3; i++) {
    const x = 0.57 + i * 0.1;
    tube(
      horn,
      [
        [x, -0.3, 0.04],
        [x, -0.1, 0.04],
      ],
      0.036,
      '#e7b749',
      0.38,
    );
    tube(
      horn,
      [
        [x, -0.13, 0.04],
        [x, -0.06, 0.04],
      ],
      0.015,
      '#ffe19a',
      0.35,
    );
    oval(horn, '#ffe8ba', x, -0.055, 0.04, 0.05, 0.016, 0.045);
  }
  const profile = [
    [0.035, 0],
    [0.045, 0.085],
    [0.06, 0.17],
    [0.09, 0.25],
    [0.16, 0.33],
    [0.234, 0.38],
    [0.236, 0.4],
    [0.21, 0.398],
    [0.14, 0.35],
    [0.072, 0.26],
    [0.035, 0.13],
    [0.018, 0.06],
  ];
  const bell = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      28,
    ),
    material('#eeb650', 0.44),
  );
  bell.position.set(0.97, -0.16, 0.11);
  bell.rotation.z = -Math.PI * 0.48;
  horn.add(bell);
  oval(horn, '#916329', 1.045, -0.156, 0.11, 0.015, 0.037, 0.037);
  oval(horn, '#f5d378', 0.01, 0, 0, 0.045, 0.066, 0.066);
  return horn;
}
const skins = new Map<Species, T.MeshStandardMaterial>();
function skin(species: Species) {
  const cached = skins.get(species);
  if (cached) return cached;
  const cn = document.createElement('canvas');
  cn.width = 512;
  cn.height = 256;
  const ctx = cn.getContext('2d')!,
    im = ctx.createImageData(512, 256);
  const [base, light, dark] = palette[species].map((s) => new T.Color(s).convertLinearToSRGB());
  for (let j = 0; j < 256; j++)
    for (let i = 0; i < 512; i++) {
      const u = i / 511,
        a = (1 - j / 255) * Math.PI * 2,
        y = Math.cos(a),
        flank = Math.abs(Math.sin(a)),
        idx = (j * 512 + i) * 4;
      let c = base!,
        blend = 0,
        other = light!;
      if (species === 'clown') {
        const d = Math.min(
          Math.abs(u - (0.205 + 0.021 * y)) - 0.044,
          Math.abs(u - (0.49 + 0.039 * y + 0.038 * Math.cos(a * 2))) - (0.068 + 0.011 * flank),
          Math.abs(u - (0.76 - 0.035 * y)) - 0.053,
        );
        if (d < 0) c = light!;
        else if (d < 0.024) c = dark!;
      } else if (species === 'tang') {
        const band =
          Math.abs(y - (0.26 + 0.26 * Math.cos((u - 0.15) * 5))) - (0.13 + 0.14 * (1 - u));
        if ((band < 0 && u < 0.79) || (u - 0.33) ** 2 / 0.033 + (y - 0.32) ** 2 / 0.18 < 1)
          c = dark!;
        if (u < 0.17) c = light!;
      } else if (species === 'butterfly') {
        const d = Math.abs(u - (0.785 + 0.035 * y));
        if (d < 0.037) c = dark!;
        else if (d < 0.069) c = light!;
        if (u > 0.3 && u < 0.68 && Math.abs(Math.sin((u - 0.15 * y) * 53)) > 0.89) {
          blend = 0.25;
          other = light!;
        }
        if ((u - 0.31) ** 2 / 0.0036 + (y - 0.56) ** 2 / 0.06 < 1) c = dark!;
      } else {
        const d = Math.abs(Math.sin((u + 0.035 * y) * 16));
        if (u < 0.66 && d > 0.76) {
          blend = (0.46 * (d - 0.76)) / 0.24;
          other = dark!;
        }
      }
      const belly = Math.max(0, -y) * 0.24;
      const scale =
        0.014 *
        Math.cos((u * 53 + Math.cos(a * 31) * 0.17) * Math.PI * 2) *
        Math.cos(a * 33) *
        flank;
      const glimmer = 0.025 * Math.sin(u * 19 + Math.sin(a * 4)) + 0.012 * Math.sin(u * 73 + a * 5);
      for (let k = 0; k < 3; k++) {
        const channel = k === 0 ? 'r' : k === 1 ? 'g' : 'b';
        let v = T.MathUtils.lerp(c[channel], other[channel], blend);
        v = T.MathUtils.lerp(v, 1, belly);
        im.data[idx + k] = Math.min(255, Math.round(255 * v * (1 + scale + glimmer)));
      }
      im.data[idx + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  const map = new T.CanvasTexture(cn);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapT = T.RepeatWrapping;
  const m = new T.MeshStandardMaterial({ map, roughness: 0.48 });
  skins.set(species, m);
  return m;
}
function body(species: Species) {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const rows = 38,
    cols = 40;
  const high = species === 'butterfly' ? 0.69 : species === 'tang' ? 0.59 : 0.51,
    wide = species === 'butterfly' ? 0.25 : 0.35;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows,
      shape = Math.pow(Math.max(0.0001, Math.sin(Math.PI * u)), 0.63) * (0.72 + u * 0.48),
      x = -0.96 + 1.91 * u;
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      p.push(
        x,
        high * shape * Math.cos(a) + 0.045 * Math.sin(u * Math.PI) - 0.045 * u,
        wide * shape * Math.sin(a),
      );
      uv.push(u, j / cols);
      if (i < rows && j < cols) {
        const k = i * (cols + 1) + j,
          l = k + cols + 1;
        idx.push(k, k + 1, l, l, k + 1, l + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new T.Mesh(g, skin(species));
}
// Soft radial fins with rounded rims and subtle rays, all built from the same fan primitive.
function fin(
  parent: T.Object3D,
  root: number[],
  rim: number[][],
  c: string,
  edge: string,
  bulge = 0.045,
) {
  const outline = new T.CatmullRomCurve3(rim.map((p) => new T.Vector3(p[0], p[1], p[2]))),
    p: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  const rays = 26,
    rings = 12,
    base = new T.Color(c),
    tip = new T.Color(edge),
    col = new T.Color(),
    origin = new T.Vector3(...(root as [number, number, number]));
  for (let j = 0; j <= rays; j++) {
    const v = j / rays,
      b = outline.getPoint(v);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings,
        point = origin.clone().lerp(b, t);
      point.z += bulge * Math.sin(Math.PI * t) * Math.sin(Math.PI * v);
      p.push(point.x, point.y, point.z);
      const stripe = 0.05 * Math.cos(v * Math.PI * 16) * t;
      col
        .copy(base)
        .lerp(tip, T.MathUtils.smoothstep(t, 0.82, 1))
        .multiplyScalar(1 + stripe + 0.1 * (1 - t));
      colors.push(col.r, col.g, col.b);
      if (i < rings && j < rays) {
        const k = j * (rings + 1) + i,
          l = k + rings + 1;
        idx.push(k, l, k + 1, k + 1, l, l + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.66 }),
  );
  parent.add(m);
  return m;
}
export function makeFish(species: Species) {
  const group = new T.Group(),
    [base, light, dark] = palette[species] as [string, string, string];
  group.add(body(species));
  const finColor = species === 'tang' ? light : base,
    edge =
      species === 'clown'
        ? '#503d37'
        : species === 'tang'
          ? '#e7ac39'
          : species === 'butterfly'
            ? '#dd9a30'
            : '#4a8f83';
  const tail = new T.Group();
  tail.position.x = -0.83;
  group.add(tail);
  fin(
    tail,
    [0.12, 0, 0],
    [
      [-0.23, 0.17, 0],
      [-0.5, 0.35, 0],
      [-0.62, 0.31, 0.015],
      [-0.65, 0.07, 0.025],
      [-0.64, -0.15, 0.02],
      [-0.55, -0.33, 0],
      [-0.38, -0.27, 0],
      [-0.2, -0.13, 0],
    ],
    finColor,
    edge,
  );
  const h = species === 'butterfly' ? 0.61 : species === 'tang' ? 0.55 : 0.47;
  fin(
    group,
    [-0.12, 0.18, 0],
    [
      [-0.8, 0.16, 0],
      [-0.67, h * 0.97, 0],
      [-0.47, h * 1.22, 0],
      [-0.2, h * 1.36, 0],
      [0.08, h * 1.38, 0],
      [0.27, h * 1.18, 0],
      [0.37, h * 0.85, 0],
    ],
    species === 'tang' ? base : finColor,
    edge,
  );
  fin(
    group,
    [-0.25, -0.13, 0],
    [
      [-0.77, -0.15, 0],
      [-0.64, -0.35, 0],
      [-0.37, -h * 1.14, 0],
      [-0.17, -h * 1.1, 0],
      [0.02, -0.28, 0],
    ],
    finColor,
    edge,
    -0.035,
  );
  const fins: T.Mesh[] = [];
  for (const sign of [-1, 1]) {
    fin(
      group,
      [0.02, -0.26, 0.09 * sign],
      [
        [-0.04, -0.35, 0.13 * sign],
        [-0.23, -0.52, 0.17 * sign],
        [-0.3, -0.54, 0.18 * sign],
        [-0.28, -0.43, 0.16 * sign],
        [-0.16, -0.32, 0.12 * sign],
      ],
      finColor,
      edge,
      0.03 * sign,
    );
    const pectoral = new T.Group();
    pectoral.position.set(0.31, -0.085, 0.28 * sign);
    group.add(pectoral);
    const f = fin(
      pectoral,
      [0, 0, 0],
      [
        [-0.12, 0.03, 0.08 * sign],
        [-0.34, -0.03, 0.22 * sign],
        [-0.46, -0.15, 0.28 * sign],
        [-0.4, -0.22, 0.25 * sign],
        [-0.23, -0.22, 0.15 * sign],
        [-0.07, -0.12, 0.04 * sign],
      ],
      finColor,
      edge,
      0.035 * sign,
    );
    fins.push(f);
    const eye = new T.Group();
    eye.position.set(0.62, 0.119, species === 'butterfly' ? 0.173 * sign : 0.228 * sign);
    eye.rotation.y = 0.36 * sign;
    group.add(eye);
    oval(eye, '#805934', 0, 0, 0, 0.113, 0.121, 0.046);
    oval(eye, '#fff0cc', 0, 0.003, 0.026 * sign, 0.1, 0.106, 0.039);
    oval(eye, '#182f39', 0.018, 0.006, 0.056 * sign, 0.079, 0.084, 0.031);
    oval(eye, '#fff9e6', 0.042, 0.042, 0.084 * sign, 0.024, 0.024, 0.009);
    tube(
      group,
      [
        [0.942, -0.068, 0.022 * sign],
        [0.92, -0.093, 0.082 * sign],
        [0.875, -0.098, 0.131 * sign],
        [0.835, -0.087, 0.162 * sign],
      ],
      0.009,
      '#864e3c',
    );
  }
  const horn = species === 'trumpeter' ? trumpet(group) : null;
  return {
    group,
    animate(t: number, busy = false) {
      tail.rotation.y = 0.29 * Math.sin(t * 5.4);
      fins.forEach((f, i) => {
        f.rotation.x = (i === 0 ? -1 : 1) * (0.13 + 0.19 * Math.sin(t * 4.2));
      });
      if (horn)
        horn.rotation.z = -0.12 + (busy ? 0.045 * Math.sin(t * 11) : 0.015 * Math.sin(t * 2));
    },
  };
}
