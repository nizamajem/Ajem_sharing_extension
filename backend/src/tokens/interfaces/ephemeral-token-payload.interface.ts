export interface EphemeralTokenPayload {
  sub: string;
  orgId?: string;
  seatId?: string;
  jti: string;
  aud: string;
  exp: number;
  iat: number;
}
