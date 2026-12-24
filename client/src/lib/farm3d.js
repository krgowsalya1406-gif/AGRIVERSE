// A small hand-written 3D farm on a 2D canvas: no libraries, so it stays light on phones.
export function farm3d(canvas, { still = false } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, yaw = 0.75, drag = null, stage = 0, raf = 0, seen = true, start = null;

  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };

  let cam = { c: 1, s: 0, dist: 16 };
  const project = ([x, y, z]) => {
    const rx = x * cam.c - z * cam.s, rz = x * cam.s + z * cam.c;
    const tilt = 0.36, ty = (y - 1) * Math.cos(tilt) + rz * Math.sin(tilt), tz = rz * Math.cos(tilt) - (y - 1) * Math.sin(tilt);
    const f = Math.min(w * 1.65, h * 1.9) / (tz + cam.dist);
    return [w / 2 + rx * f, h * 0.6 - ty * f, tz];
  };
  const shade = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(',')})`;
  const poly = (pts, fill) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = fill; ctx.stroke();
  };

  // A box of size [sx,sy,sz] centred on (x,y,z), optionally swung about its top by `a` (for legs).
  const FACES = [[[0, 1, 3, 2], 0.72], [[4, 6, 7, 5], 0.72], [[0, 4, 5, 1], 0.55], [[2, 3, 7, 6], 1.08], [[0, 2, 6, 4], 0.86], [[1, 5, 7, 3], 0.86]];
  let faces = [];
  const box = (x, y, z, sx, sy, sz, color, a = 0) => {
    const v = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      const dx = i * sx / 2, dy = j * sy / 2 - sy / 2;
      v.push(project([x + dx * Math.cos(a) - dy * Math.sin(a), y + sy / 2 + dx * Math.sin(a) + dy * Math.cos(a), z + k * sz / 2]));
    }
    for (const [ids, light] of FACES) {
      const p = ids.map((n) => v[n]);
      faces.push({ p, fill: shade(color, light), depth: p.reduce((s, q) => s + q[2], 0) / 4 });
    }
  };

  const cow = (z, t, coat) => {
    const bob = Math.abs(Math.sin(t * 3)) * 0.05, step = Math.sin(t * 3) * 0.38;
    for (const [lx, lz, sign] of [[0.55, -0.22, 1], [0.55, 0.22, -1], [-0.55, -0.22, -1], [-0.55, 0.22, 1]]) box(1.6 + lx, 0.45, z + lz, 0.2, 0.9, 0.2, coat[1], step * sign);
    box(1.6, 1.25 + bob, z, 1.7, 0.75, 0.72, coat[0]);
    box(1.25, 1.75 + bob, z, 0.45, 0.28, 0.5, coat[0]);           // hump
    box(2.6, 1.55 + bob, z, 0.55, 0.55, 0.46, coat[0]);           // head
    box(2.94, 1.42 + bob, z, 0.2, 0.3, 0.34, '#4a3b32');          // muzzle
    for (const side of [-1, 1]) {
      box(2.55, 2.0 + bob, z + side * 0.2, 0.09, 0.45, 0.09, '#d98c2b'); // painted horns
      box(2.45, 1.66 + bob, z + side * 0.32, 0.14, 0.12, 0.22, coat[1]);
    }
    box(0.66, 1.0 + bob, z, 0.08, 0.85, 0.08, coat[1], Math.sin(t * 2) * 0.25); // tail
  };

  const farmer = (t) => {
    const step = Math.sin(t * 3) * 0.4;
    box(-2.15, 0.45, -0.14, 0.2, 0.9, 0.18, '#7a4a2b', step);
    box(-2.15, 0.45, 0.14, 0.2, 0.9, 0.18, '#7a4a2b', -step);
    box(-2.15, 0.92, 0, 0.4, 0.3, 0.52, '#f2efe4');               // veshti
    box(-2.1, 1.38, 0, 0.36, 0.68, 0.5, '#2f7fc1');
    box(-2.05, 1.9, 0, 0.32, 0.34, 0.32, '#8a5632');
    box(-2.05, 2.14, 0, 0.44, 0.18, 0.44, '#e0483b');             // head cloth
    for (const side of [-1, 1]) box(-1.82, 1.3, side * 0.3, 0.13, 0.66, 0.13, '#8a5632', 1.0);
  };

  const frame = (now) => {
    raf = 0;
    start ??= now;
    const t = still ? 0 : (now - start) / 1000;
    const intro = still ? 1 : 1 - Math.pow(1 - Math.min(t / 2.6, 1), 3);
    const a = yaw + (1 - intro) * 2.2;
    cam = { c: Math.cos(a), s: Math.sin(a), dist: 15 + (1 - intro) * 22 };
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    const [top, low] = [['#7fc4ee', '#fde9bd'], ['#5fb0ea', '#dff2ff'], ['#f2a65a', '#ffe7b0']][stage];
    sky.addColorStop(0, top); sky.addColorStop(0.7, low); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd45c'; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, Math.min(w, h) * 0.06, 0, 7); ctx.fill();

    const soil = ['#8a5a35', '#7c5233', '#a9813f'][stage];
    poly([[-9, 0, -7], [9, 0, -7], [9, 0, 7], [-9, 0, 7]].map(project), soil);
    for (let z = -6; z <= 6; z += 1.2) poly([[-9, 0.01, z], [9, 0.01, z], [9, 0.01, z + 0.45], [-9, 0.01, z + 0.45]].map(project), shade(soil, 0.78));

    faces = [];
    const flow = (t * 0.9) % 1.5; // the field slides back as the team walks
    for (let x = -8; x < 8; x += 1.5) for (const z of [-4.8, -3, 3, 4.8]) {
      const px = x + 1.5 - flow;
      if (stage === 0) box(px, 0.1, z, 0.35, 0.2, 0.35, '#6e4628');
      else {
        const tall = stage === 1 ? 0.65 : 1.05, sway = Math.sin(t * 2 + x + z) * 0.08;
        box(px, tall / 2, z, 0.14, tall, 0.14, stage === 1 ? '#3f9b3a' : '#c99a2e', sway);
        box(px - sway * tall, tall + 0.08, z, 0.38, 0.22, 0.38, stage === 1 ? '#62bd4b' : '#f0c34a');
      }
    }
    cow(-0.62, t, ['#f4f0e6', '#cfc6b4']);
    cow(0.62, t + 0.5, ['#b9774a', '#8c5432']);
    box(2.2, 1.78, 0, 0.18, 0.16, 1.9, '#5b3a1e');                // yoke
    box(0.3, 1.0, 0, 3.6, 0.1, 0.1, '#5b3a1e', 0.23);             // plough beam
    box(-1.5, 0.75, 0, 0.14, 1.1, 0.14, '#5b3a1e', 0.3);          // handle
    box(-1.35, 0.14, 0, 0.6, 0.18, 0.2, '#4b4b4b', -0.25);        // blade
    farmer(t);
    faces.sort((m, n) => n.depth - m.depth).forEach((f) => poly(f.p, f.fill));

    if (intro < 1) { // opening title
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - intro) * 6);
      ctx.translate(w / 2, h * (0.12 + 0.2 * intro));
      ctx.font = `800 ${Math.min(w * 0.13, 84)}px system-ui, sans-serif`; ctx.textAlign = 'center';
      for (let d = 10; d >= 0; d--) { ctx.fillStyle = d ? '#14532d' : '#ffffff'; ctx.fillText('AGRIVERSE', d * 0.8, d * 0.8); }
      ctx.restore();
    }
    if (!still && seen) raf = requestAnimationFrame(frame);
  };
  const paint = () => { if (!raf) raf = requestAnimationFrame(frame); };

  canvas.style.touchAction = 'pan-y'; // vertical swipes still scroll the page
  canvas.onpointerdown = (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (drag === null) return; yaw += (e.clientX - drag) * 0.01; drag = e.clientX; paint(); };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };

  const onResize = () => { size(); paint(); };
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) paint(); });
  window.addEventListener('resize', onResize); io.observe(canvas); size(); paint();

  return {
    setStage: (n) => { stage = n; paint(); },
    stop: () => { seen = false; cancelAnimationFrame(raf); raf = 0; io.disconnect(); window.removeEventListener('resize', onResize); },
  };
}
