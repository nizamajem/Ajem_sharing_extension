import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../../domain/entities/audit-log.entity';

export interface AuditLogPayload {
  userId?: string;
  organizationId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly repository: Repository<AuditLogEntity>,
  ) {}

  async record(action: string, payload: AuditLogPayload): Promise<void> {
    const entry = this.repository.create({
      action,
      userId: payload.userId ?? null,
      organizationId: payload.organizationId ?? null,
      metadata: payload.metadata ?? null,
      ipAddress: payload.ipAddress ?? null,
    });
    await this.repository.save(entry);
  }
}
