import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../domain/entities/audit-log.entity';
import { AuditLogService } from './audit/audit-log.service';
import { EncryptionService } from './encryption/encryption.service';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLogEntity])],
  providers: [EncryptionService, AuditLogService],
  exports: [EncryptionService, AuditLogService],
})
export class CommonModule {}
