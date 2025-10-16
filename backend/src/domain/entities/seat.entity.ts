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
import { OrganizationEntity } from './organization.entity';
import { UserEntity } from './user.entity';
import { SeatStatus } from '../../seat/enums/seat-status.enum';
import { EphemeralTokenEntity } from './ephemeral-token.entity';
import { SeatAssignmentEntity } from './seat-assignment.entity';

@Entity({ name: 'seats' })
export class SeatEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => OrganizationEntity, (org) => org.seats, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'org_id' })
  organization!: OrganizationEntity;

  @Column({ name: 'org_id', type: 'uuid' })
  organizationId!: string;

  @ManyToOne(() => UserEntity, (user) => user.seats, { nullable: true })
  @JoinColumn({ name: 'assigned_user_id' })
  assignedUser?: UserEntity | null;

  @Column({ name: 'assigned_user_id', type: 'uuid', nullable: true })
  assignedUserId?: string | null;

  @Column({ type: 'text', default: SeatStatus.AVAILABLE })
  status!: SeatStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => EphemeralTokenEntity, (token) => token.seat)
  ephemeralTokens!: EphemeralTokenEntity[];

  @OneToMany(() => SeatAssignmentEntity, (assignment) => assignment.seat)
  assignments!: SeatAssignmentEntity[];
}
