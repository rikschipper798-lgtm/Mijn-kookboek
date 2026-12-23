const test = require('node:test');
const assert = require('node:assert/strict');
const { ingredientQty } = require('../recipe-scaling.js');
const { department, departments } = require('../recipe-basket.js');
const recipe = require('../recepten.json').find(r => r.id === 'boerenpannetje-aardappel-spek-ei');

test('Veluws boerenpannetje schaalt spek, kaas, boter en eieren per persoon', () => {
  const total = (name, portions) => recipe.ingredients.filter(i => i.name === name)
    .reduce((sum, i) => sum + ingredientQty(i, portions / recipe.servings), 0);
  for (const [name, perPerson, section] of [
    ['Speklap naturel zonder zwoerd', 100, 1], ['Extra belegen boerenkaas', 25, 2],
    ['Ongezouten roomboter', 7.5, 2], ['Eieren', 1, 2]
  ]) {
    assert.equal(department({name}), departments[section]);
    for (const n of [1, 2, 4]) assert.equal(total(name, n), perPerson * n);
  }
  assert.ok(!recipe.ingredients.some(i => /mosterd|azijn|spekreepjes/i.test(i.name)));
});

test('Spek eerst uitsmelten en bruinen, kruiden kort meebakken', () => {
  assert.equal(recipe.minutes, 45);
  const timers = recipe.steps.flatMap(step => step.timers);
  for (const [label, seconds] of [['Vet uitsmelten', 600], ['Spek bruinen', 240], ['Kruiden meebakken', 30]]) {
    assert.equal(timers.find(t => t.label === label).seconds, seconds);
  }
});
