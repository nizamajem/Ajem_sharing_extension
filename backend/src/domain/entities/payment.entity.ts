import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { OrganizationEntity } from './organization.entity';

@Entity({ name: 'payments' })
export class PaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => OrganizationEntity, (org) => org.payments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'org_id' })
  organization!: OrganizationEntity;

  @Column({ name: 'org_id', type: 'uuid' })
  organizationId!: string;

  @Column({ name: 'provider_session_id', type: 'text', unique: true })
  providerSessionId!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  amount!: string;

  @Column({ name: 'provider_response', type: 'jsonb', nullable: true })
  providerResponse: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
