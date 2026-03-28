import { Injectable, NotFoundException } from '@nestjs/common';
import type { Deck } from '@mtg-apps/types';
import { randomUUID } from 'crypto';

// In-memory store — replace with a database later
const store = new Map<string, Deck>();

@Injectable()
export class DecksService {
  findAll(): Deck[] {
    return Array.from(store.values());
  }

  findOne(id: string): Deck {
    const deck = store.get(id);
    if (!deck) throw new NotFoundException(`Deck ${id} not found`);
    return deck;
  }

  create(data: Omit<Deck, 'id' | 'createdAt' | 'updatedAt'>): Deck {
    const now = new Date().toISOString();
    const deck: Deck = { ...data, id: randomUUID(), createdAt: now, updatedAt: now };
    store.set(deck.id, deck);
    return deck;
  }

  update(id: string, data: Partial<Omit<Deck, 'id' | 'createdAt'>>): Deck {
    const existing = this.findOne(id);
    const updated: Deck = { ...existing, ...data, updatedAt: new Date().toISOString() };
    store.set(id, updated);
    return updated;
  }

  remove(id: string): void {
    if (!store.has(id)) throw new NotFoundException(`Deck ${id} not found`);
    store.delete(id);
  }
}
