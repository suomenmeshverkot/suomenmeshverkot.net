import nodemailer from 'nodemailer'
import type SMTPTransport from 'nodemailer/lib/smtp-transport'
import { log } from './log.ts'

export interface Mail {
  to: string
  subject: string
  text: string
  replyTo?: string
}

export interface Mailer {
  send(mail: Mail): Promise<void>
}

export interface SmtpSettings {
  /** `smtp://host:587` (STARTTLS) or `smtps://host:465` (TLS from the start). May embed credentials. */
  url: string
  /** Overrides credentials in the URL, so passwords/tokens need no URL-encoding. */
  user?: string
  pass?: string
}

/** Ports that speak plain SMTP first and upgrade with STARTTLS; implicit TLS fails on them. */
const STARTTLS_PORTS = new Set([25, 587, 2525])

/** Turn the settings into nodemailer transport options. */
export function smtpTransportOptions(smtp: SmtpSettings): SMTPTransport.Options {
  let url: URL
  try {
    url = new URL(smtp.url)
  } catch {
    throw new Error(`SMTP_URL is not a valid URL: "${smtp.url}"`)
  }
  if (url.protocol !== 'smtp:' && url.protocol !== 'smtps:')
    throw new Error(`SMTP_URL must start with smtp:// or smtps://, got "${url.protocol}//"`)
  let secure = url.protocol === 'smtps:'
  const port = url.port ? Number(url.port) : secure ? 465 : 587
  // `smtps://host:587` is a common mix-up: TLS from the first byte on a STARTTLS port fails with
  // "wrong version number". Use STARTTLS there, and insist on it since the scheme asked for TLS.
  let requireTLS: boolean | undefined
  if (secure && STARTTLS_PORTS.has(port)) {
    log.warn(
      `SMTP_URL uses smtps:// with port ${port}, which expects STARTTLS: using STARTTLS. ` +
        `Write smtp://…:${port}, or smtps://…:465 for TLS from the start.`,
    )
    secure = false
    requireTLS = true
  }
  const user = smtp.user || decodeURIComponent(url.username)
  const pass = smtp.pass || decodeURIComponent(url.password)
  return {
    host: url.hostname,
    port,
    secure,
    ...(requireTLS && { requireTLS }),
    ...((user || pass) && { auth: { user, pass } }),
  }
}

/** SMTP mailer. Without an SMTP URL, mails are written to the log instead (local development). */
export function createMailer(smtp: SmtpSettings, from: string): Mailer {
  if (!smtp.url) {
    log.warn('SMTP_URL not set: registry emails are printed to the log, not sent')
    return {
      async send(mail) {
        log.info(`[mail] to=${mail.to} subject="${mail.subject}"\n${mail.text}`)
      },
    }
  }
  const transport = nodemailer.createTransport(smtpTransportOptions(smtp))
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail })
    },
  }
}
