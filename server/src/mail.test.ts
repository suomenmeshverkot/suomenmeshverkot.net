import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smtpTransportOptions } from './mail.ts'

test('credentials can come from the URL alone, or be absent', () => {
  assert.deepEqual(smtpTransportOptions({ url: 'smtps://u:p%40ss@mail.example.com' }), {
    host: 'mail.example.com',
    port: 465,
    secure: true,
    auth: { user: 'u', pass: 'p@ss' },
  })
  assert.deepEqual(smtpTransportOptions({ url: 'smtp://localhost:1025' }), {
    host: 'localhost',
    port: 1025,
    secure: false,
  })
})

test('smtps:// on a STARTTLS port uses required STARTTLS instead of implicit TLS', () => {
  assert.deepEqual(
    smtpTransportOptions({ url: 'smtps://mail.example.com:587', user: 'me', pass: 'tok' }),
    {
      host: 'mail.example.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'me', pass: 'tok' },
    },
  )
})

test('user and pass become auth; port and TLS come from the URL', () => {
  assert.deepEqual(
    smtpTransportOptions({ url: 'smtp://mail.example.com', user: 'me', pass: 'p@ss:/word' }),
    {
      host: 'mail.example.com',
      port: 587,
      secure: false,
      auth: { user: 'me', pass: 'p@ss:/word' },
    },
  )
  assert.deepEqual(
    smtpTransportOptions({ url: 'smtps://mail.example.com:2465', user: 'me', pass: 'tok' }),
    { host: 'mail.example.com', port: 2465, secure: true, auth: { user: 'me', pass: 'tok' } },
  )
})

test('fields override credentials in the URL, a missing one falls back to it', () => {
  assert.deepEqual(
    smtpTransportOptions({ url: 'smtps://old%40x:secret@mail.example.com', user: 'new' }),
    { host: 'mail.example.com', port: 465, secure: true, auth: { user: 'new', pass: 'secret' } },
  )
})

test('rejects a non-SMTP URL', () => {
  assert.throws(() => smtpTransportOptions({ url: 'mail.example.com', user: 'me' }), /SMTP_URL/)
  assert.throws(() => smtpTransportOptions({ url: 'https://x', user: 'me' }), /smtp:\/\//)
})
