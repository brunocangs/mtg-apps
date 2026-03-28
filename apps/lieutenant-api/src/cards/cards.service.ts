import { Injectable } from '@nestjs/common';
import {
  searchCards,
  getCard,
  autocompleteCards,
  getCardTags,
} from '@mtg-apps/scryfall';
import type { ScryfallCard, ScryfallList, ScryfallTag } from '@mtg-apps/types';

@Injectable()
export class CardsService {
  search(query: string, page = 1): Promise<ScryfallList<ScryfallCard>> {
    return searchCards(query, page);
  }

  getById(id: string): Promise<ScryfallCard> {
    return getCard(id);
  }

  autocomplete(q: string): Promise<string[]> {
    return autocompleteCards(q);
  }

  getTags(illustrationId: string): Promise<ScryfallTag[]> {
    return getCardTags(illustrationId);
  }
}
