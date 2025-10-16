import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

@Injectable()
export class EncryptionService {
  private readonly key: Buffer;
  private readonly logger = new Logger(EncryptionService.name);

  constructor(private readonly configService: ConfigService) {
    const keyInput = this.configService.get<string>('security.encryptionKey');
    if (!keyInput) {
      throw new Error('Missing ENCRYPTION_KEY configuration');
    }

    let derivedKey: Buffer;
    try {
      derivedKey = Buffer.from(keyInput, 'base64');
    } catch (error) {
      this.logger.warn(
        'Failed to decode encryption key from base64, falling back to utf8 interpretation',
      );
      derivedKey = Buffer.from(keyInput, 'utf8');
    }

    if (derivedKey.length !== 32) {
      const normalized = Buffer.alloc(32);
      derivedKey.copy(normalized);
      this.logger.warn(
        `Encryption key normalized to 32 bytes (was ${derivedKey.length})`,
      );
      derivedKey = normalized;
    }

    this.key = derivedKey;
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return [
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext.toString('base64'),
    ].join('.');
  }

  decrypt(payload: string): string {
    const [ivB64, tagB64, dataB64] = payload.split('.');
    if (!ivB64 || !tagB64 || !dataB64) {
      throw new Error('Invalid encrypted payload structure');
    }
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(dataB64, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }
}
