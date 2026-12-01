import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A school uses one draw call; its fish still bank and beat their tails out of phase.
export function waterlife(scene: T.Scene) {
  function tinted(g: T.BufferGeometry, c: string) {
    const color = new T.Color(c),
      a: number[] = [];
    const plain = g.index ? g.toNonIndexed() : g;
    for (let i = 0; i < plain.attributes.position!.count; i++) a.push(color.r, color.g, color.b);
    plain.setAttribute('color', new T.Float32BufferAttribute(a, 3));
    plain.deleteAttribute('uv');
    return plain;
  }
  const body = tinted(new T.SphereGeometry(1, 10, 7).scale(0.32, 0.103, 0.071), '#89c6ce');
  const fin = tinted(
    new T.ConeGeometry(0.15, 0.26, 3)
      .rotateZ(-Math.PI / 2)
      .scale(1, 1, 0.29)
      .translate(-0.32, 0, 0),
    '#e9c46b',
  );
  const school = new T.InstancedMesh(
    mergeGeometries([body, fin]),
    new T.MeshStandardMaterial({ roughness: 0.48, vertexColors: true }),
    96,
  );
  school.frustumCulled = false;
  scene.add(school);
  const bubbles = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 vUv;void main(){vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;float rim=smoothstep(.72,.92,r)*(1.-smoothstep(.95,1.,r));float glint=1.-smoothstep(.04,.21,length(p-vec2(-.38,.54)));float shine=smoothstep(.15,.95,p.y-.4*p.x);float a=.028+rim*(.14+.52*shine)+glint*.76;gl_FragColor=vec4(.84,1.,.98,a);}`,
    }),
    88,
  );
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 2;
  scene.add(bubbles);
  const dots = new Float32Array(400 * 3);
  let seed = 4231;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < dots.length; i += 3) {
    dots[i] = (rnd() - 0.5) * 53;
    dots[i + 1] = rnd() * 8;
    dots[i + 2] = (rnd() - 0.5) * 53;
  }
  const points = new T.BufferGeometry();
  points.setAttribute('position', new T.BufferAttribute(dots, 3));
  const tm = { value: 0 };
  const dust = new T.Points(
    points,
    new T.ShaderMaterial({
      uniforms: { t: tm },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t;varying float a;void main(){vec3 p=position;p.xz=mod(p.xz+26.5-cameraPosition.xz+vec2(t*.06,0.),53.)-26.5+cameraPosition.xz;p.y+=.16*sin(t*.4+p.x);vec4 mv=modelViewMatrix*vec4(p,1.);a=smoothstep(0.,2.,-mv.z)*(1.-smoothstep(8.,25.,-mv.z));gl_PointSize=clamp(22./max(.1,-mv.z),1.,3.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying float a;void main(){float v=1.-smoothstep(.15,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.91,1.,.88,.55*v*a);}`,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const dummy = new T.Object3D(),
    fishData = Array.from(
      { length: 96 },
      () => [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, 0.6 + rnd() * 0.65] as const,
    ),
    air = Array.from({ length: 88 }, () => [rnd(), rnd(), rnd(), rnd()] as const);
  const zones = [
    [-8, 4.7, -8],
    [9, 5.1, -13],
    [-5, 2.1, -18],
    [4, 4, -28],
    [-16, 4, 6],
    [9, 3.8, 17],
  ];
  return (pos: T.Vector3, t: number) => {
    tm.value = t;
    for (let i = 0; i < 96; i++) {
      const j = Math.floor(i / 16),
        zone = zones[j]!,
        [a, b, c, sz] = fishData[i]!,
        phase = t * 0.085 + j * 1.9,
        dir = j % 2 === 0 ? 1 : -1;
      const x = zone[0]! + Math.sin(phase) * 4.1 * dir + a * 5,
        z = zone[2]! + Math.cos(phase) * 1.8 + c * 2;
      dummy.position.set(
        pos.x + T.MathUtils.euclideanModulo(x - pos.x + 23, 46) - 23,
        zone[1]! + b * 1.6 + 0.17 * Math.sin(phase * 3 + i),
        pos.z + T.MathUtils.euclideanModulo(z - pos.z + 31, 62) - 31,
      );
      dummy.rotation.set(
        0,
        Math.atan2(Math.sin(phase) * 1.8, Math.cos(phase) * 4.1 * dir) + 0.06 * Math.sin(t * 5 + i),
        0.06 * Math.cos(t + i),
      );
      dummy.scale.setScalar(sz);
      dummy.updateMatrix();
      school.setMatrixAt(i, dummy.matrix);
    }
    school.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < air.length; i++) {
      const [a, b, c, d] = air[i]!,
        j = Math.floor(i / 11),
        x = [-5, 6.1, -8.2, 3.8, 11, -16, 10, -4][j]!,
        z = [-0.6, -2.8, -9.6, -14, 5, 8, 17, 14][j]!;
      const h = T.MathUtils.euclideanModulo(a * 8 + t * (0.24 + 0.19 * c), 8);
      dummy.position.set(
        pos.x +
          T.MathUtils.euclideanModulo(x - pos.x + 16, 32) -
          16 +
          (b - 0.5) * 0.8 +
          Math.sin(t * 0.6 + i + h) * 0.16,
        h,
        pos.z + T.MathUtils.euclideanModulo(z - pos.z + 18, 36) - 18 + d * 0.5,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar((0.032 + c * 0.14) * Math.min(1, h * 4, (8 - h) * 4));
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
}
