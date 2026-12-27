// Replace only exact copies of former built-in text. Preserve the owner's wording, order and visibility choices.
const { ABOUT_TEXT_DEFAULTS, SITE_DEFAULTS, POLICY_DEFAULTS } = require('./content');
const { CONTACT_DEFAULTS } = require('./settings');
const legacy = require('../data/legacy-store-copy.json');

function migrateStoreCopy(settings) {
  const defaults = { aboutText: ABOUT_TEXT_DEFAULTS, site: SITE_DEFAULTS, policies: POLICY_DEFAULTS, contact: CONTACT_DEFAULTS };
  const changes = {};
  for (const [section, current] of Object.entries(defaults)) {
    if (!settings[section]) continue;
    const replacements = new Map();
    for (const entry of legacy) {
      const [group, ...fields] = entry.path.split('.');
      if (group === section) replacements.set(entry.value, fields.reduce((v, k) => v[k], current));
    }
    const updated = JSON.stringify(settings[section], (_key, value) => replacements.get(value) ?? value);
    if (updated !== JSON.stringify(settings[section])) changes[section] = JSON.parse(updated);
  }
  return changes;
}
module.exports = { migrateStoreCopy };
