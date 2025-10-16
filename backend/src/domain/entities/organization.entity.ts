import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { SeatEntity } from './seat.entity';
import { SubscriptionEntity } from './subscription.entity';
import { PaymentEntity } from './payment.entity';
import { AuditLogEntity } from './audit-log.entity';
import { OrgInviteEntity } from './org-invite.entity';
import { EphemeralTokenEntity } from './ephemeral-token.entity';
import { OrgMemberEntity } from './org-member.entity';

@Entity({ name: 'organizations' })
export class OrganizationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  name!: string;

  @ManyToOne(() => UserEntity, (user) => user.ownedOrganizations, {
    eager: true,
  })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserEntity;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => SeatEntity, (seat) => seat.organization)
  seats!: SeatEntity[];

  @OneToMany(
    () => SubscriptionEntity,
    (subscription) => subscription.organization,
  )
  subscriptions!: SubscriptionEntity[];

  @OneToMany(() => PaymentEntity, (payment) => payment.organization)
  payments!: PaymentEntity[];

  @OneToMany(() => AuditLogEntity, (log) => log.organization)
  auditLogs!: AuditLogEntity[];

  @OneToMany(() => OrgInviteEntity, (invite) => invite.organization)
  invites!: OrgInviteEntity[];

  @OneToMany(() => OrgMemberEntity, (member) => member.organization)
  members!: OrgMemberEntity[];

  @OneToMany(() => EphemeralTokenEntity, (token) => token.organization)
  ephemeralTokens!: EphemeralTokenEntity[];
}
