import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';
import type { Commander, DeckCard } from '@mtg-apps/types';

export class CreateDeckDto {
  @ApiProperty({ description: 'Deck name', example: 'Atraxa Proliferate' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: 'Optional description or notes about the deck strategy',
    example: 'Stax + proliferate counters',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description:
      'Commander configuration. Must include `card` (ScryfallCard) and `colorIdentity` (Color[]). ' +
      'Optionally includes `partner` or `backgroundPartner` for partner commanders.',
    type: 'object',
    example: {
      card: { id: '90e71e4c-...', name: "Atraxa, Praetors' Voice", type_line: 'Legendary Creature — ...' },
      colorIdentity: ['W', 'U', 'B', 'G'],
    },
  })
  commander!: Commander;

  @ApiProperty({
    description:
      'Cards in the deck. Each entry has `card` (ScryfallCard), `quantity`, and `category` ' +
      '("creature" | "instant" | "sorcery" | "enchantment" | "artifact" | "planeswalker" | "land" | "battle").',
    type: 'array',
    items: { type: 'object' },
    default: [],
  })
  @IsArray()
  cards!: DeckCard[];
}
