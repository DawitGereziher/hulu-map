import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import http from "node:http";
import https from "node:https";
import { config } from "../config.js";

function proxyRawHttp(req: FastifyRequest, reply: FastifyReply, targetUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = new URL(targetUrl);
    const transport = url.protocol === "https:" ? https : http;
    const headers: Record<string, string> = {};
    if (req.headers.range) headers["range"] = req.headers.range;
    if (req.headers["if-none-match"]) headers["if-none-match"] = req.headers["if-none-match"];
    if (req.headers["accept-encoding"]) headers["accept-encoding"] = String(req.headers["accept-encoding"]);

    const proxyReq = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname + url.search,
        method: req.method === "HEAD" ? "HEAD" : "GET",
        headers,
      },
      (proxyRes) => {
        const status = proxyRes.statusCode ?? 502;
        const passHeaders = [
          "content-type",
          "content-range",
          "content-encoding",
          "accept-ranges",
          "etag",
          "cache-control",
        ];

        reply.code(status);
        for (const h of passHeaders) {
          const val = proxyRes.headers[h];
          if (val !== undefined) {
            reply.header(h, val);
          }
        }

        if (req.method === "HEAD") {
          proxyRes.resume();
          reply.send();
          resolve();
          return;
        }

        reply.send(proxyRes);
        resolve();
      }
    );

    proxyReq.on("error", (err) => {
      reject(err);
    });
    proxyReq.end();
  });
}

import { gunzipSync } from "node:zlib";

export async function registerTileRoutes(app: FastifyInstance): Promise<void> {
  // Base vector tiles from tileserver-gl (decompressed cleanly to uncompressed application/x-protobuf)
  app.get<{ Params: { z: string; x: string; yFile: string } }>(
    "/v1/tiles/base/:z/:x/:yFile",
    async (req, reply) => {
      const { z, x, yFile } = req.params;
      const target = `${config.tileServerUrl}/data/ethiopia-shortbread-1.0/${z}/${x}/${yFile}`;

      try {
        const upstream = await fetch(target);
        if (!upstream.ok) {
          return reply.code(upstream.status).send({ error: "tile_not_found" });
        }
        const ab = await upstream.arrayBuffer();
        let buf = Buffer.from(ab);

        // Decompress GZIP if TileServer-GL returned gzipped PBF bytes
        if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
          try {
            buf = gunzipSync(buf);
          } catch {
            // Keep raw if gunzip fails
          }
        }

        reply.header("Content-Type", "application/x-protobuf");
        reply.header("Content-Length", String(buf.length));
        reply.header("Cache-Control", "public, max-age=3600");
        return reply.send(buf);
      } catch (err) {
        return reply.code(502).send({ error: "tileserver_unavailable" });
      }
    }
  );

  // Raster DEM elevation terrain tiles
  app.get<{ Params: { z: string; x: string; yFile: string } }>(
    "/v1/tiles/elevation/:z/:x/:yFile",
    async (req, reply) => {
      const { z, x, yFile } = req.params;
      const target = `https://tiles.versatiles.org/tiles/elevation-raster/${z}/${x}/${yFile}`;
      await proxyRawHttp(req, reply, target);
      return reply;
    }
  );

  // High-Resolution Satellite Raster Tiles (ESRI World Imagery / VersaTiles Satellite)
  app.get<{ Params: { z: string; x: string; yFile: string } }>(
    "/v1/tiles/satellite/:z/:x/:yFile",
    async (req, reply) => {
      const { z, x, yFile } = req.params;
      const yClean = yFile.replace(/\.(png|jpg|jpeg)$/i, "");
      const target = `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${yClean}/${x}`;
      await proxyRawHttp(req, reply, target);
      return reply;
    }
  );

  // Supplemental HOTOSM POIs PMTiles (supports HTTP Range Requests)
  app.route({
    method: ["GET", "HEAD"],
    url: "/v1/tiles/pois.pmtiles",
    handler: async (req, reply) => {
      const target = `${config.assetServerUrl}/data/hotosm_eth_points_of_interest_osm.pmtiles`;
      await proxyRawHttp(req, reply, target);
      return reply;
    },
  });

  // High-Precision Ethiopia Buildings PMTiles (supports HTTP Range Requests)
  app.route({
    method: ["GET", "HEAD"],
    url: "/v1/tiles/buildings.pmtiles",
    handler: async (req, reply) => {
      const target = `${config.assetServerUrl}/data/hotosm_eth_buildings.pmtiles`;
      await proxyRawHttp(req, reply, target);
      return reply;
    },
  });

  // Official UN-OCHA Ethiopia Kebele & Woreda Boundaries PMTiles (supports HTTP Range Requests)
  app.route({
    method: ["GET", "HEAD"],
    url: "/v1/tiles/kebeles.pmtiles",
    handler: async (req, reply) => {
      const target = `${config.assetServerUrl}/data/ethiopia_kebeles_boundaries.pmtiles`;
      await proxyRawHttp(req, reply, target);
      return reply;
    },
  });

  // Fonts & Sprites
  app.get<{ Params: { "*": string } }>("/v1/assets/*", async (req, reply) => {
    const assetPath = req.params["*"];
    const target = `${config.assetServerUrl}/assets/${assetPath}`;
    await proxyRawHttp(req, reply, target);
    return reply;
  });
}
