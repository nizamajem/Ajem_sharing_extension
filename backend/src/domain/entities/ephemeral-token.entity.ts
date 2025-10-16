import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { OrganizationEntity } from './organization.entity';
import { SeatEntity } from './seat.entity';

@Entity({ name: 'ephemeral_tokens' })
export class EphemeralTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', unique: true })
  jti!: string;

  @ManyToOne(() => UserEntity, (user) => user.ephemeralTokens, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => OrganizationEntity, (org) => org.ephemeralTokens, {
    nullable: true,
  })
  @JoinColumn({ name: 'org_id' })
  organization?: OrganizationEntity | null;

  @Column({ name: 'org_id', type: 'uuid', nullable: true })
  organizationId?: string | null;

  @ManyToOne(() => SeatEntity, (seat) => seat.ephemeralTokens, {
    nullable: true,
  })
  @JoinColumn({ name: 'seat_id' })
  seat?: SeatEntity | null;

  @Column({ name: 'seat_id', type: 'uuid', nullable: true })
  seatId?: string | null;

  @Column({ name: 'issued_ip', type: 'text', nullable: true })
  issuedIp: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ name: 'revocation_reason', type: 'text', nullable: true })
  revocationReason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
