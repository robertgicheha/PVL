// Dashboard API for site-wide content: home page sections, menus, branding and maintenance mode.
import { Router } from 'express';
import { setSetting } from '../db.js';
import { requireRole } from '../middleware.js';
import { clip } from '../lib/util.js';
import { cleanBanners, cleanBranding, cleanHomeSections, cleanNavigation, getBanners, getBranding, getHomeSections, getMaintenance, getNavigation } from '../lib/cmsConfig.js';
import { BANNER_PAGES, BRANDING, HOME_SECTIONS, NAVIGATION, SECTION_TYPES } from '../lib/homeDefaults.js';

const router = Router();
const editor = requireRole('editor');

router.get('/', editor, async (req, res) => {
  res.json({
    sections: await getHomeSections(), sectionTypes: SECTION_TYPES, navigation: await getNavigation(), branding: await getBranding(),
    maintenance: await getMaintenance(),
    banners: await getBanners(), bannerPages: BANNER_PAGES,
  });
});

router.put('/home-sections', editor, async (req, res) => {
  await setSetting('home_sections', cleanHomeSections(req.body.sections));
  res.json({ ok: true });
});
router.post('/home-sections/reset', editor, async (req, res) => {
  await setSetting('home_sections', HOME_SECTIONS);
  res.json({ ok: true });
});

router.put('/navigation', editor, async (req, res) => {
  await setSetting('navigation', cleanNavigation(req.body));
  res.json({ ok: true });
});
router.post('/navigation/reset', editor, async (req, res) => {
  await setSetting('navigation', NAVIGATION);
  res.json({ ok: true });
});

router.put('/banners', editor, async (req, res) => {
  await setSetting('page_banners', cleanBanners(req.body.banners));
  res.json({ ok: true });
});

router.put('/branding', editor, async (req, res) => {
  await setSetting('branding', cleanBranding(req.body));
  res.json({ ok: true, defaults: BRANDING.footerText.length > 0 });
});

// Maintenance mode shows visitors a notice instead of the site. The dashboard stays available.
router.put('/maintenance', requireRole(), async (req, res) => {
  await setSetting('maintenance', { enabled: Boolean(req.body.enabled), message: clip(req.body.message, 300) });
  res.json({ ok: true });
});

export default router;
