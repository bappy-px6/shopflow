import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';

export interface JwtPayload {
  sub: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(email: string, password: string) {
    const hash = await bcrypt.hash(password, 12);
    const user = await this.users.create(email, hash);
    return this.issueToken(user);
  }

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    // Same error for unknown email and wrong password: don't leak which accounts exist.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueToken(user);
  }

  private issueToken(user: User) {
    const payload: JwtPayload = { sub: user.id, role: user.role };
    return { accessToken: this.jwt.sign(payload) };
  }
}
