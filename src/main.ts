import * as T from 'three';
import { makeSeabed, seaLevel } from './seabed';
import { makeFish, type Species } from './fish';
import { waterlife } from './waterlife';
import { carols, ReefAudio } from './music';
import './style.css';

const icons: Record<string, string> = {
  muted: '<path d="m11 5-6 4H2v6h3l6 4zM16 9l6 6m0-6-6 6"/>',
  sound: '<path d="m11 5-6 4H2v6h3l6 4zM15 8c2.6 2 2.6 6 0 8m3-11c4.4 3.6 4.4 10.4 0 14"/>',
  gamepad:
    '<path d="M7 6h10c2 0 3 2 3.6 4l1.2 6c.5 3-2.4 4.3-4.1 2.4l-2.3-2.5H8.6l-2.3 2.5c-1.7 1.9-4.6.6-4.1-2.4l1.2-6C4 8 5 6 7 6Z"/><path d="M7.5 9v5m-2.5-2.5h5m5-.5h.02m2.5 2h.02"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  music:
    '<path d="M9 17V6l10-2v11M9 9l10-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="16" cy="16" rx="3" ry="2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16.5 7.5-3 6-6 3 3-6z"/>',
  depth: '<path d="M2 5q2.5-3 5 0t5 0 5 0 5 0M12 9v12m-4-4 4 4 4-4"/>',
  home: '<path d="m3 11 9-7 9 7m-2-1v10H5V10"/>',
};
function icon(name: string) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]'))
  el.innerHTML = icon(el.dataset.icon!);
function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
const canvas = el<HTMLCanvasElement>('water'),
  speech = el('speech'),
  speaker = el('speaker'),
  words = el('words'),
  help = el<HTMLButtonElement>('help'),
  guide = el('guide'),
  menu = el('song-menu'),
  call = el<HTMLButtonElement>('call'),
  sound = el<HTMLButtonElement>('sound'),
  audio = new ReefAudio();
const names = ['Pip', 'Marina', 'Sunny', 'Benny'],
  species: Species[] = ['clown', 'tang', 'butterfly', 'trumpeter'];
const sayings = [
  [
    'You make these waters a little brighter.',
    'There you are! I saved you the sunny spot.',
    'I like swimming with you.',
  ],
  [
    'You bring such a lovely calm with you.',
    'Look at us, taking the scenic route.',
    'I’m glad our currents crossed.',
  ],
  [
    'My favorite part of today? This swim with you.',
    'You have a wonderfully curious streak.',
    'There’s room in my school for you.',
  ],
];
function dive() {
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    el('error').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.045, 160);
  camera.rotation.order = 'YXZ';
  const pos = new T.Vector3(0, 4.05, 9),
    forward = new T.Vector3(),
    right = new T.Vector3(),
    dest = new T.Vector3(),
    projected = new T.Vector3(),
    swim = new T.Vector3();
  let yaw = 0,
    pitch = -0.105;
  scene.add(new T.HemisphereLight('#edfffc', '#bad0b1', 1.65));
  const sun = new T.DirectionalLight('#fff1d2', 2.36);
  sun.position.set(-6, 12, 1.8);
  scene.add(sun);
  const seabed = makeSeabed(scene),
    ambient = waterlife(scene);
  const homes = [
    [-5.65, 3.15, -3.2],
    [-3.65, 4.1, -0.3],
    [3.6, 4.6, 0.15],
    [-4.5, 2.4, -5.7],
  ];
  const residents = species.map((s, i) => {
    const fish = makeFish(s);
    const g = fish.group;
    g.position.set(...(homes[i]! as [number, number, number]));
    if (i === 0) g.position.set(0.45, 3.8, 2);
    g.scale.setScalar([1.13, 0.91, 0.8, 0.85][i]!);
    g.rotation.y = [-0.39, -0.28, Math.PI + 0.3, -0.24][i]!;
    scene.add(g);
    return fish;
  });
  const distant = (
    [
      ['butterfly', -6.8, 4.7, -8.6, 0.55],
      ['clown', 7.4, 2.9, -6.8, 0.52],
      ['tang', 3.4, 2.6, -10, 0.68],
      ['butterfly', 6, 4.4, -14, 0.57],
    ] as const
  ).map(([s, x, y, z, size], i) => {
    const f = makeFish(s);
    f.group.position.set(x, y, z);
    f.group.scale.setScalar(size);
    f.group.rotation.y = i % 2 ? 0 : Math.PI;
    scene.add(f.group);
    return { f, x, y, z };
  });
  const keys = new Set<string>();
  let stickX = 0,
    stickY = 0,
    last = 0,
    t = 0,
    textAt = -1,
    visit = 0,
    visitEnd = 12,
    nextVisit = 0,
    visitCount = 0,
    playing = '',
    asked = false,
    approached = true,
    frameCount = 0;
  let saying = '';
  const visits = [0, 3, 1, 2, 3, 0, 1, 3, 2];
  let wordsIndex = [0, 0, 0];
  function updateSound() {
    sound.setAttribute('aria-pressed', String(audio.enabled));
    sound.setAttribute('aria-label', audio.enabled ? 'Mute sound' : 'Enable sound');
    sound.querySelector('.nav-label')!.textContent = audio.enabled ? 'Sound on' : 'Sound off';
    sound.querySelector('[data-icon]')!.innerHTML = icon(audio.enabled ? 'sound' : 'muted');
  }
  function buttonLabel(s: string) {
    el('call-label').textContent = s;
    call.title = s;
    call.setAttribute('aria-label', s);
  }
  function say(i: number, s: string) {
    saying = s;
    speaker.textContent = names[i]!;
    speaker.parentElement!.classList.toggle('music', i === 3);
    words.textContent = s;
    textAt = t;
  }
  function closePanels() {
    guide.hidden = true;
    help.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  }
  function greet() {
    approached = true;
    visitEnd = t + (visit === 3 ? 19 : 10);
    if (visit === 3) {
      say(3, 'Fancy a Christmas tune? You pick, I’ll play.');
      buttonLabel('Choose a carol');
      if (asked) {
        closePanels();
        menu.hidden = false;
      }
    } else {
      const index = wordsIndex[visit]!,
        lines = sayings[visit]!;
      say(visit, lines[index % lines.length]!);
      wordsIndex[visit] = index + 1;
    }
  }
  function startVisit(i: number, requested = false) {
    visit = i;
    asked = requested;
    approached = false;
    speech.hidden = true;
    saying = '';
    visitEnd = Infinity;
    buttonLabel(i === 3 ? 'Benny is swimming over…' : 'Call the trumpeter');
  }
  function leave() {
    visit = -1;
    approached = false;
    asked = false;
    speech.hidden = true;
    saying = '';
    menu.hidden = true;
    nextVisit = t + 13 + Math.random() * 7;
    buttonLabel('Call the trumpeter');
  }
  function finishSong() {
    playing = '';
    if (visit === 3) {
      say(3, 'Thanks for listening. Merry Christmas!');
      visitEnd = t + 4;
      buttonLabel('Choose a carol');
    }
  }
  sound.addEventListener('click', async () => {
    if (audio.enabled) {
      audio.mute();
      if (playing) finishSong();
    } else await audio.enable();
    updateSound();
  });
  help.setAttribute('aria-label', 'Controls');
  help.addEventListener('click', () => {
    const show = guide.hidden;
    closePanels();
    guide.hidden = !show;
    help.setAttribute('aria-expanded', String(show));
  });
  document.querySelectorAll('[data-close]').forEach((x) =>
    x.addEventListener('click', () => {
      const wasGuide = !guide.hidden;
      closePanels();
      (wasGuide ? help : call).focus();
    }),
  );
  call.addEventListener('click', () => {
    if (playing) {
      audio.stop();
      finishSong();
      return;
    }
    if (visit === 3 && approached) {
      const show = menu.hidden;
      closePanels();
      menu.hidden = !show;
      if (show) visitEnd = t + 25;
      return;
    }
    if (visit !== 3) startVisit(3, true);
    else asked = true;
    closePanels();
  });
  for (const song of carols) {
    const b = document.createElement('button');
    b.innerHTML = icon('music');
    b.append(song.title);
    el('songs').append(b);
    b.addEventListener('click', async () => {
      menu.hidden = true;
      playing = song.title;
      visitEnd = Infinity;
      say(3, `♫  ${song.title}`);
      buttonLabel('Stop the melody');
      await audio.play(song, finishSong);
      updateSound();
      call.focus();
    });
  }
  function home() {
    pos.set(0, 4.05, 9);
    yaw = 0;
    pitch = -0.105;
    keys.clear();
    closePanels();
    canvas.focus({ preventScroll: true });
  }
  el('return').addEventListener('click', home);
  const movement = [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'KeyQ',
    'KeyE',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ];
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      const target = !guide.hidden ? help : !menu.hidden ? call : canvas;
      closePanels();
      target.focus();
      return;
    }
    if (movement.includes(e.code) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      keys.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    stickX = stickY = 0;
  });
  let pointer: number | null = null,
    px = 0,
    py = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (pointer !== null || e.button !== 0) return;
    closePanels();
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    px = e.clientX;
    py = e.clientY;
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointer !== e.pointerId) return;
    yaw -= (e.clientX - px) * 0.0042;
    pitch -= (e.clientY - py) * 0.0037;
    px = e.clientX;
    py = e.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => {
    pointer = null;
  });
  const pad = el('swim-pad'),
    knob = pad.firstElementChild as HTMLElement;
  let padPointer: number | null = null;
  function steer(e: PointerEvent) {
    const r = pad.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / 30,
      y = (e.clientY - r.top - r.height / 2) / 30,
      l = Math.max(1, Math.hypot(x, y));
    stickX = x / l;
    stickY = -y / l;
    knob.style.transform = `translate(${stickX * 24}px,${-stickY * 24}px)`;
  }
  pad.addEventListener('pointerdown', (e) => {
    if (padPointer !== null) return;
    padPointer = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    steer(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === padPointer) steer(e);
  });
  pad.addEventListener('lostpointercapture', () => {
    padPointer = null;
    stickX = stickY = 0;
    knob.style.transform = '';
  });
  const width = () => canvas.clientWidth,
    height = () => canvas.clientHeight;
  function resize() {
    camera.aspect = width() / height();
    camera.fov = camera.aspect < 0.9 ? 63 : 54;
    camera.updateProjectionMatrix();
    renderer.setSize(width(), height(), false);
  }
  window.addEventListener('resize', resize);
  resize();
  const arrivingDirection = new T.Vector3();
  const dir = (yes: string, no: string) => Number(keys.has(yes)) - Number(keys.has(no));
  function orient(f: T.Group, angle: number, dt: number, speed: number) {
    f.rotation.y +=
      Math.atan2(Math.sin(angle - f.rotation.y), Math.cos(angle - f.rotation.y)) *
      (1 - Math.exp(-dt * speed));
  }
  function frame(now: number) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    frameCount++;
    yaw += dir('ArrowLeft', 'ArrowRight') * dt * 1.35;
    pitch = T.MathUtils.clamp(pitch + dir('ArrowUp', 'ArrowDown') * dt * 0.9, -1.23, 1.23);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.getWorldDirection(forward);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    swim
      .copy(forward)
      .multiplyScalar(dir('KeyW', 'KeyS') + stickY)
      .addScaledVector(right, dir('KeyD', 'KeyA') + stickX);
    swim.y += dir('KeyE', 'KeyQ');
    if (swim.lengthSq() > 1) swim.normalize();
    pos.addScaledVector(swim, dt * 3.25);
    pos.y = T.MathUtils.clamp(pos.y, seabed.floor(pos.x, pos.z) + 0.68, seaLevel - 0.48);
    camera.position.copy(pos);
    camera.position.y += 0.026 * Math.sin(t * 0.66);
    camera.updateMatrixWorld();
    seabed.update(pos, t);
    ambient(pos, t);
    if (visit < 0 && t >= nextVisit) {
      visitCount++;
      startVisit(visits[visitCount % visits.length]!);
    }
    for (let i = 0; i < residents.length; i++) {
      const fish = residents[i]!,
        g = fish.group,
        phase = t * (0.165 + i * 0.017) + i * 1.39;
      if (i === visit) {
        const distance = camera.aspect < 0.9 ? 5.5 : 4.85;
        dest
          .copy(pos)
          .addScaledVector(forward, distance)
          .addScaledVector(right, camera.aspect < 0.9 ? 0.12 : 0.62);
        dest.y = T.MathUtils.clamp(
          dest.y + 0.13 + 0.085 * Math.sin(t * 1.37),
          seabed.floor(dest.x, dest.z) + 0.59,
          seaLevel - 0.5,
        );
        const towards = arrivingDirection.subVectors(dest, g.position);
        const arriving = towards.length();
        if (!approached && arriving < 1.1) greet();
        g.position.lerp(dest, 1 - Math.exp(-dt * (approached ? 1.4 : 1.35)));
        orient(
          g,
          approached || arriving < 2
            ? yaw - 0.43 + 0.075 * Math.sin(t * 0.8)
            : Math.atan2(-towards.z, towards.x),
          dt,
          2.2,
        );
        g.rotation.z = 0.038 * Math.sin(t * 1.5);
      } else {
        const home = homes[i]!,
          x = home[0]! + Math.sin(phase) * 2,
          z = home[2]! + Math.cos(phase) * 1.12;
        // If the diver has traveled, residents patrol a fresh patch of reef near them.
        dest.set(
          Math.abs(pos.x) > 16 ? pos.x + x : x,
          home[1]! + 0.39 * Math.sin(phase * 1.5),
          Math.abs(pos.z - 9) > 16 ? pos.z + z - 9 : z,
        );
        dest.y = Math.max(dest.y, seabed.floor(dest.x, dest.z) + 0.68);
        const dx = dest.x - g.position.x,
          dz = dest.z - g.position.z;
        g.position.lerp(dest, 1 - Math.exp(-dt * 0.52));
        const angle =
          Math.abs(dx) + Math.abs(dz) > 0.13
            ? Math.atan2(-dz, dx)
            : Math.atan2(Math.sin(phase) * 1.12, Math.cos(phase) * 2);
        orient(g, angle, dt, 1.45);
        g.rotation.z = 0.046 * Math.sin(phase * 2);
      }
      fish.animate(t + i * 1.42, i === 3 && !!playing);
    }
    for (let i = 0; i < distant.length; i++) {
      const { f, x, y, z } = distant[i]!,
        a = t * 0.14 + i * 1.81;
      f.group.position.set(x + Math.sin(a) * 2.1, y + 0.22 * Math.sin(a * 1.6), z + Math.cos(a));
      f.group.rotation.y = Math.atan2(Math.sin(a), Math.cos(a) * 2.1);
      f.animate(t + i);
    }
    if (visit >= 0 && approached && saying) {
      const g = residents[visit]!.group;
      projected.copy(g.position);
      projected.y += g.scale.y * 0.78;
      projected.project(camera);
      const w = width(),
        h = height(),
        sx = (projected.x * 0.5 + 0.5) * w,
        sy = (0.5 - projected.y * 0.5) * h;
      speech.hidden =
        projected.z > 1 || projected.z < 0 || sx < 12 || sx > w - 12 || sy < 66 || sy > h - 65;
      if (!speech.hidden) {
        const half = speech.offsetWidth * 0.5;
        speech.style.left = `${T.MathUtils.clamp(sx, half + 8, w - half - 8)}px`;
        speech.style.top = `${Math.max(sy, 76 + speech.offsetHeight)}px`;
      }
      if (!playing && menu.hidden && t > visitEnd && t - textAt > 3) leave();
    }
    if (frameCount % 6 === 1) {
      el('depth').textContent = `${(seaLevel - pos.y).toFixed(1)} m`;
      el('heading').textContent = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
        T.MathUtils.euclideanModulo(Math.round(-yaw / (Math.PI / 4)), 8)
      ]!;
    }
    renderer.render(scene, camera);
  }
  greet();
  buttonLabel('Call the trumpeter');
  renderer.setAnimationLoop(frame);
}
dive();
