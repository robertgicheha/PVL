import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewLink, reviewToken, verifyReviewToken } from '../src/services/review.js';

test('review tokens carry the post and plan and reject tampering', () => {
  const tok = reviewToken(28, 12);
  assert.deepEqual(verifyReviewToken(tok), { postId: 28, planId: 12 });
  assert.throws(() => verifyReviewToken(`${tok}x`), /not valid or has expired/);
  assert.throws(() => verifyReviewToken(''), /not valid or has expired/);
  assert.match(reviewLink(28, 12), /\/admin\/review#token=/);
  assert.ok(reviewLink(28, 12).endsWith(`#token=${tok}`));
});
