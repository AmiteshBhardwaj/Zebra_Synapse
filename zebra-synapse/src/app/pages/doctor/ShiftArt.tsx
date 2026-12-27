import { useId } from "react";

// Separate SVG faces sit in a CSS perspective scene. Only the wrapper moves.
export function ShiftArt() {
  const id = useId();
  return (
    <div className="shift-art" aria-hidden="true">
      <svg className="shift-contours" viewBox="0 0 600 260" preserveAspectRatio="none">
        {Array.from({length: 23}, (_, i) => (
          <path key={i} d={`M0 ${277-i*6} C180 ${260-i*4} 200 ${20+i*8} 380 ${100+i*6} S600 ${90-i*5} 670 -100`}
            stroke="#fff" strokeWidth="1" opacity=".62" fill="none"/>
        ))}
      </svg>
      <div className="shift-shadow" />
      <div className="shift-model">
        <svg viewBox="-100 -100 200 200">
          <defs>
            <path id={id + "-shape"} d="M-22-96 H22 Q34-96 34-84 V-40 Q34-34 40-34 H84 Q96-34 96-22 V22 Q96 34 84 34 H40 Q34 34 34 40 V84 Q34 96 22 96 H-22 Q-34 96-34 84 V40 Q-34 34-40 34 H-84 Q-96 34-96 22 V-22 Q-96-34-84-34 H-40 Q-34-34-34-40 V-84 Q-34-96-22-96 Z" />
            <linearGradient id={id + "-edge"} x2="1" y2=".4">
              <stop stopColor="#fff" /><stop offset=".18" stopColor="#6d9dff" />
              <stop offset=".45" stopColor="#2640df" /><stop offset=".7" stopColor="#589aff" />
              <stop offset="1" stopColor="#f2ffff" />
            </linearGradient>
            <linearGradient id={id + "-glass"} x2=".86" y2="1">
              <stop stopColor="#fff" /><stop offset=".38" stopColor="#bfeaff" />
              <stop offset=".7" stopColor="#5e8fff" /><stop offset="1" stopColor="#bbcaff" />
            </linearGradient>
            <linearGradient id={id + "-core"} x1="0" y1="0" x2=".8" y2="1">
              <stop stopColor="#9cceff"/><stop offset=".5" stopColor="#366aff"/><stop offset="1" stopColor="#1a35da"/>
            </linearGradient>
          </defs>
        </svg>
        {[-1, 0, 1].map((layer) => (
          <svg key={layer} viewBox="-100 -100 200 200" style={{transform:`translateZ(${layer * 32}px)`}}>
            {Array.from({ length: 10 }, (_, i) => (
              <use key={i} href={"#" + id + "-shape"} y={10-i} fill={`url(#${id}-edge)`} />
            ))}
            <use href={"#" + id + "-shape"} fill={`url(#${id}-${layer === 0 ? "core" : "glass"})`} stroke="white" strokeWidth="1.5" />
            {layer === 1 && <path className="shift-line" d="M-74 0H-27l9 -16 12 46 13-64 10 34H74" stroke="white" fill="none" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
          </svg>
        ))}
      </div>
    </div>
  );
}
