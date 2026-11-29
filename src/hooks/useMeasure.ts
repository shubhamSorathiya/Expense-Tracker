import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** Element width in CSS pixels, kept current across resizes and rotations. */
export function useMeasure<T extends HTMLElement>(): [(node: T | null) => void, number] {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);

  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect();
    if (!node) return;
    setWidth(node.getBoundingClientRect().width);
    observer.current = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
    });
    observer.current.observe(node);
  }, []);

  useLayoutEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width];
}
