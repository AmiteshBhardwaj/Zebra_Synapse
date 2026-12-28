// A point-sprite renderer for the helix. Each bead is projected in 3D and
// depth-sorted. Pre-render the glass highlights once, including focus levels,
// so the same scene works on low-power devices and without a WebGL context.
type Color = [string, string, string, string];
const glass: Color[] = [
  ["#95eaff", "#2685ff", "#0634c7", "#051c98"],
  ["#d6faff", "#7adbff", "#2986ff", "#1252cf"],
  ["#e7fdff", "#b5eaff", "#69b1ff", "#3b79de"],
  ["#ffffff", "#e9fcff", "#c1e6ff", "#70a4f3"],
  ["#c7e3ff", "#739dff", "#3555f5", "#2734be"],
];

function glassBead([shine, light, color, shadow]: Color) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 160;
  const ctx = sprite.getContext("2d")!;
  ctx.translate(80, 80);
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, 2 * Math.PI);
  ctx.clip();
  const gradient = ctx.createRadialGradient(11, 28, 1, 0, 0, 64);
  [shine, light, color, shadow, color, light].forEach((c, i) =>
    gradient.addColorStop([0, .28, .63, .87, .967, 1][i], c));
  ctx.fillStyle = gradient;
  ctx.fillRect(-65, -65, 130, 130);
  const rim = ctx.createLinearGradient(0, -64, 0, 64);
  rim.addColorStop(0, "white");
  rim.addColorStop(.21, light);
  rim.addColorStop(.58, color + "40");
  rim.addColorStop(.86, "#fff0");
  rim.addColorStop(1, "#fff8");
  ctx.fillStyle = rim;
  ctx.fillRect(-65, -65, 130, 130);
  // Curved reflections of two soft boxes and the caustic on the lower rim.
  function lightbox(x: number, y: number, w: number, h: number, a: number, fill: string) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, a, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  lightbox(-21, -38, 24, 10, -.45, "#ffffffde");
  lightbox(-39, -21, 6, 4, -.85, "#fff9");
  lightbox(36, -24, 4, 12, -.62, "#fffb");
  lightbox(17, 46, 16, 4, -.38, "#fff9");
  return [sprite, ...[3, 7, 14].map(blur => {
    const soft = document.createElement("canvas");
    soft.width = soft.height = 160;
    const brush = soft.getContext("2d")!;
    brush.filter = `blur(${blur}px)`;
    brush.drawImage(sprite, 0, 0);
    return soft;
  })];
}

type Bead = {
  axis: number; angle: number; distance: number; radius: number; color: number;
  x: number; y: number; z: number; size: number;
};

export function createHelix(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;
  const sprites = glass.map(glassBead);
  const beads: Bead[] = [];
  let seed = 275;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  function bead(axis: number, angle: number, distance: number, radius: number, color: number) {
    beads.push({ axis, angle, distance, radius, color, x: 0, y: 0, z: 0, size: 0 });
  }
  // Construct two molecular backbones, with tiny highlights around the core,
  // and a graduated row of smaller spheres for each base pair.
  for (let i = -43; i <= 43; i++) {
    const axis = i * .155;
    const theta = axis * 1.14;
    for (let side = 0; side < 2; side++) {
      const angle = theta + side * Math.PI;
      const core = side ? 1 : 0;
      bead(axis, angle, 1, .126, core);
      bead(axis + .078, angle + .088, 1.062, .064, side ? 2 : 1);
      bead(axis + .048, angle - .117, 1.11, .067, core);
      bead(axis - .061, angle + .085, 1.1, .047, 3);
      for (let n = 0; n < 12; n++) {
        const a = random() * Math.PI * 2;
        const out = .105 + .09 * random();
        bead(axis + .092 * Math.sin(a) + random() * .075,
          angle - .1 * Math.sin(a) + (random() - .5) * .11,
          1 + out * Math.cos(a), .009 + .028 * random(),
          random() < .44 ? core : Math.floor(random() * 5));
      }
      if (i % 2 === 0) {
        for (let j = 1; j <= 8; j++) {
          bead(axis, angle, 1 - j * .118, .062 - j * .001,
            j === 8 ? 3 : j > 4 ? 2 : side ? 1 : 4);
        }
      }
    }
  }

  const dust = Array.from({ length: 160 }, (_, i) => ({
    x: random() * 10 - 5, y: random() * 8 - 4,
    r: i < 16 ? .045 + random() * .096 : .012 + random() ** 3 * .023,
    speed: .06 + random() * .15, color: Math.floor(random() * 4),
    focus: i % 4,
  }));

  let w = 0, h = 0, small = false;
  function resize() {
    small = window.matchMedia("(max-width: 759px), (max-width: 945px) and (orientation: portrait)").matches;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 2200 / Math.max(w, h, 1));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function render(rotation: number, tilt: number, time: number, scroll: number) {
    if (!w || !h || !ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "medium";
    const unit = small ? Math.min(w * .245, h * .27) : Math.min(w * .151, h * .256);
    const cx = small ? w * .53 : w * .725;
    const cy = h * (.5 + scroll * .16) + Math.sin(time * .45) * 6;
    const slant = (small ? 1.02 : .61) + tilt - scroll * .31;
    const ca = Math.cos(slant), sa = Math.sin(slant);
    const shift = rotation + scroll * 1.82;
    for (const piece of dust) {
      const x = cx + unit * (piece.x + Math.sin(time * piece.speed + piece.y + tilt) * .18);
      const y = cy + unit * (piece.y + Math.cos(time * piece.speed + piece.x) * .22);
      const size = unit * piece.r * 2.5;
      ctx.globalAlpha = (piece.focus === 3 ? .23 : .55) * Math.min(1, Math.max(0, 1.45 - Math.abs(piece.x) * .28));
      ctx.drawImage(sprites[piece.color][piece.focus], x - size / 2, y - size / 2, size, size);
    }
    for (const b of beads) {
      const angle = b.angle + shift;
      const across = Math.cos(angle) * b.distance;
      const z = Math.sin(angle) * b.distance;
      const projection = unit * (1 + z * .108);
      b.x = cx + (across * ca - b.axis * sa) * projection;
      b.y = cy + (across * sa + b.axis * ca) * projection;
      b.z = z;
      b.size = projection * b.radius * 2.5;
    }

    beads.sort((a, b) => a.z - b.z);
    for (const b of beads) {
      const { x, y, z, size } = b;
      if (y < -size || y > h + size || x < -size || x > w + size) continue;
      const focus = z < -.83 ? 3 : z < -.48 ? 2 : z < -.05 ? 1 : 0;
      ctx.globalAlpha = Math.min(1, .88 + z * .45);
      ctx.drawImage(sprites[b.color][focus], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  return { render, resize };
}
