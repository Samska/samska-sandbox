import { useEffect, useState } from "react";

/** The value, once it has stopped changing for {@code delayMs}; keeps a server search from firing on every key. */
export default function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
