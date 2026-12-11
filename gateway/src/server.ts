import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { config } from "./config.js";
import { attachUsageLogger, authAndMeterHook } from "./auth.js";
import { registerStyleRoutes } from "./routes/styles.js";
import { registerTileRoutes } from "./routes/tiles.js";
import { registerGeocodeRoutes } from "./routes/geocode.js";
import { registerRoutingRoutes } from "./routes/routing.js";
import { registerAdminRoutes } from "./routes/admin.js";

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true,
  methods: ["GET", "POST", "HEAD", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Range", "X-API-Key", "X-Admin-Secret"],
  exposedHeaders: ["Content-Length", "Content-Range", "Accept-Ranges", "ETag", "X-RateLimit-Limit", "X-RateLimit-Remaining"],
});

if (existsSync(config.viewerDir)) {
  await app.register(fastifyStatic, {
    root: config.viewerDir,
    prefix: "/viewer/",
  });
}

app.addHook("onRequest", authAndMeterHook);
app.addHook("onResponse", async (req, reply) => {
  attachUsageLogger(req, reply);
});

app.get("/", async (_, reply) => reply.redirect("/viewer/"));
app.get("/favicon.ico", async (_, reply) => reply.code(204).send());

app.get("/health", async () => ({
  status: "ok",
  authMode: config.authMode,
  services: {
    tiles: config.tileServerUrl,
    assets: config.assetServerUrl,
    valhalla: config.valhallaUrl,
    vroom: config.vroomUrl,
    photon: config.photonUrl,
  },
}));

await registerStyleRoutes(app);
await registerTileRoutes(app);
await registerGeocodeRoutes(app);
await registerRoutingRoutes(app);
await registerAdminRoutes(app);

await app.listen({ port: config.port, host: "0.0.0.0" });
