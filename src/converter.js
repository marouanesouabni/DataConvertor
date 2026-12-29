const YAML = require('yaml');
const { XMLBuilder, XMLParser, XMLValidator } = require('fast-xml-parser');
const { parse: parseCsv } = require('csv-parse/sync');
const { stringify: stringifyCsv } = require('csv-stringify/sync');
const TOML = require('smol-toml');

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

function parseInput(text, format) {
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

function convert({ content, sourceFormat, targetFormat }) {
  const validFormat = (format) => formats.some(({ id }) => id === format);
  if (!validFormat(sourceFormat) || !validFormat(targetFormat)) {
    throw new Error('Sélectionnez un format source et un format de destination valides.');
  }

  if (sourceFormat === targetFormat) {
    if (typeof content !== 'string' || content.trim() === '') {
      throw new Error('Saisissez des données à convertir.');
    }
    parseInput(content, sourceFormat);
    return content;
  }

  return serialize(parseInput(content, sourceFormat), targetFormat);
}

module.exports = { convert, formats };
