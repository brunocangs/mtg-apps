'use client';

import { useRouter } from 'next/navigation';
import { CommanderSearch } from '@/components/CommanderSearch';

export function HomeSearch() {
  const router = useRouter();

  function handleSelect(name: string) {
    router.push(`/builder?commander=${encodeURIComponent(name)}`);
  }

  return <CommanderSearch autoFocus onSelect={handleSelect} />;
}
