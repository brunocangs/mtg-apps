import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import type { Color, RecommendationRequest } from '@mtg-apps/types';

const COLOR_VALUES = ['W', 'U', 'B', 'R', 'G'] as const;

export class RecommendationRequestDto implements RecommendationRequest {
  @ApiProperty({
    description: 'Scryfall card UUID of the commander',
    example: '90e71e4c-b8e7-41bf-900a-e8e40d98aca3',
  })
  @IsString()
  commanderId!: string;

  @ApiProperty({
    description: 'Scryfall card IDs already in the deck — these are excluded from suggestions',
    type: [String],
    example: [],
  })
  @IsArray()
  @IsString({ each: true })
  currentCardIds!: string[];

  @ApiProperty({
    description: "Commander's color identity — candidates are filtered to this identity",
    enum: COLOR_VALUES,
    isArray: true,
    example: ['W', 'U', 'B', 'G'],
  })
  @IsArray()
  @IsEnum(COLOR_VALUES, { each: true })
  colorIdentity!: Color[];

  @ApiPropertyOptional({
    description:
      'Optional strategy keyword. Candidates whose oracle text or type line contain this ' +
      'keyword receive a +0.15 score bonus. Useful for themes like "proliferate", "tokens", ' +
      '"sacrifice", "draw", etc.',
    example: 'proliferate',
  })
  @IsOptional()
  @IsString()
  strategy?: string;
}
