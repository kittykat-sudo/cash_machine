import { useState, useEffect } from 'react';

/**
 * Debounces a rapidly changing value by `delayMs` milliseconds.
 * Returns both the debounced value and whether a debounce wait is currently pending.
 */
export function useDebounce<T>(
  value: T,
  delayMs = 300
): { debouncedValue: T; isDebouncing: boolean } {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return {
    debouncedValue,
    isDebouncing: debouncedValue !== value,
  };
}
