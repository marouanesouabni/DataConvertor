const sourceFormat = document.querySelector('#source-format');
const targetFormat = document.querySelector('#target-format');
const sourceInput = document.querySelector('#source-input');
const output = document.querySelector('#output');
const convertButton = document.querySelector('#convert-button');
const feedback = document.querySelector('#feedback');
const inputCount = document.querySelector('#input-count');
const outputCount = document.querySelector('#output-count');
const copyButton = document.querySelector('#copy-output');
const downloadButton = document.querySelector('#download-output');
const xsdControl = document.querySelector('#xsd-control');
const xsdSchema = document.querySelector('#xsd-schema');

const formatNames = { json: 'JSON', yaml: 'YAML', xml: 'XML', csv: 'CSV', toml: 'TOML' };
const formatIcons = { json: '{ }', yaml: '≋', xml: '</>', csv: '▦', toml: 'T' };

function updateFormatLabels() {
  document.querySelector('#source-badge').textContent = formatNames[sourceFormat.value];
  document.querySelector('#target-badge').textContent = formatNames[targetFormat.value];
  xsdControl.hidden = sourceFormat.value !== 'xml';
  for (const [select, iconId] of [
    [sourceFormat, '#source-format-icon'],
    [targetFormat, '#target-format-icon'],
  ]) {
    const icon = document.querySelector(iconId);
    icon.textContent = formatIcons[select.value];
    icon.className = `format-icon ${select.value}-icon`;
  }
}

function updateInputCount() {
  const count = sourceInput.value.length;
  inputCount.textContent = `${count.toLocaleString('fr-FR')} caractère${count > 1 ? 's' : ''}`;
}

function clearResult() {
  output.value = '';
  outputCount.textContent = 'Prêt à convertir';
  copyButton.disabled = true;
  downloadButton.disabled = true;
}

sourceFormat.addEventListener('change', () => {
  updateFormatLabels();
  clearResult();
  feedback.textContent = '';
});
targetFormat.addEventListener('change', updateFormatLabels);
sourceInput.addEventListener('input', updateInputCount);
sourceInput.addEventListener('input', clearResult);
xsdSchema.addEventListener('input', clearResult);

document.querySelector('#swap-formats').addEventListener('click', () => {
  const previousSource = sourceFormat.value;
  sourceFormat.value = targetFormat.value;
  targetFormat.value = previousSource;
  const previousInput = sourceInput.value;
  sourceInput.value = output.value || previousInput;
  xsdSchema.value = '';
  clearResult();
  updateFormatLabels();
  updateInputCount();
  feedback.textContent = '';
});

document.querySelector('#clear-input').addEventListener('click', () => {
  sourceInput.value = '';
  clearResult();
  updateInputCount();
  feedback.textContent = '';
  sourceInput.focus();
});

convertButton.addEventListener('click', async () => {
  feedback.textContent = '';
  convertButton.disabled = true;
  convertButton.querySelector('span').textContent = 'Conversion…';
  try {
    const response = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: sourceInput.value,
        sourceFormat: sourceFormat.value,
        targetFormat: targetFormat.value,
        xsdSchema: sourceFormat.value === 'xml' ? xsdSchema.value : '',
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'La conversion a échoué.');
    }
    output.value = result.output;
    outputCount.textContent = `${result.output.length.toLocaleString('fr-FR')} caractères`;
    copyButton.disabled = false;
    downloadButton.disabled = false;
  } catch (error) {
    clearResult();
    feedback.textContent = error.message || 'Impossible de joindre le serveur.';
  } finally {
    convertButton.disabled = false;
    convertButton.querySelector('span').textContent = 'Convertir';
  }
});

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    outputCount.textContent = 'Copié dans le presse-papiers';
  } catch {
    feedback.textContent = 'La copie a échoué. Sélectionnez le résultat pour le copier.';
  }
});

downloadButton.addEventListener('click', () => {
  const extension = targetFormat.value === 'yaml' ? 'yaml' : targetFormat.value;
  const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `conversion.${extension}`;
  link.click();
  URL.revokeObjectURL(url);
});

fetch('/api/formats')
  .then((response) => {
    if (!response.ok) throw new Error('Impossible de charger les formats disponibles.');
    return response.json();
  })
  .then(({ formats }) => {
    if (!Array.isArray(formats) || formats.length === 0) {
      throw new Error('Aucun format de conversion n’est disponible.');
    }
    for (const select of [sourceFormat, targetFormat]) {
      select.replaceChildren(...formats.map(({ id, label }) => {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = label;
        return option;
      }));
    }
    sourceFormat.value = 'json';
    targetFormat.value = 'yaml';
    updateFormatLabels();
  })
  .catch((error) => {
    feedback.textContent = error.message;
  });

updateFormatLabels();
updateInputCount();
