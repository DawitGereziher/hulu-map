import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { config } from "./config.js";

mkdirSync(dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    rate_limit_rpm INTEGER NOT NULL,
    monthly_quota INTEGER NOT NULL,
    price_usd_cents INTEGER NOT NULL DEFAULT 0
      );

  CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    plan_id TEXT NOT NULL REFERENCES plans(id),
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL DEFAULT 'default',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS usage_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL,
    endpoint_group TEXT NOT NULL,
    method TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_usage_tenant_date
    ON usage_events(tenant_id, created_at);
`);

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

function seedDefaults(): void {
  const insertPlan = db.prepare(`
    INSERT OR IGNORE INTO plans (id, name, rate_limit_rpm, monthly_quota, price_usd_cents)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertPlan.run("free", "Free Local / Sandbox", 600, 100000, 0);
  insertPlan.run("pro", "Pro Ethiopia SaaS", 6000, 2500000, 4900);
  insertPlan.run("enterprise", "Enterprise Fleet", 60000, 50000000, 19900);

  db.prepare(`
    INSERT OR IGNORE INTO tenants (id, name, plan_id, status)
    VALUES ('local-dev', 'Local Development Project', 'enterprise', 'active')
  `).run();

  const devKey = "hm_dev_local_ethiopia_2026";
  db.prepare(`
    INSERT OR IGNORE INTO api_keys (id, tenant_id, key_prefix, key_hash, label, active)
    VALUES ('key-local-dev', 'local-dev', 'hm_dev_local', ?, 'Default Local Key', 1)
  `).run(hashApiKey(devKey));
}

seedDefaults();

export interface TenantContext {
  tenantId: string;
  planId: string;
  rateLimitRpm: number;
  monthlyQuota: number;
}

const lookupKeyStmt = db.prepare(`
  SELECT t.id AS tenantId, t.plan_id AS planId, p.rate_limit_rpm AS rateLimitRpm, p.monthly_quota AS monthlyQuota
  FROM api_keys k
  JOIN tenants t ON t.id = k.tenant_id
  JOIN plans p ON p.id = t.plan_id
  WHERE k.key_hash = ? AND k.active = 1 AND t.status = 'active'
`);

const localTenantStmt = db.prepare(`
  SELECT t.id AS tenantId, t.plan_id AS planId, p.rate_limit_rpm AS rateLimitRpm, p.monthly_quota AS monthlyQuota
  FROM tenants t
  JOIN plans p ON p.id = t.plan_id
  WHERE t.id = 'local-dev'
`);

export function resolveTenantByKey(rawKey: string): TenantContext | null {
  const row = lookupKeyStmt.get(hashApiKey(rawKey)) as TenantContext | undefined;
  return row ?? null;
}

export function getLocalTenant(): TenantContext {
  return localTenantStmt.get() as unknown as TenantContext;
}

const insertUsageStmt = db.prepare(`
  INSERT INTO usage_events (tenant_id, endpoint_group, method, status_code)
  VALUES (?, ?, ?, ?)
`);

export function recordUsage(tenantId: string, endpointGroup: string, method: string, statusCode: number): void {
  insertUsageStmt.run(tenantId, endpointGroup, method, statusCode);
}

export function createTenantWithKey(name: string, planId: string): { tenantId: string; apiKey: string } {
  const tenantId = `ten_${randomBytes(6).toString("hex")}`;
  const rawKey = `hm_live_${randomBytes(18).toString("hex")}`;
  const keyId = `key_${randomBytes(6).toString("hex")}`;

  db.prepare(`INSERT INTO tenants (id, name, plan_id) VALUES (?, ?, ?)`).run(tenantId, name, planId);
  db.prepare(`
    INSERT INTO api_keys (id, tenant_id, key_prefix, key_hash, label)
    VALUES (?, ?, ?, ?, 'primary')
  `).run(keyId, tenantId, rawKey.slice(0, 14), hashApiKey(rawKey));

  return { tenantId, apiKey: rawKey };
}
