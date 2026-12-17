import { useEffect } from 'react';
import { signOut } from './api';
export function useSessionExpiry(exp: number) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const remaining = exp * 1000 - Date.now();
      if (remaining <= 0) void signOut(true);
      else timer = setTimeout(check, Math.min(remaining, 2147483647));
    };
    check();
    window.addEventListener('pageshow', check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', check);
    };
  }, [exp]);
}
