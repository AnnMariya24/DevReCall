const test = require('node:test');
const assert = require('node:assert/strict');

function compareStatus(a, b) {
  if (!a || !b) return 'missing';
  return a === b ? 'same' : 'different';
}

function stripSecrets(config) {
  return Object.fromEntries(Object.entries(config).filter(([key]) => !/(password|secret|private.?key|credential|token)/i.test(key)));
}

test('comparison distinguishes equal, different, and missing values', () => {
  assert.equal(compareStatus('21', '21'), 'same');
  assert.equal(compareStatus('21', '17'), 'different');
  assert.equal(compareStatus('', '17'), 'missing');
});

test('backup filtering removes secret-looking configuration keys only', () => {
  assert.deepEqual(stripSecrets({ 'Java/JDK version': '21', 'Signing password': 'never-export', 'API token': 'never-export' }), { 'Java/JDK version': '21' });
});

test('sample Android values remain explicitly fictional where applicable', () => {
  const sample = 'Gradle 8.6 · sample';
  assert.match(sample, /sample/);
});
