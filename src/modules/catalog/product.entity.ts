import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Index({ unique: true })
  @Column()
  sku: string;

  @Column() name: string;

  @Column({ type: 'text', default: '' }) description: string;

  /** Money is stored as integer minor units (cents). Never use floats for money. */
  @Column({ type: 'int' }) priceCents: number;

  @Column({ length: 3, default: 'USD' }) currency: string;

  @Column({ type: 'int', default: 0 }) stock: number;

  @Column({ default: true }) active: boolean;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
