import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role, User } from './user.entity.js';

/**
 * Public API of the Users module. Other modules must go through this service
 * and never touch the User repository directly.
 */
@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email: email.toLowerCase() } });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  async create(email: string, passwordHash: string, role: Role = Role.Customer) {
    const normalized = email.toLowerCase();
    if (await this.findByEmail(normalized)) {
      throw new ConflictException('Email already registered');
    }
    return this.repo.save(this.repo.create({ email: normalized, passwordHash, role }));
  }
}
