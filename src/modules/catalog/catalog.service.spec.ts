import { beforeEach, describe, expect, it, jest } from '@jest/globals';
type Fn = (...args: any[]) => any;
import { NotFoundException } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import { Product } from './product.entity.js';

describe('CatalogService caching', () => {
  const product = { id: 'p1', sku: 'SKU1', name: 'Mug', priceCents: 1200 } as Product;
  let repo: any;
  let redis: any;
  let service: CatalogService;

  beforeEach(() => {
    repo = { findOne: jest.fn<Fn>(), save: jest.fn<Fn>(async (p: unknown) => p) };
    redis = { get: jest.fn<Fn>(), set: jest.fn<Fn>().mockResolvedValue('OK'), del: jest.fn<Fn>().mockResolvedValue(1) };
    service = new CatalogService(repo, redis);
  });

  it('returns from cache without hitting the DB', async () => {
    redis.get.mockResolvedValue(JSON.stringify(product));
    expect(await service.get('p1')).toEqual(product);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('reads the DB on a miss and populates the cache', async () => {
    redis.get.mockResolvedValue(null);
    repo.findOne.mockResolvedValue(product);
    expect(await service.get('p1')).toEqual(product);
    expect(redis.set).toHaveBeenCalledWith('catalog:product:p1', JSON.stringify(product), 'EX', 60);
  });

  it('still works when Redis is down', async () => {
    redis.get.mockRejectedValue(new Error('ECONNREFUSED'));
    redis.set.mockRejectedValue(new Error('ECONNREFUSED'));
    repo.findOne.mockResolvedValue(product);
    expect(await service.get('p1')).toEqual(product);
  });

  it('throws NotFound for a missing product', async () => {
    redis.get.mockResolvedValue(null);
    repo.findOne.mockResolvedValue(null);
    await expect(service.get('nope')).rejects.toThrow(NotFoundException);
  });

  it('invalidates the cache on update', async () => {
    repo.findOne.mockResolvedValue({ ...product });
    await service.update('p1', { name: 'Big Mug' });
    expect(redis.del).toHaveBeenCalledWith('catalog:product:p1');
  });
});
