import { useCallback, useEffect, useState } from 'react';

const CLOCK_TICK_MS = 30 * 1000;

/** 每 30 秒更新一次的时钟，供倒计时和相对时间显示使用。 */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, [active]);

  const tickNow = useCallback(() => setNow(Date.now()), []);

  return { now, tickNow };
}
