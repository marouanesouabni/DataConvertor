const YAML = require('yaml');
const { XMLBuilder, XMLParser, XMLValidator } = require('fast-xml-parser');
const { parse: parseCsv } = require('csv-parse/sync');
const { stringify: stringifyCsv } = require('csv-stringify/sync');
const TOML = require('smol-toml');
const { XsdValidator } = require('@zugferd/xsd-validator');

const formats = [
  { id: 'json', label: 'JSON', extension: 'json' },
  { id: 'yaml', label: 'YAML', extension: 'yaml' },
  { id: 'xml', label: 'XML', extension: 'xml' },
  { id: 'csv', label: 'CSV', extension: 'csv' },
  { id: 'toml', label: 'TOML', extension: 'toml' },
];

const xmlOptions = {
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: true,
  trimValues: true,
};

const maxXsdBytes = 256 * 1024;

async function validateXmlSchema(text, schema) {
  if (schema === undefined || schema === null) {
    return;
  }
  if (Buffer.byteLength(schema, 'utf8') > maxXsdBytes) {
    throw new Error('Le schéma XSD ne peut pas dépasser 256 Ko.');
  }
  if (schema.trim() === '') {
    return;
  }

  let validator;
  try {
    validator = await XsdValidator.create(schema);
  } catch (error) {
    throw new Error(`Schéma XSD invalide ou non autonome : ${error.message}`);
  }

  try {
    validator.validateOrThrow(text);
  } catch (error) {
    throw new Error(`Le XML ne respecte pas le schéma XSD : ${error.message}`);
  }
}

async function parseInput(text, format, xsdSchema) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('Saisissez des données à convertir.');
  }

  switch (format) {
    case 'json':
      return JSON.parse(text);
    case 'yaml':
      return YAML.parse(text);
    case 'toml':
      return TOML.parse(text);
    case 'csv':
      return parseCsv(text, {
        bom: true,
        columns: true,
        skip_empty_lines: true,
      });
    case 'xml': {
      const validation = XMLValidator.validate(text);
      if (validation !== true) {
        throw new Error(validation.err.msg);
      }
      if (xsdSchema !== undefined && xsdSchema !== null && typeof xsdSchema !== 'string') {
        throw new Error('Le schéma XSD doit être fourni sous forme de texte.');
      }
      await validateXmlSchema(text, xsdSchema);
      return new XMLParser(xmlOptions).parse(text);
    }
    default:
      throw new Error('Format source non pris en charge.');
  }
}

function serializeCsv(value) {
  const rows = Array.isArray(value) ? value : [value];
  if (!rows.every((row) => row !== null && typeof row === 'object' && !Array.isArray(row))) {
    throw new Error('Le CSV nécessite un objet ou une liste d’objets avec des colonnes simples.');
  }

  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  for (const row of rows) {
    for (const column of columns) {
      const cell = row[column];
      if (cell !== null && cell !== undefined && typeof cell === 'object') {
        throw new Error('Le CSV ne prend en charge que des valeurs simples, sans objets ni listes imbriqués.');
      }
    }
  }
  return stringifyCsv(rows, { columns, header: columns.length > 0 });
}

function validateTomlValue(value) {
  if (value === null) {
    throw new Error('TOML ne prend pas en charge les valeurs nulles.');
  }
  if (Array.isArray(value)) {
    value.forEach(validateTomlValue);
  } else if (value && typeof value === 'object' && !(value instanceof Date)) {
    Object.values(value).forEach(validateTomlValue);
  }
}

function serialize(value, format) {
  switch (format) {
    case 'json':
      return JSON.stringify(value, null, 2);
    case 'yaml':
      return YAML.stringify(value, { lineWidth: 0 }).trimEnd();
    case 'toml':
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('TOML nécessite un objet à la racine.');
      }
      validateTomlValue(value);
      return TOML.stringify(value);
    case 'csv':
      return serializeCsv(value);
    case 'xml': {
      const builder = new XMLBuilder({
        ...xmlOptions,
        format: true,
        suppressEmptyNode: false,
      });
      return builder.build({ data: value });
    }
    default:
      throw new Error('Format de destination non pris en charge.');
  }
}

async function convert({ content, sourceFormat, targetFormat, xsdSchema }) {
  const validFormat = (format) => formats.some(({ id }) => id === format);
  if (!validFormat(sourceFormat) || !validFormat(targetFormat)) {
    throw new Error('Sélectionnez un format source et un format de destination valides.');
  }
  if (xsdSchema !== undefined && xsdSchema !== null && typeof xsdSchema !== 'string') {
    throw new Error('Le schéma XSD doit être fourni sous forme de texte.');
  }
  if (sourceFormat !== 'xml' && typeof xsdSchema === 'string' && xsdSchema.trim() !== '') {
    throw new Error('Le schéma XSD s’applique uniquement aux données XML source.');
  }

  if (sourceFormat === targetFormat) {
    if (typeof content !== 'string' || content.trim() === '') {
      throw new Error('Saisissez des données à convertir.');
    }
    await parseInput(content, sourceFormat, xsdSchema);
    return content;
  }

  return serialize(await parseInput(content, sourceFormat, xsdSchema), targetFormat);
}

module.exports = { convert, formats };
