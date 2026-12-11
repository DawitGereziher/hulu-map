import type { FastifyInstance } from "fastify";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { config } from "../config.js";

function rewriteStyleUrls(styleJson: string, baseUrl: string, apiKey?: string): string {
  const keySuffix = apiKey ? `?key=${encodeURIComponent(apiKey)}` : "";
  let out = styleJson.replaceAll("http://localhost:8090/v1", baseUrl);

  if (keySuffix) {
    out = out.replaceAll(
      `${baseUrl}/tiles/base/{z}/{x}/{y}.pbf`,
      `${baseUrl}/tiles/base/{z}/{x}/{y}.pbf${keySuffix}`
    );
    out = out.replaceAll(
      `${baseUrl}/assets/fonts/{fontstack}/{range}.pbf`,
      `${baseUrl}/assets/fonts/{fontstack}/{range}.pbf${keySuffix}`
    );
  }
  return out;
}

export async function registerStyleRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/styles", async () => {
    if (!existsSync(config.stylesDir)) {
      return { styles: [] };
    }
    const entries = readdirSync(config.stylesDir, { withFileTypes: true });
    const styles = entries
      .filter((e) => e.isDirectory() && existsSync(join(config.stylesDir, e.name, "ethiopia.json")))
      .map((e) => ({
        id: e.name,
        url: `/v1/styles/${e.name}.json`,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    return { styles };
  });

  app.get<{ Params: { styleFile: string } }>("/v1/styles/:styleFile", async (req, reply) => {
    const styleId = req.params.styleFile.replace(/\.json$/i, "").replace(/[^a-zA-Z0-9_-]/g, "");
    const filePath = join(config.stylesDir, styleId, "ethiopia.json");

    if (!existsSync(filePath)) {
      return reply.code(404).send({ error: "style_not_found", styleId });
    }

    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
    const host = (req.headers["x-forwarded-host"] as string) || req.headers.host || `localhost:${config.port}`;
    const baseUrl = `${proto}://${host}/v1`;

    const raw = readFileSync(filePath, "utf-8");
    const rewritten = rewriteStyleUrls(raw, baseUrl, req.apiKey);

    reply.header("Content-Type", "application/json; charset=utf-8");
    reply.header("Cache-Control", "public, max-age=300");
    return rewritten;
  });
}
