import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Redis } from 'ioredis';
import { Repository } from 'typeorm';
import { REDIS } from '../../infra/redis/redis.module.js';
import { CreateProductDto, UpdateProductDto } from './catalog.dto.js';
import { Product } from './product.entity.js';

const TTL_SECONDS = 60;
const key = (id: string) => `catalog:product:${id}`;

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Product) private readonly repo: Repository<Product>,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async list(page: number, limit: number) {
    const [items, total] = await this.repo.findAndCount({
      where: { active: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items, total, page, limit };
  }

  /**
   * Cache-aside: read cache -> on miss read DB -> populate cache.
   * Cache failures must never break the request, so Redis errors are swallowed.
   */
  async get(id: string): Promise<Product> {
    const cached = await this.redis.get(key(id)).catch(() => null);
    if (cached) return JSON.parse(cached);

    const product = await this.repo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');

    await this.redis.set(key(id), JSON.stringify(product), 'EX', TTL_SECONDS).catch(() => undefined);
    return product;
  }

  async create(dto: CreateProductDto) {
    if (await this.repo.exists({ where: { sku: dto.sku } })) {
      throw new ConflictException('SKU already exists');
    }
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: string, dto: UpdateProductDto) {
    const product = await this.repo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Product not found');
    Object.assign(product, dto);
    const saved = await this.repo.save(product);
    // Invalidate on write so readers don't see stale data for up to TTL.
    await this.redis.del(key(id)).catch(() => undefined);
    return saved;
  }
}
