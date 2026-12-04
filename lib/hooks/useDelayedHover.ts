import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 마우스가 같은 항목 위에 delayMs 동안 머물면 그 항목 id 를 돌려준다.
 * 한 번 뜬 뒤에는 다른 항목으로 옮겨도 바로 보여주고, reset(영역을 벗어남) 때만 다시 기다리게 한다.
 * Tooltip.Floating 은 openDelay 를 지원하지 않아, disabled 를 이 값으로 제어해 지연을 만든다.
 */
export function useDelayedHover(delayMs: number) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownOnceRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const show = useCallback((id: string) => {
    shownOnceRef.current = true;
    setHoveredId(id);
  }, []);

  const onEnter = useCallback(
    (id: string) => {
      clearTimer();
      if (shownOnceRef.current) {
        show(id);
        return;
      }
      timerRef.current = setTimeout(() => show(id), delayMs);
    },
    [clearTimer, delayMs, show],
  );

  const onLeave = useCallback(() => {
    clearTimer();
    setHoveredId(null);
  }, [clearTimer]);

  const reset = useCallback(() => {
    onLeave();
    shownOnceRef.current = false;
  }, [onLeave]);

  useEffect(() => clearTimer, [clearTimer]);

  return { hoveredId, onEnter, onLeave, reset };
}
