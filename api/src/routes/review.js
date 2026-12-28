import { Router } from 'express';
import { one } from '../db.js';
import { limiter } from '../middleware.js';
import { HttpError } from '../lib/util.js';
import { verifyReviewToken } from '../services/review.js';

const router = Router();

/** Public: resolves a signed review link to its draft post, without signing anyone in. */
router.post('/check', limiter(30, 15), async (req, res) => {
  const { postId } = verifyReviewToken(req.body.token);
  const post = await one('SELECT id, title, excerpt, image, image_alt, status, slug FROM posts WHERE id = ?', [postId]);
  if (!post) throw new HttpError(404, 'This post no longer exists');
  res.json({ post, url: `/admin/content/posts/${post.id}` });
});

export default router;
