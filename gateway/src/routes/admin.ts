import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { createTenantWithKey, db } from "../db.js";

function requireAdmin(req: FastifyRequest, reply: FastifyReply): boolean {
  const secret = req.headers["x-admin-secret"];
  if (secret !== config.adminSecret) {
    reply.code(403).send({ error: "forbidden", message: "Valid X-Admin-Secret header required." });
    return false;
  }
  return true;
}

export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/admin/plans", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const plans = db.prepare("SELECT * FROM plans ORDER BY price_usd_cents ASC").all();
    return { plans };
  });

  app.get("/v1/admin/tenants", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const tenants = db
      .prepare(
        `SELECT t.id AS tenantId, t.name, t.plan_id AS planId, t.status, t.created_at AS createdAt,
                k.id AS keyId, k.key_prefix AS keyPrefix, k.label, k.active
         FROM tenants t
         LEFT JOIN api_keys k ON k.tenant_id = t.id
         ORDER BY t.created_at DESC`
      )
      .all();
    return { tenants };
  });

  app.post<{ Body: { name: string; planId?: string } }>("/v1/admin/tenants", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const name = req.body?.name?.trim();
    const planId = req.body?.planId ?? "free";
    if (!name) {
      return reply.code(400).send({ error: "invalid_name", message: "Tenant 'name' is required." });
    }
    const created = createTenantWithKey(name, planId);
    return reply.code(201).send(created);
  });

  app.delete<{ Params: { keyId: string } }>("/v1/admin/keys/:keyId", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const { keyId } = req.params;
    db.prepare("UPDATE api_keys SET active = 0 WHERE id = ?").run(keyId);
    return { status: "revoked", keyId };
  });

  app.get("/v1/admin/usage", async (req, reply) => {
    if (!requireAdmin(req, reply)) return;
    const summary = db
      .prepare(
        `SELECT tenant_id AS tenantId, endpoint_group AS endpointGroup, COUNT(*) AS requests
         FROM usage_events
         GROUP BY tenant_id, endpoint_group
         ORDER BY requests DESC`
      )
      .all();
    return { summary };
  });
}
