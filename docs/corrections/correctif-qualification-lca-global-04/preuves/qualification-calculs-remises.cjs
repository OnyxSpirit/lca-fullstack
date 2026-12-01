const assert = require('node:assert/strict');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

const calculations = import(pathToFileURL(process.cwd() + '/src/shared/tax-calculation.ts').href);
const amountCases = [
  ['G04-036', 'absence de remise', [750, null, null], 0],
  ['G04-037', 'montant décimal transmis par un formulaire', [750, '11.25', null], 11.25],
  ['G04-038', 'pourcentage décimal et arrondi au centime', [333.99, null, 12.5], 41.75],
  ['G04-039', 'remise maximale au montant', [750, 750, null], 750],
  ['G04-040', 'pourcentage sur une ligne gratuite', [0, null, 40], 0],
];
for (const [id, title, data, expected] of amountCases) {
  test(id + ' · ' + title + ' ' + JSON.stringify(data), async () => {
    const { calculateCommercialDiscount } = await calculations;
    assert.equal(calculateCommercialDiscount(...data), expected);
  });
}

const rejectionCases = [
  ['G04-041', 'base négative', [-1, null, 0], /Base de remise invalide/],
  ['G04-042', 'base infinie', [Infinity, null, 5], /Base de remise invalide/],
  ['G04-043', 'pourcentage négatif', [750, null, -2], /Pourcentage de remise invalide/],
  ['G04-044', 'pourcentage non numérique', [750, null, 'rabais'], /Pourcentage de remise invalide/],
  ['G04-045', 'montant non numérique', [750, 'rabais', null], /Montant de remise invalide/],
  ['G04-046', 'montant positif sur une ligne gratuite', [0, 0.01, null], /La remise dépasse/],
  ['G04-047', 'modes simultanés avec montant zéro', [750, 0, 5], /un seul mode/],
];
for (const [id, title, data, expected] of rejectionCases) {
  test(id + ' · rejet ' + title, async () => {
    const { calculateCommercialDiscount } = await calculations;
    assert.throws(() => calculateCommercialDiscount(...data), error => {
      assert.equal(error.statusCode ?? error.status, 400);
      assert.match(error.message, expected);
      return true;
    });
  });
}

const allocationCases = [
  ['G04-048', 'document sans ligne', [[], null, 5], []],
  ['G04-049', 'document de lignes gratuites', [[0, 0], null, 50], [0, 0]],
  ['G04-050', 'ligne gratuite entre deux lignes facturées', [[100, 0, 300], 40, null], [10, 0, 30]],
  ['G04-051', 'remise de cent pour cent répartie sur les lignes nettes', [[30.01, 0, 50.06], null, 100], [30.01, 0, 50.06]],
  ['G04-052', 'remise fixe sur une seule ligne facturée', [[0, 72.12], 2.25, null], [0, 2.25]],
  ['G04-053', 'arrondi sur les deux lignes extrêmes', [[0.01, 0.01, 0.01], 0.02, null], [0.01, 0, 0.01]],
  ['G04-054', 'un centime à parts égales', [[5, 5], 0.01, null], [0.01, 0]],
  ['G04-055', 'un centime pondéré sur la ligne majoritaire', [[0.01, 500], 0.01, null], [0, 0.01]],
  ['G04-056', 'pourcentage générant moins d’un demi-centime', [[0.01], null, 10], [0]],
  ['G04-057', 'remise de centime après conversion des bases en centimes', [[1.004, 1.005], 0.01, null], [0.01, 0]],
];
for (const [id, title, data, expected] of allocationCases) {
  test(id + ' · ' + title + ' ' + JSON.stringify(data), async () => {
    const { allocateCommercialDiscount } = await calculations;
    assert.deepEqual(allocateCommercialDiscount(...data), expected);
  });
}

const fiscalCases = [
  ['G04-058', 'remise sur une ligne exonérée', {quantity:2,unitPrice:500,discount:75,taxMode:'TAX_EXEMPT',priceInputMode:'HT',taxRate:18.9}, [925,0,925]],
  ['G04-059', 'remise et TVA sur un prix TTC', {quantity:1,unitPrice:120,discount:12,taxMode:'TAXABLE',priceInputMode:'TTC',taxRate:20}, [90,18,108]],
  ['G04-060', 'TVA locale non entière après remise', {quantity:3,unitPrice:49.95,discount:0.03,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18.9}, [149.82,28.32,178.14]],
  ['G04-061', 'remise intégrale et TVA nulle', {quantity:2,unitPrice:25,discount:50,taxMode:'TAXABLE',priceInputMode:'HT',taxRate:18.9}, [0,0,0]],
];
for (const [id, title, data, expected] of fiscalCases) {
  test(id + ' · ' + title + ' ' + JSON.stringify(data), async () => {
    const { calculateTaxLine } = await calculations;
    const line = calculateTaxLine(data);
    assert.deepEqual([line.netHt, line.tax, line.totalTtc], expected);
  });
}

test('G04-062 · consolidation fiscale des lignes taxable et exonérée après remise', async () => {
  const { aggregateTaxLines, allocateCommercialDiscount, calculateTaxLine } = await calculations;
  const discounts = allocateCommercialDiscount([1000, 3000], 400, null);
  const lines = [
    calculateTaxLine({quantity:1,unitPrice:1000,discount:discounts[0],taxMode:'TAXABLE',priceInputMode:'HT',taxRate:20}),
    calculateTaxLine({quantity:1,unitPrice:3000,discount:discounts[1],taxMode:'TAX_EXEMPT',priceInputMode:'HT',taxRate:20}),
  ];
  assert.deepEqual(aggregateTaxLines(lines), {subtotal:4000,discount:400,tax:180,total:3780});
});
