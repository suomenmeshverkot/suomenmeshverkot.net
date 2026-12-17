// HTTP routes for the node registry (QR labels, node pages, contact relay).
//
//   GET    /api/pow                    proof-of-work challenge for the forms below
//   POST   /api/registrations          register a node; emails a confirm/manage link
//   GET    /api/registrations/:code    public node page data (confirmed registrations only)
//   POST   /api/manage-link            email a fresh manage link for an address
//   GET    /api/manage                 owner's nodes (Authorization: Bearer <token>)
//   GET    /api/manage/:code           one of the owner's nodes
//   POST   /api/manage/:code/confirm   confirm a registration, making it public
//   PUT    /api/manage/:code           update profile
//   DELETE /api/manage/:code           delete registration
//   POST   /api/contact/:code          relay a message to the owner by email
//
// A manage token belongs to an email address and covers all of its nodes. Each node keeps its own
// code, which is what the printed label links to.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  ApiError,
  ManageOverview,
  PrivateNodeProfile,
  PublicNodeProfile,
} from '../../shared/mesh.ts'
import { clientIp, HttpError, readJson, sendJson } from './http-util.ts'
import { log } from './log.ts'
import type { Mailer } from './mail.ts'
import type { Pow } from './pow.ts'
import { RateLimiter } from './ratelimit.ts'
import {
  ConflictError,
  normalizeCode,
  normalizeEmail,
  parseProfileInput,
  type Registry,
  ValidationError,
} from './registry.ts'
import type { MeshStore } from './store.ts'

export interface RegistryHttpDeps {
  registry: Registry
  store: MeshStore
  mailer: Mailer
  pow: Pow
  /** Public site origin used in emailed links, e.g. https://suomenmeshverkot.net */
  siteUrl: string
  trustProxy: boolean
}

const MINUTE = 60_000
const SENDER_NAME_MAX = 60
const MESSAGE_MIN = 10
const MESSAGE_MAX = 2000

export type RegistryHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
) => Promise<boolean>

export function createRegistryHandler(deps: RegistryHttpDeps): {
  handle: RegistryHandler
  prune: () => void
} {
  const { registry, store, mailer, pow } = deps
  const site = deps.siteUrl.replace(/\/$/, '')

  const limits = {
    pow: new RateLimiter(60, 10 * MINUTE),
    writesPerIp: new RateLimiter(20, 10 * MINUTE),
    contactPerCode: new RateLimiter(5, 60 * MINUTE),
    linksPerEmail: new RateLimiter(3, 60 * MINUTE),
  }

  /** The owner's overview, or one node's page with `code`; `confirm` confirms that node on open. */
  const manageUrl = (token: string, code?: string, confirm = false) =>
    `${site}/hallinta${code ? `/${code}` : ''}${confirm ? '?vahvista=1' : ''}#t=${token}`
  const nodeUrl = (code: string) => `${site}/n/${code}`

  function toPublic(profile: PrivateNodeProfile): PublicNodeProfile {
    const { email: _email, confirmed: _confirmed, ...rest } = profile
    return { ...rest, live: store.getNode(profile.network, profile.nodeId) }
  }

  const toOwner = (profile: PrivateNodeProfile): PrivateNodeProfile => ({
    ...profile,
    live: store.getNode(profile.network, profile.nodeId),
  })

  function fail(res: ServerResponse, status: number, error: string, field?: string): true {
    const body: ApiError = field ? { error, field } : { error }
    sendJson(res, status, body)
    return true
  }

  function requirePow(body: Record<string, unknown>): void {
    if (!pow.verify(body.pow))
      throw new HttpError(400, 'Roskapostitarkistus epäonnistui, yritä uudelleen.')
  }

  function limit(limiter: RateLimiter, key: string): void {
    if (!limiter.take(key)) throw new HttpError(429, 'Liian monta pyyntöä, yritä myöhemmin.')
  }

  function bearer(req: IncomingMessage): string {
    const match = /^Bearer\s+(\S+)$/.exec(req.headers.authorization ?? '')
    if (!match) throw new HttpError(401, 'Hallintalinkki puuttuu.')
    return match[1]!
  }

  async function register(req: IncomingMessage, res: ServerResponse, ip: string) {
    limit(limits.writesPerIp, ip)
    const body = await readJson(req)
    requirePow(body)
    const input = parseProfileInput(body)
    const email = normalizeEmail(body.email)
    if (store.isDenied(input.nodeId)) throw new HttpError(403, 'Tätä nodea ei voi rekisteröidä.')
    const { code, token } = registry.create(input, email)
    try {
      await mailer.send({
        to: email,
        subject: `Vahvista noden ${input.name} rekisteröinti`,
        text: [
          'Hei!',
          '',
          `Rekisteröit noden ${input.name} (${input.nodeId}) Suomen Meshverkkojen nodehakemistoon.`,
          'Vahvista rekisteröinti ja tulosta noden lappu avaamalla tämä linkki:',
          '',
          manageUrl(token, code, true),
          '',
          'Linkki on voimassa 7 päivää. Samalla linkillä näet kaikki sähköpostiisi rekisteröidyt',
          'nodet ja voit muokata tai poistaa niiden tietoja.',
          '',
          'Jos et tehnyt rekisteröintiä, voit jättää viestin huomiotta. Vahvistamaton',
          'rekisteröinti poistuu automaattisesti 48 tunnin kuluttua.',
          '',
          '– Suomen Meshverkot',
        ].join('\n'),
      })
    } catch (err) {
      log.error('Registration mail failed:', (err as Error).message)
      registry.delete(code)
      throw new HttpError(502, 'Sähköpostin lähetys epäonnistui. Yritä myöhemmin uudelleen.')
    }
    sendJson(res, 202, { ok: true })
  }

  async function sendManageLinks(req: IncomingMessage, res: ServerResponse, ip: string) {
    limit(limits.writesPerIp, ip)
    const body = await readJson(req)
    requirePow(body)
    const email = normalizeEmail(body.email)
    // Always answer the same way so the form cannot be used to test which addresses exist.
    sendJson(res, 202, { ok: true })
    if (!limits.linksPerEmail.take(email.toLowerCase())) return
    const nodes = registry.listOwned(email)
    if (nodes.length === 0) return
    mailer
      .send({
        to: email,
        subject: 'Nodejesi hallintalinkki',
        text: [
          'Hei!',
          '',
          'Tällä linkillä hallitset kaikkia sähköpostiisi rekisteröityjä nodeja:',
          '',
          manageUrl(registry.issueToken(email)),
          '',
          'Linkki on voimassa 7 päivää. Rekisteröidyt nodet:',
          '',
          ...nodes.map((n) => `- ${n.name} (${n.nodeId})`),
          '',
          'Jos et pyytänyt linkkiä, voit jättää viestin huomiotta.',
          '',
          '– Suomen Meshverkot',
        ].join('\n'),
      })
      .catch((err: Error) => log.error('Manage link mail failed:', err.message))
  }

  function session(req: IncomingMessage): string {
    const email = registry.session(bearer(req))
    if (!email) throw new HttpError(401, 'Hallintalinkki on vanhentunut tai virheellinen.')
    return email
  }

  function overview(req: IncomingMessage, res: ServerResponse) {
    const email = session(req)
    const body: ManageOverview = { email, nodes: registry.listOwned(email).map(toOwner) }
    sendJson(res, 200, body)
  }

  async function manage(req: IncomingMessage, res: ServerResponse, code: string, action?: string) {
    const owned = registry.getOwned(session(req), code)
    if (!owned) throw new HttpError(404, 'Nodea ei löytynyt.')
    if (action === 'confirm') {
      if (req.method !== 'POST') throw new HttpError(405, 'method not allowed')
      return sendJson(res, 200, toOwner(registry.confirm(code)))
    }
    if (req.method === 'GET') return sendJson(res, 200, toOwner(owned))
    if (req.method === 'PUT')
      return sendJson(
        res,
        200,
        toOwner(registry.update(code, parseProfileInput(await readJson(req)))),
      )
    if (req.method === 'DELETE') {
      registry.delete(code)
      res.writeHead(204)
      return res.end()
    }
    throw new HttpError(405, 'method not allowed')
  }

  async function contact(req: IncomingMessage, res: ServerResponse, code: string, ip: string) {
    limit(limits.writesPerIp, ip)
    const body = await readJson(req)
    requirePow(body)
    const profile = registry.getPublic(code)
    if (!profile || !profile.contactEnabled)
      throw new HttpError(404, 'Omistajaan ei voi ottaa yhteyttä tämän sivun kautta.')
    // Bots fill every field; pretend success so they learn nothing.
    if (typeof body.website === 'string' && body.website !== '')
      return sendJson(res, 202, { ok: true })

    const senderName =
      typeof body.senderName === 'string' ? body.senderName.trim().replace(/\s+/g, ' ') : ''
    if (!senderName || senderName.length > SENDER_NAME_MAX)
      throw new ValidationError('senderName', `Anna nimi (enintään ${SENDER_NAME_MAX} merkkiä).`)
    const senderEmail = normalizeEmail(body.senderEmail)
    const message = typeof body.message === 'string' ? body.message.trim() : ''
    if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX)
      throw new ValidationError('message', `Viestin pituus ${MESSAGE_MIN}–${MESSAGE_MAX} merkkiä.`)
    limit(limits.contactPerCode, code)

    try {
      await mailer.send({
        to: profile.email,
        replyTo: `"${senderName.replace(/["\\]/g, '')}" <${senderEmail}>`,
        subject: `Viesti nodestasi ${profile.name}`,
        text: [
          `${senderName} lähetti viestin nodestasi ${profile.name} (${profile.nodeId})`,
          `sivun ${nodeUrl(code)} kautta:`,
          '',
          '----------------------------------------',
          message,
          '----------------------------------------',
          '',
          `Vastaa tähän viestiin, niin vastaus menee lähettäjälle (${senderEmail}).`,
          'Lähettäjä ei näe sähköpostiosoitettasi, ellet vastaa.',
          '',
          'Etkö halua viestejä? Poista yhteydenottolomake käytöstä noden tiedoista.',
          `Hallintalinkin saat sähköpostiisi osoitteesta ${site}/lappu`,
          '',
          '– Suomen Meshverkot',
        ].join('\n'),
      })
    } catch (err) {
      log.error('Contact mail failed:', (err as Error).message)
      throw new HttpError(502, 'Viestin lähetys epäonnistui. Yritä myöhemmin uudelleen.')
    }
    sendJson(res, 202, { ok: true })
  }

  async function route(
    req: IncomingMessage,
    res: ServerResponse,
    pathname: string,
  ): Promise<boolean> {
    const method = req.method ?? 'GET'
    const ip = clientIp(req, deps.trustProxy)

    if (pathname === '/api/pow' && method === 'GET') {
      limit(limits.pow, ip)
      sendJson(res, 200, pow.create())
      return true
    }
    if (pathname === '/api/registrations' && method === 'POST') {
      await register(req, res, ip)
      return true
    }
    if (pathname === '/api/manage-link' && method === 'POST') {
      await sendManageLinks(req, res, ip)
      return true
    }

    if (pathname === '/api/manage' && method === 'GET') {
      overview(req, res)
      return true
    }

    const match = /^\/api\/(registrations|manage|contact)\/([^/]+)(?:\/(confirm))?$/.exec(pathname)
    if (!match) return false
    // Only the manage routes have sub-actions.
    if (match[3] && match[1] !== 'manage') return false
    const code = normalizeCode(decodeURIComponent(match[2]!))
    if (!code) return fail(res, 404, 'Nodea ei löytynyt.')

    switch (match[1]) {
      case 'registrations': {
        if (method !== 'GET' && method !== 'HEAD') return false
        const profile = registry.getPublic(code)
        if (!profile) return fail(res, 404, 'Nodea ei löytynyt.')
        sendJson(res, 200, toPublic(profile))
        return true
      }
      case 'manage':
        await manage(req, res, code, match[3])
        return true
      case 'contact':
        if (method !== 'POST') return false
        await contact(req, res, code, ip)
        return true
    }
    return false
  }

  async function handle(req: IncomingMessage, res: ServerResponse, pathname: string) {
    try {
      return await route(req, res, pathname)
    } catch (err) {
      if (res.headersSent) {
        res.destroy()
        return true
      }
      if (err instanceof ValidationError) return fail(res, 400, err.message, err.field)
      if (err instanceof ConflictError) return fail(res, 409, err.message, err.field)
      if (err instanceof HttpError) return fail(res, err.status, err.message)
      log.error('Registry request failed:', err)
      return fail(res, 500, 'Palvelinvirhe.')
    }
  }

  function prune(): void {
    registry.prune()
    pow.prune()
    for (const limiter of Object.values(limits)) limiter.prune()
  }

  return { handle, prune }
}
