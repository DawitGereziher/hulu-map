import type { FastifyInstance } from "fastify";
import { config } from "../config.js";

/** Decode Google/Valhalla encoded polyline (precision 6 for Valhalla, 5 for VROOM). */
function decodePolyline(encoded: string, precision = 6): [number, number][] {
  const factor = Math.pow(10, precision);
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push([lon / factor, lat / factor]);
  }
  return coords;
}

interface RouteRequestBody {
  locations: Array<{ lat: number; lon: number; type?: string }>;
  costing?: "auto" | "bicycle" | "pedestrian" | "bus" | "truck" | "motorcycle";
  directions_options?: { units?: "kilometers" | "miles"; language?: string };
}

export async function registerRoutingRoutes(app: FastifyInstance): Promise<void> {
  // Single or multi-waypoint turn-by-turn route (Valhalla)
  app.post<{ Body: RouteRequestBody }>("/v1/route", async (req, reply) => {
    const body = req.body;
    if (!body?.locations || body.locations.length < 2) {
      return reply.code(400).send({ error: "invalid_locations", message: "At least 2 locations are required." });
    }

    const payload = {
      locations: body.locations,
      costing: body.costing ?? "auto",
      directions_options: {
        units: body.directions_options?.units ?? "kilometers",
        language: body.directions_options?.language ?? "en-US",
      },
    };

    const upstream = await fetch(`${config.valhallaUrl}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await upstream.json()) as Record<string, unknown>;
    if (!upstream.ok) {
      return reply.code(upstream.status).send(data);
    }

    const trip = data.trip as {
      summary: { length: number; time: number };
      legs: Array<{ shape: string; summary: { length: number; time: number }; maneuvers: unknown[] }>;
    };

    const allCoords: [number, number][] = [];
    const legsGeoJson = trip.legs.map((leg, idx) => {
      const coords = decodePolyline(leg.shape, 6);
      allCoords.push(...coords);
      return {
        type: "Feature" as const,
        properties: { legIndex: idx, lengthKm: leg.summary.length, durationSec: leg.summary.time },
        geometry: { type: "LineString" as const, coordinates: coords },
      };
    });

    return {
      summary: {
        distanceKm: trip.summary.length,
        durationSec: trip.summary.time,
        durationMin: Math.round((trip.summary.time / 60) * 10) / 10,
      },
      geojson: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { distanceKm: trip.summary.length, durationSec: trip.summary.time },
            geometry: { type: "LineString", coordinates: allCoords },
          },
        ],
      },
      legsGeoJson,
      maneuvers: trip.legs.flatMap((l) => l.maneuvers),
    };
  });

  // Distance / Duration Matrix (Valhalla)
  app.post("/v1/matrix", async (req, reply) => {
    const upstream = await fetch(`${config.valhallaUrl}/sources_to_targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    const data = await upstream.json();
    return reply.code(upstream.status).send(data);
  });

  // Reachability Isochrones (Valhalla)
  app.post("/v1/isochrone", async (req, reply) => {
    const upstream = await fetch(`${config.valhallaUrl}/isochrone`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    const data = await upstream.json();
    return reply.code(upstream.status).send(data);
  });

  // Multi-Stop / Multi-Vehicle Route Optimization (VROOM + Valhalla)
  app.post("/v1/optimize", async (req, reply) => {
    const upstream = await fetch(`${config.vroomUrl}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = (await upstream.json()) as {
      code?: number;
      error?: string;
      summary?: Record<string, unknown>;
      unassigned?: unknown[];
      routes?: Array<{
        vehicle: number;
        cost: number;
        distance?: number;
        duration: number;
        geometry?: string;
        steps: unknown[];
      }>;
    };

    if (!upstream.ok) {
      return reply.code(upstream.status).send(data);
    }

    const routeFeatures = (data.routes ?? [])
      .filter((r) => typeof r.geometry === "string" && r.geometry.length > 0)
      .map((r) => ({
        type: "Feature" as const,
        properties: {
          vehicle: r.vehicle,
          distanceMeters: r.distance ?? 0,
          durationSec: r.duration,
          durationMin: Math.round((r.duration / 60) * 10) / 10,
        },
        geometry: {
          type: "LineString" as const,
          coordinates: decodePolyline(r.geometry!, 5),
        },
      }));

    return {
      ...data,
      geojson: {
        type: "FeatureCollection",
        features: routeFeatures,
      },
    };
  });

  // Industry Standard Multi-Store Pickup & Delivery (PDP) Fleet Optimization
  // Accepts 'drivers' / 'vehicles' and 'shipments' / 'orders'
  app.post("/v1/optimize/shipments", async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    const rawDrivers = (body.drivers || body.vehicles || []) as Array<Record<string, unknown>>;
    const rawShipments = (body.shipments || body.orders || []) as Array<Record<string, unknown>>;

    if (!rawDrivers.length || !rawShipments.length) {
      return reply.code(400).send({
        error: "invalid_payload",
        message: "At least 1 'drivers' (or 'vehicles') and 1 'shipments' (or 'orders') are required."
      });
    }

    // Map string/number driver and shipment IDs to numeric VROOM IDs
    const driverIdMap = new Map<number, string>();
    const shipmentIdMap = new Map<number, string>();

    const vroomVehicles = rawDrivers.map((d, idx) => {
      const numericId = idx + 1;
      const strId = String(d.id || `driver-${numericId}`);
      driverIdMap.set(numericId, strId);

      const startLoc = (d.start_location || d.start) as { lat: number; lon: number } | [number, number];
      const endLoc = (d.end_location || d.end) as { lat: number; lon: number } | [number, number] | undefined;

      const startCoords: [number, number] = Array.isArray(startLoc)
        ? [startLoc[0], startLoc[1]]
        : [startLoc.lon, startLoc.lat];

      const vehicle: Record<string, unknown> = {
        id: numericId,
        profile: d.profile || "auto",
        start: startCoords,
        capacity: Array.isArray(d.capacity) ? d.capacity : [999]
      };
      if (Array.isArray(d.time_window)) vehicle.time_window = d.time_window;

      return vehicle;
    });

    const vroomShipments = rawShipments.map((s, idx) => {
      const numericId = idx + 1;
      const strId = String(s.id || `order-${numericId}`);
      shipmentIdMap.set(numericId, strId);

      const pickupRaw = (s.pickup || {}) as Record<string, unknown>;
      const deliveryRaw = (s.delivery || {}) as Record<string, unknown>;

      const pLoc = (pickupRaw.location || pickupRaw) as { lat: number; lon: number } | [number, number];
      const dLoc = (deliveryRaw.location || deliveryRaw) as { lat: number; lon: number } | [number, number];

      const pCoords: [number, number] = Array.isArray(pLoc) ? [pLoc[0], pLoc[1]] : [pLoc.lon, pLoc.lat];
      const dCoords: [number, number] = Array.isArray(dLoc) ? [dLoc[0], dLoc[1]] : [dLoc.lon, dLoc.lat];

      const shipmentObj: Record<string, unknown> = {
        amount: Array.isArray(s.amount) ? s.amount : [1],
        pickup: {
          id: numericId,
          description: (s.label || pickupRaw.label || `Pickup ${strId}`) as string,
          location: pCoords,
          service: Number(pickupRaw.service_duration_sec || pickupRaw.service || 300)
        },
        delivery: {
          id: numericId,
          description: (s.label || deliveryRaw.label || `Delivery ${strId}`) as string,
          location: dCoords,
          service: Number(deliveryRaw.service_duration_sec || deliveryRaw.service || 300)
        }
      };

      return shipmentObj;
    });

    const vroomPayload = {
      vehicles: vroomVehicles,
      shipments: vroomShipments,
      options: { g: true }
    };

    const upstream = await fetch(`${config.vroomUrl}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(vroomPayload),
    });

    const data = (await upstream.json()) as {
      code?: number;
      error?: string;
      summary?: Record<string, unknown>;
      unassigned?: Array<{ id: number; reason?: string }>;
      routes?: Array<{
        vehicle: number;
        cost: number;
        distance?: number;
        duration: number;
        geometry?: string;
        steps: Array<Record<string, unknown>>;
      }>;
    };

    if (!upstream.ok) {
      return reply.code(upstream.status).send(data);
    }

    const ROUTE_COLORS = ["#1a73e8", "#ea4335", "#34a853", "#ff6d00", "#9c27b0"];

    const routeFeatures: Array<Record<string, unknown>> = [];
    const normalizedRoutes = (data.routes || []).map((r, idx) => {
      const driverStrId = driverIdMap.get(r.vehicle) || `driver-${r.vehicle}`;
      const coords = typeof r.geometry === "string" && r.geometry.length > 0 ? decodePolyline(r.geometry, 5) : [];

      if (coords.length > 0) {
        routeFeatures.push({
          type: "Feature",
          properties: {
            driver_id: driverStrId,
            vehicle_numeric_id: r.vehicle,
            color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
            distanceMeters: r.distance ?? 0,
            durationSec: r.duration,
            durationMin: Math.round(((r.duration || 0) / 60) * 10) / 10
          },
          geometry: {
            type: "LineString",
            coordinates: coords
          }
        });
      }

      const steps = (r.steps || []).map((step) => {
        const stepType = step.type as string;
        const jobId = Number(step.job || step.id);
        const shipmentStrId = shipmentIdMap.get(jobId) || `order-${jobId}`;

        return {
          type: stepType,
          shipment_id: ["pickup", "delivery"].includes(stepType) ? shipmentStrId : undefined,
          location: step.location ? { lon: (step.location as [number, number])[0], lat: (step.location as [number, number])[1] } : undefined,
          arrival_sec: step.arrival,
          duration_sec: step.duration,
          service_sec: step.service,
          waiting_time_sec: step.waiting_time,
          load_after: step.load
        };
      });

      return {
        driver_id: driverStrId,
        summary: {
          distance_km: Math.round(((r.distance || 0) / 1000) * 100) / 100,
          duration_min: Math.round(((r.duration || 0) / 60) * 10) / 10,
          steps_count: steps.length
        },
        steps
      };
    });

    const normalizedUnassigned = (data.unassigned || []).map((u) => ({
      shipment_id: shipmentIdMap.get(u.id) || `order-${u.id}`,
      reason: u.reason || "no_driver_available"
    }));

    return {
      summary: {
        total_drivers_assigned: normalizedRoutes.length,
        total_shipments_assigned: rawShipments.length - normalizedUnassigned.length,
        total_unassigned: normalizedUnassigned.length,
        total_distance_km: Math.round((((data.summary?.distance as number) || 0) / 1000) * 100) / 100,
        total_duration_min: Math.round((((data.summary?.duration as number) || 0) / 60) * 10) / 10,
      },
      routes: normalizedRoutes,
      unassigned: normalizedUnassigned,
      geojson: {
        type: "FeatureCollection",
        features: routeFeatures,
      }
    };
  });

  // Alias endpoint for pickup-delivery
  app.post("/v1/optimize/pickup-delivery", async (req, reply) => {
    return app.inject({
      method: "POST",
      url: "/v1/optimize/shipments",
      payload: req.body as Record<string, unknown>,
      headers: req.headers as Record<string, string>
    }).then((res) => reply.code(res.statusCode).send(res.json()));
  });
}
