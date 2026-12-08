import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnv } from './config/env.validation.js';
import { RedisModule } from './infra/redis/redis.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        type: 'postgres',
        host: c.getOrThrow('DB_HOST'),
        port: c.getOrThrow<number>('DB_PORT'),
        username: c.getOrThrow('DB_USER'),
        password: c.getOrThrow('DB_PASSWORD'),
        database: c.getOrThrow('DB_NAME'),
        autoLoadEntities: true,
        // Dev convenience only. Replace with migrations before Phase 2 (see README).
        synchronize: true,
      }),
    }),
    RedisModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    HealthModule,
  ],
})
export class AppModule {}
