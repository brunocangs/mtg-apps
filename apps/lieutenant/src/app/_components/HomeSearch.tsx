'use client';

import { useRouter } from 'next/navigation';
import { CommanderSearch } from '@/components/CommanderSearch';
import { useDeckStore } from '@/stores/deck-store';

export function HomeSearch() {
  const router = useRouter();
  const setCommanderName = useDeckStore((s) => s.setCommanderName);

  function handleSelect(name: string) {
    setCommanderName(name);
    router.push(`/builder?commander=${encodeURIComponent(name)}`);
  }

  return <CommanderSearch autoFocus onSelect={handleSelect} />;
}
