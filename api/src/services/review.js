import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { HttpError } from '../lib/util.js';

const REVIEW_DAYS = 14;
const invalid = () => new HttpError(400, 'This review link is not valid or has expired.');

/** Signed link to the dashboard review of one drafted blog post. The token travels in a URL fragment. */
export function reviewToken(postId, planId = null) {
  return jwt.sign({ pid: postId, plan: planId }, config.jwtSecret, { audience: 'review', expiresIn: `${REVIEW_DAYS}d` });
}

export function verifyReviewToken(supplied) {
  let claims;
  try {
    claims = jwt.verify(String(supplied || ''), config.jwtSecret, { audience: 'review' });
  } catch {
    throw invalid();
  }
  const postId = Number(claims.pid);
  if (!Number.isInteger(postId) || postId <= 0) throw invalid();
  return { postId, planId: Number(claims.plan) || null };
}

export function reviewLink(postId, planId = null) {
  return `${config.siteUrl}/admin/review#token=${reviewToken(postId, planId)}`;
}
