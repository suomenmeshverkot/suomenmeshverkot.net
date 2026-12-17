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

### Node registry (QR labels)

Owners register a node at `/lappu`, confirm by email, then print a label whose QR code opens
`/n/<code>` (owner-entered info + live state + a contact form relayed by email). Stored in SQLite
(`REGISTRY_DB`, built-in `node:sqlite`). Forms are protected by a proof-of-work challenge
(ALTCHA-style, no third-party captcha) plus per-IP / per-node rate limits.

| Route | Description |
| --- | --- |
| `GET /api/pow` | Anti-spam challenge; every POST below needs a solved one in `pow` |
| `POST /api/registrations` | Register; emails a confirm/manage link `…/hallinta/<code>?vahvista=1#t=<token>` |
| `GET /api/registrations/:code` | Public profile + `live` node state (confirmed registrations only) |
| `POST /api/manage-link` | Email one manage link `…/hallinta#t=<token>` for an address (same answer whether it exists) |
| `GET /api/manage` | All of the token's email's nodes, confirmed or not (`Authorization: Bearer <token>`) |
| `GET/PUT/DELETE /api/manage/:code` | Owner view/edit/delete of one of those nodes |
| `POST /api/manage/:code/confirm` | Confirm a registration, making it public |
| `POST /api/contact/:code` | Relay a message to the owner (`Reply-To` = sender); owner email never exposed |

- A node can have only one confirmed owner; unconfirmed registrations are deleted after 48 h.
- Codes are 6 chars Crockford base32, one per node; that is what the label links to.
- A manage token belongs to an email address and covers all of its nodes. Tokens are stored hashed
  and expire after 7 days. A token never confirms anything by itself: the registration email's
  link confirms its own node, other pending nodes are confirmed with a button. Relayed contact
  emails carry no token, so forwarding one does not hand out access.
- Without `SMTP_URL`, emails are printed to the log (handy in dev: copy the link from there).

## Develop

Requires Node 24.12+ (runs the `.ts` files directly, no build step).

```sh
cd server
cp .env.example .env   # set MESHTASTIC_MQTT_URL etc. (PUBLIC_SITE_URL=http://localhost:5173)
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

State is saved to the `mesh-api-data` volume every minute and on shutdown. The registry database
(`/data/registry.db`) lives on the same volume: back it up, it holds owners' registrations.

For the registry in production set `SMTP_URL` (+ `SMTP_USER`/`SMTP_PASS`), `MAIL_FROM` (a domain with SPF/DKIM so mail isn't
spam-foldered), `POW_SECRET` and `TRUST_PROXY=true` behind Caddy/nginx.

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
- `NODE_DENYLIST` removes nodes on request and blocks registering them.
- Registry: owner emails are never returned by public routes; contact messages are relayed, not stored.
