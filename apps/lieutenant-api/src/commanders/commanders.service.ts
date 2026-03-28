import { Injectable } from '@nestjs/common';
import { searchCommanders, getCard, autocompleteCommanders } from '@mtg-apps/scryfall';
import type { ScryfallCard, Color, ScryfallList } from '@mtg-apps/types';

@Injectable()
export class CommandersService {
  search(q = '', page = 1): Promise<ScryfallList<ScryfallCard>> {
    return searchCommanders(q);
  }

  async getById(id: string): Promise<ScryfallCard> {
    return getCard(id);
  }

  async autocomplete(q: string): Promise<string[]> {
    try {
      return await autocompleteCommanders(q);
    } catch {
      return [];
    }
  }

  /** Derive color identity from a card */
  getColorIdentity(card: ScryfallCard): Color[] {
    return card.color_identity;
  }

  /** Validate a card is legal in a given commander's color identity */
  isColorLegal(card: ScryfallCard, commanderIdentity: Color[]): boolean {
    return card.color_identity.every((c) => commanderIdentity.includes(c));
  }

  /** Check if a card is legal in Commander format */
  isFormatLegal(card: ScryfallCard): boolean {
    return card.legalities['commander'] === 'legal';
  }

  /** Build a Scryfall search query restricted to a commander's color identity */
  buildColorIdentityQuery(colors: Color[]): string {
    if (colors.length === 0) return 'id:colorless legal:commander';
    const identityStr = colors.join('');
    return `id<=${identityStr} legal:commander`;
  }
}
