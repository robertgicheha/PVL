// County and town lookups for the quote and booking forms (data in seed/kenyaGeo.js).
import { counties } from '../../seed/kenyaGeo.js';
import { clip, HttpError } from './util.js';

const norm = (v) => String(v || '').trim().toLowerCase().replace(/[\s-]+/g, ' ');
export const countyList = () => counties.map(({ code, name }) => ({ code, name }));
export const findCounty = (key) => counties.find((c) => String(c.code) === String(key) || norm(c.name) === norm(key)) || null;
export const townsOf = (key) => findCounty(key)?.towns || null;

/**
 * Validates the county and town sent by a form and builds the location text stored with the lead.
 * A town that is not in the list is accepted only when the visitor chose "Other" and typed it.
 */
export function readPlace(body, { required = false } = {}) {
  const countyName = clip(body.county, 60);
  const county = countyName ? findCounty(countyName) : null;
  const fields = {};
  if (countyName && !county) fields.county = 'Choose a county from the list';
  if (required && !countyName) fields.county = 'Choose the county';
  let town = clip(body.town, 80);
  if (county && town && !county.towns.some((t) => norm(t) === norm(town))) {
    const typed = body.townOther === true || body.townOther === 'true';
    if (!typed || !/^[\p{L}0-9 .,'’()-]{2,80}$/u.test(town)) fields.town = 'Choose a town from the list, or choose Other and type it';
  }
  if (required && county && !town) fields.town = 'Choose the town or area';
  if (Object.keys(fields).length) throw new HttpError(400, 'Please check the highlighted fields', fields);
  const landmark = clip(body.location, 120);
  const location = [landmark, town, county && `${county.name} County`].filter(Boolean).join(', ').slice(0, 190) || null;
  return { county: county?.name || null, town: town || null, location };
}
