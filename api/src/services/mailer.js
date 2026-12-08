// One place that sends email, using the SMTP details saved in the dashboard (or .env).
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { getGroup } from './runtime.js';

export class NotConfigured extends Error {}

let cached = { key: '', transport: null };

async function transportFor(cfg) {
  const key = JSON.stringify([cfg.host, cfg.port, cfg.user, cfg.pass]);
  if (cached.key !== key) {
    cached = {
      key,
      transport: nodemailer.createTransport({
        host: cfg.host, port: Number(cfg.port || 587), secure: Number(cfg.port) === 465,
        auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
      }),
    };
  }
  return cached.transport;
}

export async function emailConfigured() {
  const cfg = await getGroup('email');
  return Boolean(cfg.host) || (!config.production && config.env.MAIL_TRANSPORT === 'outbox');
}

/** Sends one message. In development only, MAIL_TRANSPORT=outbox writes it to private/outbox.jsonl instead. */
export async function sendMail({ to, subject, text, html, headers, attachments }) {
  const cfg = await getGroup('email');
  const message = { from: cfg.from, to, subject, text, html, headers, attachments, replyTo: cfg.replyTo || undefined };
  if (!config.production && config.env.MAIL_TRANSPORT === 'outbox') {
    await mkdir(config.privateDir, { recursive: true });
    await appendFile(path.join(config.privateDir, 'outbox.jsonl'), `${JSON.stringify({ ...message, attachments: attachments?.map((a) => a.filename), at: new Date().toISOString() })}\n`);
    return;
  }
  if (!cfg.host) throw new NotConfigured('Email (SMTP) is not configured');
  await (await transportFor(cfg)).sendMail(message);
}

/** Checks the SMTP login without sending anything. */
export async function verifySmtp() {
  const cfg = await getGroup('email');
  if (!cfg.host) throw new NotConfigured('Enter an SMTP host first');
  await (await transportFor(cfg)).verify();
}
