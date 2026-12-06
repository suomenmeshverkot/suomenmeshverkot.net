# Mesh API

Small Node service that subscribes to mesh MQTT brokers, keeps the current network state in
memory, and serves it to the website as JSON and a live Server-Sent Events stream.

```
MQTT broker(s) ──► sources/ (decode, decrypt, filter) ──► MeshStore ──► HTTP: /api/snapshot, /api/stream
```

- **Meshtastic**: protobuf `ServiceEnvelope` topics (`…/2/e/<channel>/<gateway>`, `…/2/map/`).
  Decrypts channels listed in `MESHTASTIC_CHANNEL_KEYS`, dedupes packets heard by several gateways,
  honours the sender's `ok_to_mqtt` opt-out, never touches PKI-encrypted DMs.
- **MeshCore**: not yet. Implement `MeshSource` (`src/sources/types.ts`), register it in
  `src/index.ts`. The data model already carries `network: 'meshtastic' | 'meshcore'`.

Shared response types live in [`../shared/mesh.ts`](../shared/mesh.ts) and are used by the frontend too.

## API

| Route | Description |
| --- | --- |
| `GET /api/health` | Uptime, stream clients, MQTT source status |
| `GET /api/snapshot` | All nodes, recent packets, stats |
| `GET /api/nodes/:network/:id` | One node, e.g. `/api/nodes/meshtastic/!a1b2c3d4` |
| `GET /api/stream` | SSE. First event `snapshot`, then `node`, `nodeRemoved`, `packet`, `stats` |
| `GET /api/stream?only=stats` | SSE with only `stats` events, first one immediately (home page) |
| `GET /api/stats` | Stats only |

Node updates are coalesced to at most one event per node per second; `stats` is sent every 10 s.

## Develop

Requires Node 24.12+ (runs the `.ts` files directly, no build step).

```sh
cd server
cp .env.example .env   # set MESHTASTIC_MQTT_URL etc.
npm install
npm run dev            # http://localhost:8080, restarts on change
npm test
npm run type-check
```

Run the frontend with `npm run dev` in the repo root; Vite proxies `/api` to `localhost:8080`.

## Deploy (Docker on a VPS)

```sh
cd server
cp .env.example .env   # production values
docker compose up -d --build
docker compose logs -f
```

State is saved to the `mesh-api-data` volume every minute and on shutdown.

Licensing note: `@meshtastic/protobufs` is GPL-3.0. Building and running the image yourself is
fine; if you ever publish the built image (e.g. to a registry), it contains that package, so the
GPL's distribution terms apply.

The container listens on `127.0.0.1:8080`. Terminate TLS with a reverse proxy, e.g. Caddy (handles
SSE without extra config):

```
api.suomenmeshverkot.net {
	reverse_proxy 127.0.0.1:8080
}
```

nginx needs buffering off for the stream:

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Connection '';
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

Then build the frontend with `VITE_API_BASE=https://api.suomenmeshverkot.net` (repo variable used by
the GitHub Pages workflow) and add that origin's site to `CORS_ORIGINS`.

## Privacy defaults

- Text messages are not published unless `EXPOSE_TEXT_MESSAGES=true`, and then only public broadcasts.
- `MAX_POSITION_PRECISION_BITS` coarsens positions on top of what the node already chose to share.
- `NODE_DENYLIST` removes nodes on request.
