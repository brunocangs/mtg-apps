import { Controller, Get, Param, Query } from '@nestjs/common';
import { TagGraphService } from './tag-graph.service';

@Controller('tag-graph')
export class TagGraphController {
  constructor(private readonly tagGraphService: TagGraphService) {}

  @Get('profile/:oracleId')
  async getProfile(@Param('oracleId') oracleId: string) {
    return { oracleId, tags: await this.tagGraphService.getTagProfile(oracleId) };
  }

  @Get('archetypes')
  async getArchetypes(@Query('commander') commanderOracleId: string) {
    const tags = await this.tagGraphService.getTagProfile(commanderOracleId);
    const matches = this.tagGraphService.detectArchetypes(tags);
    return {
      oracleId: commanderOracleId,
      tags,
      archetypes: matches.map((m) => ({
        slug: m.archetype.slug,
        label: m.archetype.label,
        score: m.score,
      })),
    };
  }

  @Get('value-engines')
  async getValueEngines(
    @Query('commander') commanderOracleId: string,
    @Query('limit') limit?: string,
  ) {
    const tags = await this.tagGraphService.getTagProfile(commanderOracleId);
    const archetypes = this.tagGraphService
      .detectArchetypes(tags)
      .map((m) => m.archetype);
    const engines = await this.tagGraphService.findValueEngines(
      commanderOracleId,
      archetypes,
      limit ? parseInt(limit, 10) : 50,
    );
    return { oracleId: commanderOracleId, archetypes: archetypes.map((a) => a.slug), engines };
  }

  @Get('cooccurrence')
  async getCooccurrence(
    @Query('tag') tagSlug: string,
    @Query('minPmi') minPmi?: string,
  ) {
    const pairs = await this.tagGraphService.getCooccurring(
      tagSlug,
      minPmi ? parseFloat(minPmi) : 0,
    );
    return { tag: tagSlug, pairs };
  }

  @Get('status')
  getStatus() {
    return { ready: this.tagGraphService.isReady() };
  }
}
