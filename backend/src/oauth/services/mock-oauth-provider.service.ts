import { Injectable } from '@nestjs/common';
import { OAuthProfile } from '../interfaces/oauth-profile.interface';

export interface MockTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  profile: OAuthProfile;
  scopes: string[];
}

@Injectable()
export class MockOAuthProviderService {
  async exchangeCode(
    code: string,
    codeVerifier: string,
  ): Promise<MockTokenResponse> {
    // In a real provider you'd validate code+verifier; here we just echo them
    const normalizedCode = code || 'mock-code';
    return {
      accessToken: `mock-access-${normalizedCode}`,
      refreshToken: `mock-refresh-${normalizedCode}-${codeVerifier.slice(0, 8)}`,
      expiresIn: 3600,
      scopes: ['profile', 'email'],
      profile: {
        email: `demo+${normalizedCode}@example.com`,
        name: 'Demo User',
        providerId: normalizedCode,
        provider: 'mock',
      },
    };
  }
}
