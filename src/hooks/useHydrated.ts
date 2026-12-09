import { useEffect, useState } from 'react';
import { useData } from '@/store/data';

export function useHydrated() {
  const [hydrated, setHydrated] = useState(() => useData.persist.hasHydrated());
  useEffect(() => {
    const unsub = useData.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useData.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}
