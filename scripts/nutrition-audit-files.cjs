'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Een audit per nieuw recept voorkomt dat meerdere toevoegingen steeds
// hetzelfde grote auditbestand moeten wijzigen. De regressies ontdekken
// nieuwe bestanden automatisch; oude registraties blijven behouden.
function readNutritionAudits(docsDir = path.resolve(__dirname, '../docs')) {
  return fs.readdirSync(docsDir, { withFileTypes: true })
    .filter(entry => entry.isFile() && /^voedingswaarden-.+\.json$/.test(entry.name))
    .map(entry => entry.name).sort()
    .map(name => {
      const audit = JSON.parse(fs.readFileSync(path.join(docsDir, name), 'utf8'));
      const object = value => value && typeof value === 'object' && !Array.isArray(value);
      if (!object(audit) || !object(audit.sources) || !object(audit.recipes) ||
          !Object.keys(audit.recipes).length) {
        throw new Error(name + ': verwacht bronnen en minimaal één receptberekening.');
      }
      return { name, audit };
    });
}
module.exports = { readNutritionAudits };
