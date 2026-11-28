import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Id, NeedListQuery } from '@sahadhammika/shared';
import { z } from 'zod';
import { ApiZodQuery, ZodPipe } from '../../common/zod';
import { PublicService } from './public.service';

@ApiTags('public')
@Controller()
export class PublicController {
  constructor(private readonly svc: PublicService) {}

  @Get('needs')
  @ApiZodQuery(NeedListQuery)
  list(@Query(new ZodPipe(NeedListQuery)) q: NeedListQuery) {
    return this.svc.listNeeds(q);
  }

  @Get('needs/:id')
  detail(@Param('id', new ZodPipe(Id)) id: string) {
    return this.svc.needDetail(id);
  }

  @Get('temples')
  temples(@Query('q', new ZodPipe(z.string().trim().max(80).optional())) q?: string) {
    return this.svc.temples(q);
  }

  @Get('temples/:id')
  temple(@Param('id', new ZodPipe(Id)) id: string) {
    return this.svc.temple(id);
  }

  @Get('stats/transparency')
  transparency() {
    return this.svc.transparency();
  }

  @Get('stats/categories')
  categories() {
    return this.svc.categoryCounts();
  }

  @Get('meta/provinces')
  provinces() {
    return this.svc.provinces();
  }
}
