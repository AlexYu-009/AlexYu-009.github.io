'use strict';

// Hero: the cross-frequency coupling model of arXiv:2612.15774, three layers.
//   Hidden phases:   dθ_l = ω_l dt + σ_B dB_l,   ω = (0.2, 1, 5) rad/s
//   Nested signals:  Z1 = sin θ1,   Z2 = (1 + tanh Z1) sin θ2,   Z3 = (1 + tanh Z2) sin θ3
//   Recorded:        Y = Z3 + noise
// Each slower signal sets the amplitude of the next faster one. Only Y is observed.
{
  const $ = id => document.getElementById(id);
  const canvas = $('cfc'), ctx = canvas.getContext('2d'), slider = $('noise'), pause = $('pause');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = 2 * Math.PI, omega = [0.2, 1, 5], sigmaB = 0.1;
  const dt = 0.05, span = 40, n = span / dt;   // 40 model seconds on screen
  const speed = 5;                             // model seconds per real second
  let running = !still, visible = true, W = 0, H = 0, last = 0, due = 0;

  const randn = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
  const theta = omega.map(() => TAU * Math.random());
  const z1 = [], z2 = [], z3 = [], xi = [];   // xi: unit noise, scaled by the slider when drawn

  function step() {
    omega.forEach((w, l) => { theta[l] += w * dt + sigmaB * Math.sqrt(dt) * randn(); });
    const a = Math.sin(theta[0]);
    const b = (1 + Math.tanh(a)) * Math.sin(theta[1]);
    const c = (1 + Math.tanh(b)) * Math.sin(theta[2]);
    for (const [list, v] of [[z1, a], [z2, b], [z3, c], [xi, randn()]]) {
      list.push(v);
      if (list.length > n) list.shift();
    }
  }

  function trace(values, mid, scale, colour, width) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    values.forEach((v, i) => ctx.lineTo(i / (n - 1) * W, mid - scale * v));
    ctx.stroke();
  }

  function draw() {
    const sigma = +slider.value;
    const recorded = z3.map((v, i) => v + sigma * xi[i]);
    const envelope = z => z.map(v => 1 + Math.tanh(v));
    const lanes = [
      { name: 'Slow rhythm (hidden)', values: z1, max: 1 },
      { name: 'Middle rhythm (hidden)', values: z2, max: 1.8, env: envelope(z1) },
      { name: 'Fast rhythm (hidden)', values: z3, max: 2, env: envelope(z2) },
      { name: 'Recorded signal', values: recorded, max: 3.4, hot: true }
    ];
    const laneH = H / lanes.length, label = 22;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '600 13.5px "Source Sans 3", "Helvetica Neue", Arial, sans-serif';
    ctx.lineJoin = 'round';
    lanes.forEach((lane, k) => {
      const top = k * laneH, room = laneH - label - 8, mid = top + label + room / 2, scale = room / 2 / lane.max;
      ctx.fillStyle = lane.hot ? '#ffb38a' : '#dbe6f4';
      ctx.fillText(lane.name, 0, top + 14);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, top + label - 2, W, room + 4); ctx.clip();
      if (lane.env) {   // the amplitude set by the slower rhythm above
        trace(lane.env, mid, scale, '#48689a', 1.5);
        trace(lane.env, mid, -scale, '#48689a', 1.5);
      }
      trace(lane.values, mid, scale, lane.hot ? '#ff5f05' : '#9cc3f5', lane.hot ? 1.5 : 2);
      ctx.restore();
    });
  }

  function frame(now) {
    if (running && visible) {
      due += Math.min(0.1, (now - last) / 1000) * speed;
      while (due >= dt) { step(); due -= dt; }
      draw();
    }
    last = now;
    requestAnimationFrame(frame);
  }

  slider.addEventListener('input', () => {
    $('noise-value').textContent = (+slider.value).toFixed(1);
    draw();
  });
  pause.hidden = still;
  pause.addEventListener('click', () => {
    running = !running;
    pause.textContent = running ? 'Pause' : 'Play';
  });

  for (let i = 0; i < n; i++) step();
  const sizer = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * d; canvas.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    draw();
  });
  sizer.observe(canvas);
  const watcher = new IntersectionObserver(e => { visible = e[0].isIntersecting; });
  watcher.observe(canvas);
  document.fonts.ready.then(draw);
  if (!still) requestAnimationFrame(frame);
}

// Research illustrations
{
  const set = (id, d) => document.getElementById(id).setAttribute('d', d);
  const curve = f => Array.from({ length: 321 }, (_, x) => (x ? 'L' : 'M') + x + ' ' + f(x).toFixed(1)).join('');
  const slow = x => Math.sin(2 * Math.PI * x / 160);

  // Fast wave whose amplitude follows the slow wave
  set('w1', curve(x => 58 - 32 * (0.55 + 0.45 * slow(x)) * Math.sin(2 * Math.PI * x / 11)));
  set('w2', curve(x => 118 - 16 * slow(x)));

  // Particles, and the two-peaked density they represent
  const bump = x => 0.95 * Math.exp(-(((x - 115) / 34) ** 2)) + 0.55 * Math.exp(-(((x - 225) / 30) ** 2));
  set('density', curve(x => 108 - 80 * bump(x)));
  let total = 0, dots = '', count = 0;
  for (let x = 0; x <= 320; x++) {
    total += bump(x) / 4;
    while (total > count + 0.5) { dots += `<circle cx="${x}" cy="${124 + (count * 7) % 13}" r="3"/>`; count++; }
  }
  document.getElementById('crowd').innerHTML = dots;

  // Oscillators on a circle: a synchronized cluster, a few that have not joined, and the average of them all
  const cluster = [-10, 0, 10, 19, 28, 38, 48, 58], apart = [118, 171, 232, 290], R = 55;
  const at = (deg, r) => {
    const t = deg * Math.PI / 180;
    return [(160 + r * Math.cos(t)).toFixed(1), (75 - r * Math.sin(t)).toFixed(1)];
  };
  const dot = (deg, faint) => `<circle cx="${at(deg, R)[0]}" cy="${at(deg, R)[1]}" r="4.5"${faint ? ' opacity=".5"' : ''}/>`;
  document.getElementById('osc').innerHTML = cluster.map(d => dot(d)).join('') + apart.map(d => dot(d, true)).join('');
  set('mean', 'M160 75 L' + at(24, 0.62 * R).join(' '));
}
