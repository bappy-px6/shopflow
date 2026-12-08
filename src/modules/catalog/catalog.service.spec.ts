import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { NotFoundException } from "@nestjs/common";
import { CatalogService } from "./catalog.service.js";
import { Product } from "./product.entity.js";

type ProductMock = (...args: unknown[]) => Promise<Product | null>;
type SaveMock = (...args: unknown[]) => Promise<Product>;
type RedisGetMock = (...args: unknown[]) => Promise<string | null>;
type RedisSetMock = (...args: unknown[]) => Promise<string>;
type RedisDelMock = (...args: unknown[]) => Promise<number>;

describe("CatalogService caching", () => {
  const product = {
    id: "p1",
    sku: "SKU1",
    name: "Mug",
    priceCents: 1200,
  } as Product;

  let repo: {
    findOne: jest.Mock<ProductMock>;
    save: jest.Mock<SaveMock>;
  };

  let redis: {
    get: jest.Mock<RedisGetMock>;
    set: jest.Mock<RedisSetMock>;
    del: jest.Mock<RedisDelMock>;
  };

  let service: CatalogService;

  beforeEach(() => {
    repo = {
      findOne: jest.fn<ProductMock>(),
      save: jest
        .fn<SaveMock>()
        .mockImplementation(async (p: unknown) => p as Product),
    };

    redis = {
      get: jest.fn<RedisGetMock>(),
      set: jest.fn<RedisSetMock>().mockResolvedValue("OK"),
      del: jest.fn<RedisDelMock>().mockResolvedValue(1),
    };

    service = new CatalogService(
      repo as unknown as ConstructorParameters<typeof CatalogService>[0],
      redis as unknown as ConstructorParameters<typeof CatalogService>[1],
    );
  });

  it("returns from cache without hitting the DB", async () => {
    redis.get.mockResolvedValue(JSON.stringify(product));

    expect(await service.get("p1")).toEqual(product);
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it("reads the DB on a cache miss and populates the cache", async () => {
    redis.get.mockResolvedValue(null);
    repo.findOne.mockResolvedValue(product);

    expect(await service.get("p1")).toEqual(product);

    expect(redis.set).toHaveBeenCalledWith(
      "catalog:product:p1",
      JSON.stringify(product),
      "EX",
      60,
    );
  });

  it("still works when Redis is unavailable", async () => {
    redis.get.mockRejectedValue(new Error("ECONNREFUSED"));
    redis.set.mockRejectedValue(new Error("ECONNREFUSED"));
    repo.findOne.mockResolvedValue(product);

    expect(await service.get("p1")).toEqual(product);
  });

  it("falls back to the DB when cached JSON is invalid", async () => {
    redis.get.mockResolvedValue("{invalid-json");
    repo.findOne.mockResolvedValue(product);

    expect(await service.get("p1")).toEqual(product);
    expect(repo.findOne).toHaveBeenCalled();
  });

  it("propagates database errors when the cache misses", async () => {
    const dbError = new Error("Database connection failed");

    redis.get.mockResolvedValue(null);
    repo.findOne.mockRejectedValue(dbError);

    await expect(service.get("p1")).rejects.toThrow(dbError);
  });

  it("throws NotFoundException for a missing product", async () => {
    redis.get.mockResolvedValue(null);
    repo.findOne.mockResolvedValue(null);

    await expect(service.get("nope")).rejects.toThrow(NotFoundException);
  });

  it("invalidates the cache after updating a product", async () => {
    const updatedProduct = { ...product, name: "Big Mug" };

    repo.findOne.mockResolvedValue({ ...product });
    repo.save.mockResolvedValue(updatedProduct);

    await service.update("p1", { name: "Big Mug" });

    expect(redis.del).toHaveBeenCalledWith("catalog:product:p1");
  });

  it("does not fail an update when Redis cache invalidation fails", async () => {
    const updatedProduct = { ...product, name: "Big Mug" };

    repo.findOne.mockResolvedValue({ ...product });
    repo.save.mockResolvedValue(updatedProduct);
    redis.del.mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(service.update("p1", { name: "Big Mug" })).resolves.toEqual(
      updatedProduct,
    );
  });
});
