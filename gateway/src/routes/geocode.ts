import type { FastifyInstance } from "fastify";
import { config } from "../config.js";

interface PhotonFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Record<string, unknown>;
}

function normalizePhotonFeatures(features: PhotonFeature[]) {
  return features.map((f) => {
    const p = f.properties ?? {};
    const [lon, lat] = f.geometry?.coordinates ?? [0, 0];
    const region = (p.state || p.region || "") as string;
    const zone = (p.county || p.zone || "") as string;
    const woreda = (p.district || p.woreda || "") as string;
    const kebele = (p.suburb || p.kebele || p.neighborhood || "") as string;
    const city = (p.city || p.town || p.village || "") as string;

    const parts = [p.name, p.street, kebele, woreda, zone, city, region, p.country || "Ethiopia"]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0);

    return {
      id: `${p.osm_type ?? "N"}-${p.osm_id ?? ""}`,
      name: (p.name as string) || parts[0] || "Unnamed Place",
      label: [...new Set(parts)].join(", "),
      city,
      woreda,
      kebele,
      region,
      country: (p.country as string) || "Ethiopia",
      category: (p.osm_value || p.osm_key || "place") as string,
      lat,
      lon,
      raw: p,
    };
  });
}

export async function registerGeocodeRoutes(app: FastifyInstance): Promise<void> {
  // Forward geocoding & fast autocomplete
  app.get<{
    Querystring: { q?: string; limit?: string; lat?: string; lon?: string; lang?: string };
  }>("/v1/geocode", async (req, reply) => {
    const q = (req.query.q ?? "").trim();
    if (!q) {
      return reply.code(400).send({ error: "missing_query", message: "Query parameter 'q' is required." });
    }

    const params = new URLSearchParams({
      q,
      limit: req.query.limit ?? "8",
      lat: req.query.lat ?? "9.03",
      lon: req.query.lon ?? "38.74",
    });
    if (req.query.lang) params.set("lang", req.query.lang);

    const upstream = await fetch(`${config.photonUrl}/api?${params.toString()}`);
    if (!upstream.ok) {
      return reply.code(502).send({ error: "geocoder_unavailable", status: upstream.status });
    }

    const data = (await upstream.json()) as { features?: PhotonFeature[] };
    const results = normalizePhotonFeatures(data.features ?? []);

    return {
      query: q,
      count: results.length,
      results,
      geojson: data,
    };
  });

  // Reverse geocoding
  app.get<{
    Querystring: { lat?: string; lon?: string };
  }>("/v1/reverse", async (req, reply) => {
    const { lat, lon } = req.query;
    if (!lat || !lon) {
      return reply.code(400).send({ error: "missing_coordinates", message: "'lat' and 'lon' are required." });
    }

    const params = new URLSearchParams({ lat, lon });
    const upstream = await fetch(`${config.photonUrl}/reverse?${params.toString()}`);
    if (!upstream.ok) {
      return reply.code(502).send({ error: "geocoder_unavailable", status: upstream.status });
    }

    const data = (await upstream.json()) as { features?: PhotonFeature[] };
    const results = normalizePhotonFeatures(data.features ?? []);

    return {
      lat: Number(lat),
      lon: Number(lon),
      result: results[0] ?? null,
      results,
    };
  });
}
