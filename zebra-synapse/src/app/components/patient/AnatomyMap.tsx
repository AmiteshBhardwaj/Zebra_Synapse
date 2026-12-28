import { useEffect, useRef, useState } from "react";
import { Pause, Play, Rotate3D } from "lucide-react";
import type { OrganSystemId } from "./Patient3DHealthDashboard";

type Landmark = [OrganSystemId, string, number, number, number, "left" | "right"];
const landmarks: Landmark[] = [
  ["brain", "Brain", 0, 50, 14, "right"],
  ["lungs", "Lungs", -42, 180, 28, "left"],
  ["heart", "Heart", 17, 218, 40, "right"],
  ["stomach", "Stomach", 29, 271, 31, "right"],
  ["kidneys", "Kidneys", -36, 293, -10, "left"],
  ["blood", "Blood cells", 130, 354, 6, "right"],
];

// An orthographic point cloud made from elliptical cross sections, with separate
// internal structures. Coordinates share the same projection as the buttons.
type Section = [y: number, x: number, radius: number, depth: number, z: number];
type Dot = [x: number, y: number, z: number, density: number, organ?: OrganSystemId];
const width = 460;
const height = 434;

function scanPoints() {
  const dots: Dot[] = [];
  const section = (points: Section[], sign = 1, organ?: OrganSystemId) => {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const distance = b[0] - a[0];
      const rings = Math.ceil(distance / (organ ? 2 : 2.25));
      for (let row = 0; row < rings; row++) {
        const t = row / rings;
        const [y, axis, radius, depth, center] = a.map((val, j) => val + (b[j] - val) * t);
        const n = Math.ceil(Math.PI * (radius + depth) / (organ ? 2.35 : 2.15));
        for (let j = 0; j < n; j++) {
          const angle = (j + (row % 2) * 0.5) * Math.PI * 2 / n;
          const s = Math.sin(angle);
          const c = Math.cos(angle);
          const wave = y > 139 && !organ ? Math.sin(angle * 3 + y / 28) * 2 : 0;
          const x = sign * (axis + c * radius);
          const z = center + s * depth;
          dots.push([x, y + wave, z, organ ? 0.47 : 0.44, organ]);
        }
      }
    }
  };

  section([
    [7, 0, 1, 1, -4], [9, 0, 13, 14, -4], [16, 0, 25, 29, -3],
    [27, 0, 34, 39, 0], [42, 0, 37, 44, 0], [56, 0, 36, 45, 0],
    [73, 0, 32, 39, 6], [92, 0, 24, 29, 12], [104, 0, 13, 14, 26],
    [108, 0, 3, 5, 33],
  ]);
  section([
    [79, 0, 22, 23, -3], [108, 0, 22, 26, -3], [123, 0, 26, 29, -2],
    [136, 0, 54, 36, -3], [146, 0, 90, 42, -6], [161, 0, 97, 50, -5],
    [188, 0, 88, 57, 0], [215, 0, 83, 60, 2], [242, 0, 77, 55, 0],
    [276, 0, 68, 51, -3], [309, 0, 64, 53, -3], [334, 0, 68, 55, -4],
    [362, 0, 76, 57, -5], [392, 0, 82, 62, -6], [435, 0, 79, 56, -3],
  ]);
  for (const sign of [-1, 1]) {
    section([
      [146, 86, 5, 10, -6], [151, 90, 16, 22, -7], [164, 94, 22, 30, -9],
      [185, 95, 25, 32, -10], [221, 97, 22, 29, -7], [241, 103, 23, 28, -9],
      [269, 109, 19, 22, -11], [286, 113, 16, 19, -12], [313, 121, 20, 22, -5],
      [330, 126, 19, 21, -1], [374, 141, 13, 15, 14], [395, 149, 12, 14, 18],
      [425, 154, 17, 13, 24], [441, 159, 17, 11, 28],
    ], sign);
    section([[50, 35, 1, 1, 4], [55, 36, 5, 9, 1], [72, 34, 3, 4, 0]], sign);
    section([[19, 9, 1, 6, -3], [29, 14, 13, 25, -4], [47, 16, 14, 35, 0], [62, 12, 9, 19, -2]], sign, "brain");
    section([[154, 35, 2, 10, 6], [169, 37, 15, 24, 5], [205, 40, 24, 33, 3], [227, 44, 21, 29, 3], [248, 54, 10, 22, 0], [255, 60, 1, 10, 0]], sign, "lungs");
    section([[269, 34, 1, 3, -16], [276, 36, 12, 12, -13], [292, 39, 10, 13, -11], [308, 35, 13, 10, -8], [316, 29, 4, 5, -5]], sign, "kidneys");
    for (let rib = 0; rib < 10; rib++) {
      for (let t = 0; t < Math.PI; t += 0.025) {
        const x = (41 + 31 * Math.sin(0.35 + rib * 0.21)) * Math.sin(t) + 6;
        const y = 153 + rib * 11 + 31 * t / Math.PI - Math.max(0, rib - 6) * Math.max(0, t - 1.8) * 10;
        dots.push([sign * x, y, -46 * Math.cos(t), 0.72]);
      }
    }
  }
  section([[193, 5, 3, 4, 27], [203, 9, 18, 15, 26], [216, 12, 20, 18, 27], [234, 20, 14, 11, 29], [245, 27, 1, 3, 34]], 1, "heart");
  section([[247, 30, 3, 3, 17], [255, 31, 14, 11, 20], [267, 28, 18, 15, 18], [281, 18, 22, 12, 16], [288, 10, 12, 7, 12]], 1, "stomach");
  for (let y = 80; y < 394; y += 2) {
    const radius = (5 + y / 75) * (0.75 + Math.sin(y * 0.52) / 4);
    for (let t = 0; t < 6.28; t += 0.3) {
      dots.push([Math.cos(t) * radius, y, -20 - Math.min(16, (y - 80) / 6) + Math.sin(t) * radius, 0.42]);
    }
    dots.push([y < 286 ? 7 : (y - 286) * 0.18 + 7, y, 4, 0.7, "blood"]);
    if (y > 149) dots.push([79 + (y - 149) * 0.28, y, 2, 0.75, "blood"]);
  }
  return dots;
}

export default function AnatomyMap({ selected, onSelect }: {
  selected: OrganSystemId;
  onSelect: (organ: OrganSystemId) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const angle = useRef(-0.15);
  const selectedRef = useRef(selected);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const repaint = useRef<(() => void) | null>(null);

  useEffect(() => {
    selectedRef.current = selected;
    repaint.current?.();
  }, [selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dots = scanPoints();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    let frame = 0;
    let visible = false;
    let last = 0;
    const paint = () => {
      const c = Math.cos(angle.current);
      const s = Math.sin(angle.current);
      const projectX = (x: number, z: number) => width / 2 + x * c + z * s;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#204eca";
      for (const [x, y, z, density, organ] of dots) {
        const focus = organ === selectedRef.current;
        const light = (z * c - x * s) / 140 + 0.6;
        const size = focus ? 2.5 : 1.45;
        ctx.globalAlpha = focus ? 0.88 : Math.max(0.08, Math.min(0.82, density * light));
        ctx.fillRect(projectX(x, z) - size / 2, y - size / 2, size, size);
      }
      landmarks.forEach(([, , x, , z], i) => {
        const button = marks.current[i];
        if (button) button.style.left = projectX(x, z) * 100 / width + "%";
      });
    };
    repaint.current = paint;
    const animate = (time: number) => {
      if (time - last > 46 && !drag.current) {
        const target = Math.sin(time / 4000) * 0.21;
        angle.current += (target - angle.current) * 0.055;
        last = time;
        paint();
      }
      frame = requestAnimationFrame(animate);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting || paused) return;
      visible = entry.isIntersecting;
      if (visible) frame = requestAnimationFrame(animate);
      else cancelAnimationFrame(frame);
    });
    observer.observe(canvas);
    paint();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      repaint.current = null;
    };
  }, [paused]);

  return (
    <div className="anatomy-map">
      <div className="anatomy-scale" aria-hidden />
      <div className="anatomy-title">
        <h2>Body map</h2>
        <button type="button" aria-label={paused ? "Play rotation" : "Pause rotation"} onClick={() => setPaused(!paused)}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
      <div className="anatomy-model">
        <canvas ref={canvasRef} aria-hidden
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, angle: angle.current };
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const delta = event.clientX - drag.current.x;
            angle.current = Math.max(-0.72, Math.min(0.72, drag.current.angle + delta * 0.006));
            repaint.current?.();
          }}
          onLostPointerCapture={() => { drag.current = null; }}
        />
        {landmarks.map(([id, label, x, y, , side], i) => (
          <button key={id} ref={(el) => { marks.current[i] = el; }}
            className={`anatomy-spot spot-${side} spot-${id}`}
            onClick={() => onSelect(id)}
            style={{ left: (x / width + 0.5) * 100 + "%", top: y * 100 / height + "%" }}
            aria-pressed={selected === id}>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="anatomy-caption"><Rotate3D size={16} /> Drag to rotate · Select a body system</div>
    </div>
  );
}
