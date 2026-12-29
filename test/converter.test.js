const test = require('node:test');
const assert = require('node:assert/strict');
const { convert } = require('../src/converter');

const personSchema = `
  <xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
    <xs:element name="person">
      <xs:complexType>
        <xs:sequence>
          <xs:element name="name" type="xs:string"/>
          <xs:element name="age" type="xs:positiveInteger"/>
        </xs:sequence>
      </xs:complexType>
    </xs:element>
  </xs:schema>
`;

test('converts JSON to YAML', async () => {
  const result = await convert({
    content: '{"name":"Ada","active":true}',
    sourceFormat: 'json',
    targetFormat: 'yaml',
  });

  assert.match(result, /name: Ada/);
  assert.match(result, /active: true/);
});

test('converts XML to JSON while preserving attributes and values', async () => {
  const result = await convert({
    content: '<person id="7"><name>Ada</name></person>',
    sourceFormat: 'xml',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(result), {
    person: { '@_id': '7', name: 'Ada' },
  });
});

test('validates XML against an optional XSD schema', async () => {
  const converted = await convert({
    content: '<person><name>Ada</name><age>36</age></person>',
    sourceFormat: 'xml',
    targetFormat: 'json',
    xsdSchema: personSchema,
  });
  assert.deepEqual(JSON.parse(converted), { person: { name: 'Ada', age: 36 } });

  await assert.rejects(
    convert({
      content: '<person><name>Ada</name><age>old</age></person>',
      sourceFormat: 'xml',
      targetFormat: 'json',
      xsdSchema: personSchema,
    }),
    /ne respecte pas le schéma XSD/,
  );
});

test('rejects invalid and oversized XSD schemas', async () => {
  await assert.rejects(
    convert({
      content: '<person/>',
      sourceFormat: 'xml',
      targetFormat: 'json',
      xsdSchema: '<not-an-xsd/>',
    }),
    /Schéma XSD invalide/,
  );
  await assert.rejects(
    convert({
      content: '<person/>',
      sourceFormat: 'xml',
      targetFormat: 'json',
      xsdSchema: ' '.repeat(256 * 1024 + 1),
    }),
    /ne peut pas dépasser 256 Ko/,
  );
});

test('does not load external XSD imports', async () => {
  const xsdSchema = `
    <xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"
      xmlns:external="urn:external">
      <xs:import namespace="urn:external"
        schemaLocation="https://example.invalid/schema.xsd"/>
      <xs:element name="person" type="external:Person"/>
    </xs:schema>
  `;

  await assert.rejects(
    convert({
      content: '<person/>',
      sourceFormat: 'xml',
      targetFormat: 'json',
      xsdSchema,
    }),
    /non autonome/,
  );
});

test('converts CSV rows to JSON and quotes CSV cells correctly', async () => {
  const parsed = await convert({
    content: 'name,note\nAda,"Hello, world"',
    sourceFormat: 'csv',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(parsed), [{ name: 'Ada', note: 'Hello, world' }]);

  const csv = await convert({
    content: '[{"name":"Ada","note":"Hello, world"}]',
    sourceFormat: 'json',
    targetFormat: 'csv',
  });
  assert.equal(csv, 'name,note\nAda,"Hello, world"\n');
});

test('converts TOML to JSON and rejects CSV nested values', async () => {
  const parsed = await convert({
    content: 'name = "Ada"\nactive = true',
    sourceFormat: 'toml',
    targetFormat: 'json',
  });
  assert.deepEqual(JSON.parse(parsed), { name: 'Ada', active: true });

  const toml = await convert({
    content: '{"name":"Ada","active":true}',
    sourceFormat: 'json',
    targetFormat: 'toml',
  });
  assert.deepEqual(
    JSON.parse(await convert({ content: toml, sourceFormat: 'toml', targetFormat: 'json' })),
    { name: 'Ada', active: true },
  );
  await assert.rejects(
    convert({
      content: '{"name":null}',
      sourceFormat: 'json',
      targetFormat: 'toml',
    }),
    /TOML ne prend pas en charge les valeurs nulles/,
  );

  await assert.rejects(
    convert({
      content: '{"name":"Ada","skills":["design"]}',
      sourceFormat: 'json',
      targetFormat: 'csv',
    }),
    /CSV ne prend en charge que des valeurs simples/,
  );
});

test('reports malformed input and unsupported formats', async () => {
  await assert.rejects(
    convert({ content: '{"name":', sourceFormat: 'json', targetFormat: 'yaml' }),
  );
  await assert.rejects(
    convert({ content: '{}', sourceFormat: 'ini', targetFormat: 'json' }),
    /format source et un format de destination/,
  );
});
