// ====== PENGATURAN ======
const LAMA_KEMBANG_API = 12; // detik tembakan kembang api
const LAMA_UCAPAN = 4;       // detik ucapan tampil sebelum video
const LAMA_VIDEO = 30;       // detik video diputar
const FADE_MUSIK_1 = 3;      // detik terakhir musik 1 mengecil perlahan
// ========================

const COLORS = ["#ff2d55", "#ff9500", "#ffe600", "#39ff6a", "#00e5ff", "#3d7bff", "#b44dff", "#ff4dd2", "#ffffff"];

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const sky = $("sky");
const ctx = sky.getContext("2d");
const snowCtx = $("snow").getContext("2d");
const music1 = $("music1");
const music2 = $("music2");
const music3 = $("music3");
const video = $("video");
const numberEl = $("number");

let width, height;
let rockets = [];
let sparks = [];
let flakes = [];
let flashes = [];
let running = false;
let finished = false;
let lastTime = 0;

const random = (min, max) => min + Math.random() * (max - min);
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = stage.clientWidth;
  height = stage.clientHeight;

  [sky, $("snow")].forEach((c) => {
    c.width = width * ratio;
    c.height = height * ratio;
    c.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
  });

  flakes = Array.from({ length: 90 }, () => newFlake(random(0, height)));
}

/* ---------- Kembang api ---------- */
function launch(x, targetY, duration) {
  rockets.push({
    startX: x + width * random(-0.08, 0.08), startY: height * 0.95,
    x, targetY, duration, age: 0, px: null, py: null
  });
}

function addSpark(x, y, vx, vy, color, options = {}) {
  sparks.push({
    x, y, vx, vy, color,
    color2: options.color2 || null, // warna berubah di tengah jalan
    life: 1,
    decay: options.decay || random(0.009, 0.015),
    size: options.size || 2,
    gravity: options.gravity || 0.035,
    drag: options.drag || 0.955,
    glitter: options.glitter || false
  });
}

// Arah ledakan berbentuk bola (3 dimensi), seperti kembang api asli
function sphere(x, y, count, power, color, options) {
  for (let i = 0; i < count; i++) {
    const angle = random(0, Math.PI * 2);
    const z = random(-1, 1);
    const r = Math.sqrt(1 - z * z) * power * random(0.92, 1.05);
    addSpark(x, y, Math.cos(angle) * r, Math.sin(angle) * r, color, options);
  }
}

function explode(x, y) {
  const type = Math.floor(random(0, 5));
  const color = pick();
  const second = pick();
  const power = width * random(0.013, 0.02);
  flashes.push({ x, y, color, life: 1 });

  if (type === 0) {        // Peony: bola yang berganti warna
    sphere(x, y, 160, power, color, { color2: second });
    sphere(x, y, 50, power * 0.45, "#ffffff", { decay: 0.02 });
  } else if (type === 1) { // Krisan: ekor panjang berkilau
    sphere(x, y, 170, power * 1.1, color, { decay: 0.008, glitter: true });
  } else if (type === 2) { // Willow: emas menjuntai
    sphere(x, y, 140, power * 0.8, "#ffc04d",
      { decay: 0.006, gravity: 0.045, drag: 0.95, glitter: true, size: 1.6 });
  } else if (type === 3) { // Cincin miring dengan inti
    const tilt = random(0, Math.PI);
    for (let i = 0; i < 70; i++) {
      const a = i / 70 * Math.PI * 2;
      const px = Math.cos(a) * power, py = Math.sin(a) * power * 0.4;
      addSpark(x, y, px * Math.cos(tilt) - py * Math.sin(tilt),
        px * Math.sin(tilt) + py * Math.cos(tilt), color, { size: 2.6 });
    }
    sphere(x, y, 50, power * 0.4, second);
  } else {                 // Palem: lengan tebal yang meretih
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + random(-0.2, 0.2);
      for (let k = 0; k < 6; k++) {
        const p = power * (0.55 + k * 0.1);
        addSpark(x, y, Math.cos(a) * p, Math.sin(a) * p, color,
          { size: 3, color2: "#fff2c4", glitter: true });
      }
    }
  }
}

/* ---------- Butiran salju berbentuk kristal ---------- */
const flakeImages = [0, 1, 2].map((type) => {
  const image = document.createElement("canvas");
  image.width = image.height = 48;
  const c = image.getContext("2d");
  c.translate(24, 24);
  c.strokeStyle = "#fff";
  c.lineWidth = 2.5;
  c.lineCap = "round";
  const line = (x1, y1, x2, y2) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  for (let i = 0; i < 6; i++) {
    line(0, 0, 0, -21);
    if (type === 0) { line(0, -11, -6, -17); line(0, -11, 6, -17); }
    if (type === 1) { line(0, -7, -7, -12); line(0, -7, 7, -12); line(0, -15, -4, -19); line(0, -15, 4, -19); }
    if (type === 2) { line(0, -9, 8, -14); line(0, -17, -5, -21); line(0, -17, 5, -21); }
    c.rotate(Math.PI / 3);
  }
  return image;
});

function newFlake(y) {
  return {
    x: random(0, width), y,
    size: random(5, 12), speed: random(0.4, 1.1),
    phase: random(0, 6.29), angle: random(0, 6.29), spin: random(-0.02, 0.02),
    image: flakeImages[Math.floor(random(0, 3))]
  };
}

function drawSnow(step) {
  snowCtx.clearRect(0, 0, width, height);
  flakes.forEach((f, i) => {
    f.phase += 0.02 * step;
    f.angle += f.spin * step;
    f.y += f.speed * step;
    f.x += Math.sin(f.phase) * 0.35 * step;
    if (f.y > height + 10) flakes[i] = newFlake(-10);
    snowCtx.save();
    snowCtx.translate(f.x, f.y);
    snowCtx.rotate(f.angle);
    snowCtx.globalAlpha = 0.55 + f.size / 30;
    snowCtx.drawImage(f.image, -f.size / 2, -f.size / 2, f.size, f.size);
    snowCtx.restore();
  });
}

/* ---------- Fade out musik 1 ---------- */
function updateMusic1Fade() {
  if (FADE_MUSIK_1 <= 0 || music1.paused || music1.ended || !Number.isFinite(music1.duration) || music1.duration <= 0) {
    return;
  }
  const fadeDuration = Math.min(FADE_MUSIK_1, music1.duration);
  const remaining = music1.duration - music1.currentTime;
  if (remaining <= fadeDuration) {
    music1.volume = Math.max(0, Math.min(1, remaining / fadeDuration));
  } else if (music1.volume !== 1) {
    music1.volume = 1;
  }
}

/* ---------- Animasi utama ---------- */
function circle(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function line(x1, y1, x2, y2, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function animate(time) {
  requestAnimationFrame(animate);
  const step = Math.min((time - lastTime) / 16.67, 3) || 1;
  lastTime = time;

  // Ekor cahaya memudar sedikit demi sedikit
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.8, step)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter"; // cahaya bertumpuk makin terang
  ctx.lineCap = "round";

  // Kilatan cahaya saat meledak
  flashes = flashes.filter((f) => {
    const radius = width * 0.35;
    const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, radius);
    glow.addColorStop(0, f.color);
    glow.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.16 * f.life;
    circle(f.x, f.y, radius, glow);
    ctx.globalAlpha = 1;
    f.life -= 0.09 * step;
    return f.life > 0;
  });

  rockets = rockets.filter((r) => {
    r.age += step / 60;
    const t = Math.min(r.age / r.duration, 1);
    const x = r.startX + (r.x - r.startX) * t + Math.sin(r.age * 25) * 1.2;
    const y = r.startY + (r.targetY - r.startY) * (1 - (1 - t) * (1 - t));
    line(r.px ?? x, r.py ?? y, x, y, 2.5, "#ffd9a0");
    // percikan kecil yang jatuh dari roket
    if (Math.random() < 0.5) {
      addSpark(x, y, random(-0.5, 0.5), random(0.2, 1.2), "#ffb45c", { size: 1.2, decay: 0.05 });
    }
    r.px = x;
    r.py = y;
    if (t < 1) return true;
    explode(x, y);
    return false;
  });

  sparks = sparks.filter((s) => {
    const drag = Math.pow(s.drag, step);
    s.vx *= drag;
    s.vy = s.vy * drag + s.gravity * step;
    const oldX = s.x, oldY = s.y;
    s.x += s.vx * step;
    s.y += s.vy * step;
    s.life -= s.decay * step;
    if (s.life <= 0) return false;

    // berkelap-kelip menjelang padam
    if (s.glitter && s.life < 0.45 && Math.random() < 0.45) {
      if (Math.random() < 0.15) circle(s.x, s.y, s.size, "#fff");
      return true;
    }
    const color = s.color2 && s.life < 0.55 ? s.color2 : s.color;
    ctx.globalAlpha = Math.min(s.life * 1.5, 1);
    line(oldX, oldY, s.x, s.y, s.size * 2.6 * s.life + 0.6, color);
    if (s.life > 0.8) circle(s.x, s.y, s.size * 0.7, "#fff"); // inti panas
    ctx.globalAlpha = 1;
    return true;
  });

  updateMusic1Fade();
  drawSnow(step);
}

/* ---------- Alur acara ---------- */
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === id));
}

async function start() {
  if (running) return;
  running = true;
  finished = false;

  // Hentikan musik 3 (saat diputar ulang), lalu mulai musik 1 sampai habis (tanpa diulang)
  music3.pause();
  music1.loop = false;
  music1.volume = 1;
  music1.currentTime = 0;
  music1.play().catch(() => console.log("File musik1.mp3 belum ada"));

  // HP butuh ketukan untuk mengizinkan musik 2 dan 3 diputar nanti
  [music2, music3].forEach((music) => {
    music.muted = true;
    music.play()
      .then(() => { music.pause(); music.muted = false; })
      .catch(() => { music.muted = false; });
  });

  // 1. Hitung mundur 10 ke 1, jeda 1 detik
  showScreen("countdown");
  for (let n = 10; n >= 1; n--) {
    numberEl.textContent = n;
    numberEl.classList.remove("pop");
    void numberEl.offsetWidth; // ulangi animasi
    numberEl.classList.add("pop");
    await wait(1);
  }

  // 2. Kembang api langsung jalan tanpa jeda; musik 2 ditumpuk dengan sisa musik 1
  music2.muted = false;
  music2.currentTime = 0;
  music2.play().catch(() => console.log("File musik2.mp3 belum ada"));
  showScreen(null);
  const end = Date.now() + LAMA_KEMBANG_API * 1000;
  while (Date.now() < end) {
    const total = Math.random() < 0.3 ? 4 : 2;
    for (let i = 0; i < total; i++) {
      launch(width * random(0.12, 0.88), height * random(0.12, 0.55), random(0.6, 1));
    }
    await wait(random(0.25, 0.45));
  }
  while (rockets.length || sparks.length) await wait(0.2);

  await wait(0.6);
  ctx.clearRect(0, 0, width, height); // bersihkan sisa cahaya tipis

  // 3. Ucapan (tanpa musik 2; jika musik 1 belum habis akan lanjut sampai selesai sendiri)
  music2.pause();
  showScreen("greeting");
  await wait(LAMA_UCAPAN);

  // 4. Musik 3 dan video samar diputar
  music3.muted = false;
  music3.currentTime = 0;
  music3.play().catch(() => console.log("File musik3.mp3 belum ada"));
  showScreen(null);

  video.muted = true; // suara video selalu mati
  video.currentTime = 0;
  video.play()
    .then(() => video.classList.add("show"))
    .catch(() => console.log("File video.mp4 belum ada atau tidak bisa diputar"));

  await wait(LAMA_VIDEO);
  video.classList.remove("show");
  await wait(2);
  video.pause();

  // 5. Penutup
  showScreen("thanks");
  running = false;
  await wait(4);
  finished = !running;
}

$("startBtn").addEventListener("click", start);
// Ketuk layar penutup untuk memutar ulang
$("thanks").addEventListener("click", () => finished && start());
window.addEventListener("resize", resize);

resize();
requestAnimationFrame(animate);