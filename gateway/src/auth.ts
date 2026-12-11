import type { FastifyReply, FastifyRequest } from "fastify";
import { config } from "./config.js";
import { getLocalTenant, recordUsage, resolveTenantByKey, type TenantContext } from "./db.js";

declare module "fastify" {
  interface FastifyRequest {
    tenant?: TenantContext;
    apiKey?: string;
  }
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(tenant: TenantContext): { allowed: boolean; remaining: number; resetInSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  let bucket = rateBuckets.get(tenant.tenantId);

  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(tenant.tenantId, bucket);
  }

  bucket.count += 1;
  const remaining = Math.max(0, tenant.rateLimitRpm - bucket.count);
  const resetInSec = Math.ceil((bucket.resetAt - now) / 1000);
  return {
    allowed: bucket.count <= tenant.rateLimitRpm,
    remaining,
    resetInSec,
  };
}

export function extractApiKey(req: FastifyRequest): string | undefined {
  const headerKey = req.headers["x-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) return headerKey.trim();

  const query = req.query as Record<string, unknown> | undefined;
  if (query && typeof query.key === "string" && query.key.trim()) return query.key.trim();

  return undefined;
}

function classifyEndpoint(urlPath: string): string {
  if (urlPath.startsWith("/v1/tiles")) return "tiles";
  if (urlPath.startsWith("/v1/styles")) return "styles";
  if (urlPath.startsWith("/v1/assets")) return "assets";
  if (urlPath.startsWith("/v1/geocode") || urlPath.startsWith("/v1/reverse")) return "geocode";
  if (urlPath.startsWith("/v1/route") || urlPath.startsWith("/v1/matrix") || urlPath.startsWith("/v1/isochrone")) return "routing";
  if (urlPath.startsWith("/v1/optimize")) return "optimize";
  return "other";
}

export async function authAndMeterHook(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!req.url.startsWith("/v1/") || req.url.startsWith("/v1/admin")) {
    return;
  }

  const rawKey = extractApiKey(req);
  let tenant: TenantContext | null = rawKey ? resolveTenantByKey(rawKey) : null;

  if (!tenant) {
    if (config.authMode === "strict") {
      reply.code(401).send({
        error: "unauthorized",
        message: "Valid API key required via X-API-Key header or ?key= parameter.",
      });
      return;
    }
    tenant = getLocalTenant();
  }

  req.tenant = tenant;
  req.apiKey = rawKey;

  const rl = checkRateLimit(tenant);
  reply.header("X-RateLimit-Limit", String(tenant.rateLimitRpm));
  reply.header("X-RateLimit-Remaining", String(rl.remaining));
  reply.header("X-RateLimit-Reset", String(rl.resetInSec));

  if (!rl.allowed) {
    reply.code(429).send({
      error: "rate_limit_exceeded",
      message: `Rate limit of ${tenant.rateLimitRpm} req/min exceeded for plan '${tenant.planId}'.`,
    });
    return;
  }
}

export function attachUsageLogger(req: FastifyRequest, reply: FastifyReply): void {
  if (!req.tenant || !req.url.startsWith("/v1/") || req.url.startsWith("/v1/admin")) return;
  const group = classifyEndpoint(req.url);
  recordUsage(req.tenant.tenantId, group, req.method, reply.statusCode);
}
