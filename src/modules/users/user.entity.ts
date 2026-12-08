import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum Role {
  Customer = 'customer',
  Admin = 'admin',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ unique: true }) email: string;

  @Column() passwordHash: string;

  @Column({ type: 'enum', enum: Role, default: Role.Customer }) role: Role;

  @CreateDateColumn() createdAt: Date;
}
