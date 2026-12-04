import { useEffect, useRef } from 'react';

interface Props {
  w: number;
  h: number;
  /** Paint into the canvas. Re-invoked whenever `deps` change. */
  draw: (canvas: HTMLCanvasElement) => void;
  deps: unknown[];
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  canvasRef?: (c: HTMLCanvasElement | null) => void;
}

/** Canvas that repaints (coalesced to one rAF) when its dependencies change. */
export function CanvasView({ w, h, draw, deps, className, canvasRef, onClick }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const c = ref.current!;
    canvasRef?.(c);
    return () => canvasRef?.(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const c = ref.current!;
    const id = requestAnimationFrame(() => {
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      try { drawRef.current(c); } catch (e) { console.error(e); }
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, ...deps]);
  return <canvas ref={ref} width={w} height={h} className={className} onClick={onClick} />;
}
