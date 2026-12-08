import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Auth } from '../auth/guards.js';
import { Role } from '../users/user.entity.js';
import { CreateProductDto, ListProductsQuery, UpdateProductDto } from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

@Controller('products')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() q: ListProductsQuery) {
    return this.catalog.list(q.page, q.limit);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.get(id);
  }

  @Post()
  @Auth(Role.Admin)
  create(@Body() dto: CreateProductDto) {
    return this.catalog.create(dto);
  }

  @Patch(':id')
  @Auth(Role.Admin)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.catalog.update(id, dto);
  }
}
