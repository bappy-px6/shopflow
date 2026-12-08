import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Reject unknown fields and coerce types: DTOs are the contract at the edge.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks(); // graceful shutdown: close DB/Redis on SIGTERM

  await app.listen(app.get(ConfigService).get<number>('PORT', 3000));
}
bootstrap();
