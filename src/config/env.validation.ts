import { plainToInstance } from 'class-transformer';
import { IsInt, IsString, MinLength, validateSync } from 'class-validator';

/**
 * Fail fast: the app refuses to boot with a bad environment,
 * instead of crashing later at the first request.
 */
export class EnvVars {
  @IsInt() PORT: number = 3000;
  @IsString() DB_HOST: string;
  @IsInt() DB_PORT: number;
  @IsString() DB_USER: string;
  @IsString() DB_PASSWORD: string;
  @IsString() DB_NAME: string;
  @IsString() REDIS_URL: string;
  @IsString() @MinLength(16) JWT_SECRET: string;
  @IsString() JWT_EXPIRES_IN: string = '1h';
}

export function validateEnv(raw: Record<string, unknown>): EnvVars {
  const env = plainToInstance(EnvVars, raw, { enableImplicitConversion: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(`Invalid environment:\n${errors.toString()}`);
  }
  return env;
}
