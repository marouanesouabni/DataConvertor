const test = require('node:test');
const assert = require('node:assert/strict');
const { convert } = require('../src/converter');

test('converts JSON to YAML', () => {
  const result = convert({
    content: '{"name":"Ada","active":true}',
    sourceFormat: 'json',
    targetFormat: 'yaml',
  });

  assert.match(result, /name: Ada/);
  assert.match(result, /active: true/);
});

test('converts XML to JSON while preserving attributes and values', () => {
  const result = convert({
    content: '<person id="7"><name>Ada</name></person>',
    sourceFormat: 'xml',
    targetFormat: 'json',
  });

  assert.deepEqual(JSON.parse(result), {
    person: { '@_id': '7', name: 'Ada' },
  });
});

test('converts CSV rows to JSON and quotes CSV cells correctly', () => {
  const parsed = convert({
    content: 'name,note\nAda,"Hello, world"',
    sourceFormat: 'csv',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(parsed), [{ name: 'Ada', note: 'Hello, world' }]);

  const csv = convert({
    content: '[{"name":"Ada","note":"Hello, world"}]',
    sourceFormat: 'json',
    targetFormat: 'csv',
  });
  assert.equal(csv, 'name,note\nAda,"Hello, world"\n');
});

test('converts TOML to JSON and rejects CSV nested values', () => {
  const parsed = convert({
    content: 'name = "Ada"\nactive = true',
    sourceFormat: 'toml',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(parsed), { name: 'Ada', active: true });

  const toml = convert({
    content: '{"name":"Ada","active":true}',
    sourceFormat: 'json',
    targetFormat: 'toml',
  });
  assert.deepEqual(
    JSON.parse(convert({ content: toml, sourceFormat: 'toml', targetFormat: 'json' })),
    { name: 'Ada', active: true },
  );
  assert.throws(
    () => convert({
      content: '{"name":null}',
      sourceFormat: 'json',
      targetFormat: 'toml',
    }),
    /TOML ne prend pas en charge les valeurs nulles/,
  );

  assert.throws(
    () => convert({
      content: '{"name":"Ada","skills":["design"]}',
      sourceFormat: 'json',
      targetFormat: 'csv',
    }),
    /CSV ne prend en charge que des valeurs simples/,
  );
});

test('reports malformed input and unsupported formats', () => {
  assert.throws(
    () => convert({ content: '{"name":', sourceFormat: 'json', targetFormat: 'yaml' }),
  );
  assert.throws(
    () => convert({ content: '{}', sourceFormat: 'ini', targetFormat: 'json' }),
    /format source et un format de destination/,
  );
});
