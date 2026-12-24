// A small hand-written 3D farm on a 2D canvas: no libraries, so it stays light on phones.
export function farm3d(canvas, { still = false } = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, yaw = 0.45, drag = null, stage = 0, raf = 0, seen = true, start = null;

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

  // Rounded, lit shapes. Each is queued with its depth and painted far to near.
  let items = [];
  const scale = (tz) => Math.min(w * 1.65, h * 1.9) / (tz + cam.dist);
  // A tapered capsule from a (radius ra) to b (radius rb): muscle, leg, horn or torso.
  const limb = (a, b, ra, rb, color, bias = 0) => {
    const p = project(a), q = project(b), r1 = ra * scale(p[2]), r2 = rb * scale(q[2]);
    items.push({ depth: (p[2] + q[2]) / 2 + bias, draw: () => {
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      ctx.beginPath();
      if (len <= Math.abs(r1 - r2)) ctx.arc(...(r1 > r2 ? [p[0], p[1], r1] : [q[0], q[1], r2]), 0, 7);
      else {
        const off = Math.acos((r1 - r2) / len);
        ctx.arc(p[0], p[1], r1, ang + off, ang - off + Math.PI * 2);
        ctx.arc(q[0], q[1], r2, ang - off, ang + off);
      }
      // Light comes from above: shade across the shape, bright on its upper side.
      let nx = len ? -dy / len : 0, ny = len ? dx / len : 1;
      if (ny < 0 || len < r1) { nx = -nx; ny = -ny; }
      if (len < Math.max(r1, r2)) { nx = 0; ny = 1; }
      const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, r = Math.max(r1, r2);
      const g = ctx.createLinearGradient(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r);
      g.addColorStop(0, shade(color, 1.1)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, 0.6));
      ctx.fillStyle = g; ctx.fill();
    } });
  };
  const ball = (c, r, color, bias) => limb(c, c, r, r, color, bias);
  const shadow = (x, z, rx, rz) => {
    const pts = Array.from({ length: 16 }, (_, i) => project([x + Math.cos(i / 16 * 6.283) * rx, 0.02, z + Math.sin(i / 16 * 6.283) * rz]));
    poly(pts, 'rgba(30,15,5,0.25)');
  };

  // A two-part leg: the foot lifts and swings forward, and the joint bends.
  const leg = (hx, hy, z, phase, bend, upper, lower, radius, color, hoof) => {
    const lift = Math.max(0, Math.cos(phase));
    const foot = [hx + Math.sin(phase) * 0.32, 0.08 + lift * 0.18, z];
    const dx = foot[0] - hx, dy = foot[1] - hy, d = Math.min(Math.hypot(dx, dy), upper + lower - 0.001);
    const k = Math.atan2(dy, dx) + bend * Math.acos((upper * upper + d * d - lower * lower) / (2 * upper * d));
    const knee = [hx + Math.cos(k) * upper, hy + Math.sin(k) * upper, z];
    limb([hx, hy, z], knee, radius * 1.7, radius, color);
    limb(knee, foot, radius, radius * 0.7, color);
    ball([foot[0] + 0.03, foot[1], z], radius * 0.95, hoof, -0.02);
  };

  const cow = (z, t, coat, dark) => {
    const g = t * 3.2, y = Math.abs(Math.sin(g)) * 0.035, nod = Math.sin(g * 2) * 0.05;
    shadow(1.65, z, 1.35, 0.42);
    leg(2.15, 1.05 + y, z - 0.24, g, -1, 0.55, 0.55, 0.09, dark, '#2a201a');
    leg(2.15, 1.05 + y, z + 0.24, g + Math.PI, -1, 0.55, 0.55, 0.09, coat, '#2a201a');
    leg(0.95, 1.1 + y, z - 0.25, g + Math.PI * 1.5, 1, 0.58, 0.58, 0.1, dark, '#2a201a');
    leg(0.95, 1.1 + y, z + 0.25, g + Math.PI * 0.5, 1, 0.58, 0.58, 0.1, coat, '#2a201a');
    limb([0.95, 1.3 + y, z], [2.05, 1.3 + y, z], 0.42, 0.47, coat);             // barrel
    ball([1.0, 1.38 + y, z], 0.39, coat);                                        // rump
    ball([1.92, 1.7 + y, z], 0.27, coat, -0.03);                                 // zebu hump
    limb([2.2, 1.45 + y, z], [2.68, 1.78 + y + nod, z], 0.3, 0.18, coat, -0.04); // neck
    limb([2.3, 1.2 + y, z], [2.6, 1.55 + y + nod, z], 0.16, 0.08, dark);         // dewlap
    limb([2.68, 1.82 + y + nod, z], [3.08, 1.5 + y + nod, z], 0.2, 0.12, coat, -0.08); // head
    ball([3.11, 1.47 + y + nod, z], 0.115, '#5a4a42', -0.1);
    for (const side of [-1, 1]) {
      const hz = z + side * 0.13;
      limb([2.68, 1.98 + y + nod, hz], [2.63, 2.25 + y + nod, hz + side * 0.13], 0.06, 0.04, '#cdbfa0', -0.1);
      limb([2.63, 2.25 + y + nod, hz + side * 0.13], [2.74, 2.48 + y + nod, hz + side * 0.09], 0.04, 0.012, '#8d7b5e', -0.11);
      limb([2.62, 1.84 + y + nod, hz], [2.48, 1.74 + y + nod, z + side * 0.42], 0.08, 0.025, dark, -0.09);
      ball([2.86, 1.79 + y + nod, z + side * 0.17], 0.033, '#140d0a', -0.25);
    }
    const sway = Math.sin(t * 2.2) * 0.18;
    limb([0.68, 1.55 + y, z], [0.45, 1.0 + y, z + sway * 0.5], 0.065, 0.035, dark);
    limb([0.45, 1.0 + y, z + sway * 0.5], [0.45, 0.55, z + sway], 0.035, 0.03, dark);
    limb([0.45, 0.62, z + sway], [0.44, 0.35, z + sway], 0.08, 0.02, '#3a2a20');
  };

  // A flat piece of cloth: smoother than capsules for a veshti's straight folds and border.
  const cloth = (points, color, bias = 0) => {
    const p = points.map(project);
    items.push({ depth: p.reduce((s, q) => s + q[2], 0) / p.length + bias, draw: () => {
      const xs = p.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs);
      const g = ctx.createLinearGradient(lo, 0, hi, 0);
      [0.78, 1.02, 0.88, 1.05, 0.82].forEach((k, i) => g.addColorStop(i / 4, shade(color, k))); // folds
      poly(p, g);
    } });
  };

  const farmer = (t) => {
    const g = t * 3.2, y = Math.abs(Math.sin(g)) * 0.03, skin = '#8d5a3b', swing = Math.sin(g) * 0.12;
    shadow(-2.1, 0, 0.55, 0.38);
    for (const side of [-1, 1]) leg(-2.2, 1.12 + y, side * 0.13, g + (side > 0 ? 0 : Math.PI), 1, 0.55, 0.55, 0.075, skin, '#4a3022');
    // White veshti tied at the waist, knee length, with a green and gold border.
    const waist = 1.3 + y, hem = 0.55 + y, L = -2.2, a = L - 0.3 - swing, b = L + 0.32 + swing;
    for (const side of [-1, 1]) {
      cloth([[L - 0.19, waist, side * 0.24], [L + 0.19, waist, side * 0.24], [b, hem, side * 0.3], [a, hem, side * 0.3]], '#f3efe2', -0.3);
      cloth([[a + 0.01, hem + 0.1, side * 0.305], [b - 0.01, hem + 0.1, side * 0.305], [b, hem + 0.03, side * 0.31], [a, hem + 0.03, side * 0.31]], '#1f7a4a', -0.45);
      cloth([[a, hem + 0.03, side * 0.31], [b, hem + 0.03, side * 0.31], [b, hem, side * 0.31], [a, hem, side * 0.31]], '#d9a62e', -0.46);
    }
    cloth([[L - 0.19, waist, -0.24], [L - 0.19, waist, 0.24], [a, hem, 0.3], [a, hem, -0.3]], '#e9e4d6', -0.28);
    cloth([[L + 0.19, waist, -0.24], [L + 0.19, waist, 0.24], [b, hem, 0.3], [b, hem, -0.3]], '#f7f3e8', -0.28);
    limb([-2.2, waist - 0.02, -0.1], [-2.2, waist - 0.02, 0.1], 0.2, 0.2, '#e4dfce', -0.36); // waist knot
    limb([-2.17, 1.38 + y, 0], [-2.03, 1.8 + y, 0], 0.2, 0.26, '#c9893f', -0.42);          // ochre shirt
    limb([-1.99, 1.95 + y, 0], [-1.97, 2.05 + y, 0], 0.08, 0.08, skin, -0.44);
    ball([-1.94, 2.2 + y, 0], 0.18, skin, -0.47);
    ball([-2.0, 2.24 + y, 0], 0.17, '#1c1410', -0.46);
    limb([-1.86, 2.13 + y, -0.07], [-1.86, 2.13 + y, 0.07], 0.035, 0.035, '#22140e', -0.62); // moustache
    // Red turban: a wrapped band, a crown and a loose tail.
    limb([-2.1, 2.34 + y, 0], [-1.84, 2.37 + y, 0], 0.12, 0.11, '#c8362c', -0.66);
    ball([-1.99, 2.45 + y, 0], 0.12, '#d9443a', -0.65);
    limb([-2.12, 2.34 + y, 0], [-2.3, 2.1 + y + swing * 0.3, 0], 0.07, 0.03, '#b32f27', -0.5);
    for (const side of [-1, 1]) {
      const elbow = [-1.82, 1.42 + y, side * 0.36];
      limb([-2.02, 1.78 + y, side * 0.25], elbow, 0.11, 0.075, '#c9893f', -0.5);
      limb(elbow, [-1.55, 1.22 + y, side * 0.07], 0.065, 0.048, skin, -0.5);
    }
    // Green cotton thundu: round the neck, both ends hanging down the chest.
    limb([-2.07, 1.93 + y, -0.14], [-2.07, 1.93 + y, 0.14], 0.055, 0.055, '#2f8f5b', -0.6);
    for (const side of [-1, 1]) limb([-1.98, 1.9 + y, side * 0.14], [-1.86, 1.47 + y, side * 0.13], 0.05, 0.055, '#2f8f5b', -0.62);
  };

  const tree = (x, y, r) => {
    ctx.fillStyle = '#5b4027'; ctx.fillRect(x - r * 0.08, y - r * 0.9, r * 0.16, r * 0.9);
    for (const [dx, dy, k, c] of [[-0.5, -1, 0.55, '#3f6b32'], [0.45, -1.05, 0.6, '#47763a'], [0, -1.45, 0.7, '#568a44'], [-0.1, -1, 0.6, '#40702f']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, k * r, 0, 7); ctx.fill();
    }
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
    const sun = ctx.createRadialGradient(w * 0.82, h * 0.14, 2, w * 0.82, h * 0.14, w * 0.25);
    sun.addColorStop(0, 'rgba(255,250,220,1)'); sun.addColorStop(0.12, 'rgba(255,232,150,0.9)'); sun.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
    const horizon = h * 0.34;
    ctx.fillStyle = '#8fa9a0'; ctx.beginPath(); ctx.moveTo(0, horizon);
    for (let x = 0; x <= w + 20; x += 20) ctx.lineTo(x, horizon - h * 0.04 - Math.sin(x / 90 + yaw) * h * 0.025);
    ctx.lineTo(w, horizon); ctx.fill();
    const land = ctx.createLinearGradient(0, horizon, 0, h);
    land.addColorStop(0, '#7f9a55'); land.addColorStop(1, '#4f6b2c');
    ctx.fillStyle = land; ctx.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 16; i++) tree(((i * 97 + yaw * 120) % (w + 120) + w + 120) % (w + 120) - 60, horizon + 6 + (i % 3) * 3, h * (0.018 + (i % 4) * 0.006));

    const soil = ['#7d4f30', '#6f482d', '#94723c'][stage];
    poly([[-9, 0, -6], [9, 0, -6], [9, 0, 6], [-9, 0, 6]].map(project), soil);
    for (let z = -5.8; z <= 5.4; z += 0.8) {
      poly([[-9, 0.01, z], [9, 0.01, z], [9, 0.01, z + 0.32], [-9, 0.01, z + 0.32]].map(project), shade(soil, 0.74));
      poly([[-9, 0.01, z + 0.32], [9, 0.01, z + 0.32], [9, 0.01, z + 0.42], [-9, 0.01, z + 0.42]].map(project), shade(soil, 1.14));
    }

    items = [];
    const flow = (t * 0.55) % 1; // the field slides back as the team walks
    for (let i = 0; i < 520; i++) { // clods of earth
      const x = ((i * 7.31 - flow) % 17 + 17) % 17 - 8.5, z = (i * 3.77) % 11.6 - 5.8;
      ball([x, 0.02, z], 0.025 + (i % 5) * 0.009, ['#6b4128', '#85583a', '#9a6a45', '#5c3822'][i % 4], 4);
    }
    if (stage) for (let x = -8; x < 8; x += 1) for (const z of [-4.6, -3.4, -2.2, 2.2, 3.4, 4.6]) {
      const px = x + 1 - flow, tall = stage === 1 ? 0.5 : 0.95, sway = Math.sin(t * 1.8 + x * 2 + z) * 0.07;
      for (const k of [-2, -1, 0, 1, 2]) {
        const tip = [px + k * 0.11 + sway, tall - Math.abs(k) * 0.08, z + (k % 2) * 0.1];
        limb([px, 0, z], tip, 0.028, 0.006, stage === 1 ? '#4c9a36' : '#b8902f');
        if (stage === 2 && Math.abs(k) < 2) limb(tip, [tip[0] + 0.08 + sway, tip[1] - 0.14, tip[2]], 0.055, 0.025, '#e0b446', -0.01);
      }
    }
    cow(-0.62, t, '#e8e2d5', '#bdb3a3');
    cow(0.62, t + 0.45, '#9c603a', '#73442a');
    limb([2.3, 1.82, -1.0], [2.3, 1.82, 1.0], 0.075, 0.075, '#6b4524', -0.2);   // yoke
    limb([2.3, 1.76, 0], [-0.9, 0.55, 0], 0.06, 0.07, '#6b4524');               // plough beam
    limb([-0.9, 0.55, 0], [-1.55, 1.24, 0], 0.055, 0.045, '#7a5230');           // handle
    limb([-0.85, 0.6, 0], [-0.55, 0.06, 0], 0.11, 0.025, '#4d4f52');            // blade
    farmer(t);
    items.sort((m, n) => n.depth - m.depth).forEach((i) => i.draw());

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
