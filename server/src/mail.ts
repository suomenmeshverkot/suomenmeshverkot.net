import nodemailer from 'nodemailer'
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

/** SMTP mailer. Without an SMTP URL, mails are written to the log instead (local development). */
export function createMailer(smtpUrl: string, from: string): Mailer {
  if (!smtpUrl) {
    log.warn('SMTP_URL not set: registry emails are printed to the log, not sent')
    return {
      async send(mail) {
        log.info(`[mail] to=${mail.to} subject="${mail.subject}"\n${mail.text}`)
      },
    }
  }
  const transport = nodemailer.createTransport(smtpUrl)
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail })
    },
  }
}
