import { beforeEach, describe, expect, it, jest } from '@jest/globals';
type Fn = (...args: any[]) => any;
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { Role, User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let users: { findByEmail: jest.Mock<Fn>; create: jest.Mock<Fn> };
  let jwt: { sign: jest.Mock<Fn> };
  let service: AuthService;

  beforeEach(() => {
    users = { findByEmail: jest.fn<Fn>(), create: jest.fn<Fn>() };
    jwt = { sign: jest.fn<Fn>().mockReturnValue('signed-token') };
    service = new AuthService(users as unknown as UsersService, jwt as unknown as JwtService);
  });

  it('hashes the password on register and returns a token', async () => {
    users.create.mockImplementation(async (email: string, hash: string) => ({ id: 'u1', email, passwordHash: hash, role: Role.Customer }) as User);

    const res = await service.register('a@b.com', 'password123');

    const storedHash = users.create.mock.calls[0][1];
    expect(storedHash).not.toBe('password123');
    expect(await bcrypt.compare('password123', storedHash)).toBe(true);
    expect(res).toEqual({ accessToken: 'signed-token' });
    expect(jwt.sign).toHaveBeenCalledWith({ sub: 'u1', role: Role.Customer });
  });

  it('rejects an unknown email', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(service.login('x@y.com', 'password123')).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a wrong password with the same error', async () => {
    const passwordHash = await bcrypt.hash('right-password', 4);
    users.findByEmail.mockResolvedValue({ id: 'u1', passwordHash, role: Role.Customer } as User);
    await expect(service.login('a@b.com', 'wrong-password')).rejects.toThrow('Invalid credentials');
  });

  it('logs in with correct credentials', async () => {
    const passwordHash = await bcrypt.hash('right-password', 4);
    users.findByEmail.mockResolvedValue({ id: 'u1', passwordHash, role: Role.Admin } as User);
    await expect(service.login('a@b.com', 'right-password')).resolves.toEqual({ accessToken: 'signed-token' });
    expect(jwt.sign).toHaveBeenCalledWith({ sub: 'u1', role: Role.Admin });
  });
});
