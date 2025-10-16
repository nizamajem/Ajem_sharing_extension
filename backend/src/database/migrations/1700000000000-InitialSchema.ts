import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" text NOT NULL UNIQUE,
        "name" text,
        "provider" text,
        "provider_id" text,
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "organizations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" text NOT NULL,
        "owner_id" uuid NOT NULL,
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_organizations_owner" FOREIGN KEY ("owner_id") REFERENCES "users" ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscriptions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid NOT NULL,
        "plan" text NOT NULL,
        "seats_count" integer NOT NULL,
        "next_billing_date" date,
        "status" text DEFAULT 'active',
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_subscriptions_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "seats" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid NOT NULL,
        "assigned_user_id" uuid,
        "status" text NOT NULL DEFAULT 'available',
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_seat_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_seat_user" FOREIGN KEY ("assigned_user_id") REFERENCES "users" ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "seat_assignments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "seat_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "revoked_at" timestamptz,
        "revoke_reason" text,
        "created_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_assignment_seat" FOREIGN KEY ("seat_id") REFERENCES "seats" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_assignment_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "oauth_tokens" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "provider" text NOT NULL,
        "encrypted_refresh_token" text NOT NULL,
        "scopes" text[],
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_oauth_token_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "oauth_sessions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "state" text UNIQUE NOT NULL,
        "code_verifier" text NOT NULL,
        "code_challenge" text NOT NULL,
        "provider" text NOT NULL,
        "redirect_uri" text NOT NULL,
        "requested_scopes" text[],
        "authorization_code" text,
        "extension_redirect_uri" text,
        "user_id" uuid,
        "expires_at" timestamptz NOT NULL,
        "consumed_at" timestamptz,
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_oauth_session_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ephemeral_tokens" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "jti" text UNIQUE NOT NULL,
        "user_id" uuid NOT NULL,
        "org_id" uuid,
        "seat_id" uuid,
        "issued_ip" text,
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        "revocation_reason" text,
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_ephemeral_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_ephemeral_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_ephemeral_seat" FOREIGN KEY ("seat_id") REFERENCES "seats" ("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "payments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid NOT NULL,
        "provider_session_id" text UNIQUE NOT NULL,
        "amount" numeric(12,2) NOT NULL,
        "provider_response" jsonb,
        "created_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_payment_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid,
        "user_id" uuid,
        "action" text NOT NULL,
        "metadata" jsonb,
        "ip_address" text,
        "created_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_audit_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE SET NULL,
        CONSTRAINT "fk_audit_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "org_members" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" text NOT NULL DEFAULT 'member',
        "status" text NOT NULL DEFAULT 'pending',
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_org_member_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_org_member_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_org_member" UNIQUE ("org_id", "user_id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "org_invites" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "org_id" uuid NOT NULL,
        "email" text,
        "token" text UNIQUE NOT NULL,
        "expires_at" timestamptz,
        "redeemed_at" timestamptz,
        "redeemed_by_user_id" uuid,
        "created_at" timestamptz DEFAULT now(),
        "updated_at" timestamptz DEFAULT now(),
        CONSTRAINT "fk_invite_org" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "org_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "org_invites"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ephemeral_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "oauth_sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "oauth_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "seat_assignments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "seats"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscriptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "organizations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
