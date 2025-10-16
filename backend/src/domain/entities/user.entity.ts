import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { OrganizationEntity } from './organization.entity';
import { SeatEntity } from './seat.entity';
import { OAuthTokenEntity } from './oauth-token.entity';
import { AuditLogEntity } from './audit-log.entity';
import { EphemeralTokenEntity } from './ephemeral-token.entity';
import { OrgMemberEntity } from './org-member.entity';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', unique: true })
  email!: string;

  @Column({ type: 'text', nullable: true })
  name: string | null;

  @Column({ type: 'text', nullable: true })
  provider: string | null;

  @Column({ name: 'provider_id', type: 'text', nullable: true })
  providerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => OrganizationEntity, (org) => org.owner)
  ownedOrganizations!: OrganizationEntity[];

  @OneToMany(() => SeatEntity, (seat) => seat.assignedUser)
  seats!: SeatEntity[];

  @OneToMany(() => OAuthTokenEntity, (token) => token.user)
  oauthTokens!: OAuthTokenEntity[];

  @OneToMany(() => AuditLogEntity, (log) => log.user)
  auditLogs!: AuditLogEntity[];

  @OneToMany(() => EphemeralTokenEntity, (token) => token.user)
  ephemeralTokens!: EphemeralTokenEntity[];

  @OneToMany(() => OrgMemberEntity, (member) => member.user)
  memberships!: OrgMemberEntity[];
}
