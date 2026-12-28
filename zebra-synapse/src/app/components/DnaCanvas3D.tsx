import { useEffect, useRef } from "react";
import { createHelix } from "./helix";

export function DnaCanvas3D({ paused = false }: { paused?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const update = useRef<() => void>(() => {});
  useEffect(() => {
    pausedRef.current = paused;
    update.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = createHelix(canvas);
    if (!scene) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let frame = 0, last = 0, time = 0;
    let tilt = 0, targetTilt = 0, rotation = -.19, target = rotation;
    let dragging = false, distance = 0, previous = 0, scroll = 0;

    function wake() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      if (!visible || document.hidden) return;
      const elapsed = Math.min(now - last, 55);
      if (elapsed < 1000 / 48) { wake(); return; }
      last = now;
      const auto = !pausedRef.current && !dragging;
      if (auto) {
        time += elapsed / 1000;
        target += elapsed * .000097;
      }
      const damping = media.matches && pausedRef.current ? 1 : 1 - Math.exp(-elapsed / (dragging ? 48 : 190));
      rotation += (target - rotation) * damping;
      tilt += (targetTilt - tilt) * damping;
      scene!.render(rotation, tilt, time, scroll);
      if (auto || Math.abs(target - rotation) > .001 || Math.abs(tilt - targetTilt) > .001) wake();
    }
    function resize() { scene!.resize(); onScroll(); wake(); }
    function onScroll() {
      if (pausedRef.current) return;
      scroll = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      wake();
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      dragging = true;
      distance = 0;
      previous = e.clientX;
      canvas!.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!e.isPrimary) return;
      if (dragging) {
        target += (e.clientX - previous) * .012;
        distance += Math.abs(e.clientX - previous);
        previous = e.clientX;
      } else if (!media.matches && !pausedRef.current && e.pointerType !== "touch") {
        targetTilt = (e.clientY / window.innerHeight - .5) * .14;
      }
      wake();
    }
    function up(e: PointerEvent) {
      if (!e.isPrimary || !dragging) return;
      if (distance < 6 && e.type === "pointerup") target += Math.PI / 2;
      dragging = false;
      wake();
    }
    function key(e: KeyboardEvent) {
      if (["ArrowLeft", "ArrowRight", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        target += (e.key === "ArrowLeft" ? -1 : 1) * Math.PI / 2;
        wake();
      }
    }
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    const dimensions = new ResizeObserver(resize);
    dimensions.observe(canvas);
    view.observe(canvas);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", wake);
    media.addEventListener("change", wake);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("keydown", key);
    update.current = () => { onScroll(); wake(); };
    resize();
    return () => {
      view.disconnect();
      dimensions.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", wake);
      media.removeEventListener("change", wake);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("keydown", key);
    };
  }, []);

  return <canvas ref={canvasRef} tabIndex={0} role="button" className="helix-canvas"
    aria-label="Rotate the DNA helix. Drag, tap or use the left and right arrow keys." />;
}
