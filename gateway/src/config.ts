export const config = {
  port: Number(process.env.PORT ?? 8090),
  authMode: (process.env.AUTH_MODE ?? "strict") as "local" | "strict",
  adminSecret: process.env.ADMIN_SECRET ?? "hulu-admin-dev-secret-change-in-prod",
  tileServerUrl: process.env.TILE_SERVER_URL ?? "http://localhost:8080",
  assetServerUrl: process.env.ASSET_SERVER_URL ?? "http://localhost:8081",
  valhallaUrl: process.env.VALHALLA_URL ?? "http://localhost:8002",
  vroomUrl: process.env.VROOM_URL ?? "http://localhost:3001",
  photonUrl: process.env.PHOTON_URL ?? "http://localhost:2322",
  stylesDir: process.env.STYLES_DIR ?? "/app/styles",
  viewerDir: process.env.VIEWER_DIR ?? "/app/viewer",
  dbPath: process.env.DB_PATH ?? "./data/gateway.db",
};
