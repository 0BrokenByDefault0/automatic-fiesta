import { useRef } from 'react';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  size?: number;
  defaultValue?: number;
}

/** Hardware-style rotary: powder-blue disc, black needle, red position tick. Drag vertically; double-tap resets. */
export function Knob({ label, value, min, max, onChange, format, size = 46, defaultValue }: KnobProps) {
  const start = useRef<{ y: number; v: number } | null>(null);
  const angle = -135 + ((value - min) / (max - min)) * 270;
  const r = size / 2;

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, v: value };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dv = ((start.current.y - e.clientY) / 130) * (max - min);
    onChange(Math.max(min, Math.min(max, Math.round(start.current.v + dv))));
  };
  const end = () => (start.current = null);
  const tickX = r + (r - 1.5) * Math.cos(((angle - 90) * Math.PI) / 180);
  const tickY = r + (r - 1.5) * Math.sin(((angle - 90) * Math.PI) / 180);

  return (
    <div className="knob" style={{ width: size + 18 }}>
      <span className="knob-label">{label}</span>
      <svg
        width={size}
        height={size}
        style={{ touchAction: 'none', cursor: 'ns-resize' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <circle className="knob-disc" cx={r} cy={r} r={r - 1} />
        <line
          className="knob-needle"
          x1={r}
          y1={r}
          x2={r + (r - 7) * Math.cos(((angle - 90) * Math.PI) / 180)}
          y2={r + (r - 7) * Math.sin(((angle - 90) * Math.PI) / 180)}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <circle className="knob-tick" cx={tickX} cy={tickY} r={2.6} />
      </svg>
      <span className="knob-value">{format ? format(value) : `${value}`}</span>
    </div>
  );
}
