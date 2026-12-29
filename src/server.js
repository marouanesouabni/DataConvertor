const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { convert, formats } = require('./converter');

const publicDirectory = path.join(__dirname, '..', 'public');
const maxBodyBytes = 1_000_000;
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      const error = new Error('La requête dépasse la taille maximale de 1 Mo.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Le corps de la requête doit être un JSON valide.');
    error.statusCode = 400;
    throw error;
  }
}

async function serveStatic(request, response) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const requestedFile = pathname === '/' ? 'index.html' : pathname.slice(1);
  const filePath = path.resolve(publicDirectory, requestedFile);
  if (!filePath.startsWith(`${publicDirectory}${path.sep}`)) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(content);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
    response.writeHead(404);
    response.end('Not found');
  }
}

const server = http.createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (request.method === 'GET' && pathname === '/api/formats') {
      sendJson(response, 200, { formats });
      return;
    }

    if (request.method === 'POST' && pathname === '/api/convert') {
      const payload = await readJsonBody(request);
      try {
        const output = await convert(payload);
        sendJson(response, 200, { output });
      } catch (error) {
        sendJson(response, 422, { error: error.message });
      }
      return;
    }

    if (request.method === 'GET') {
      await serveStatic(request, response);
      return;
    }

    sendJson(response, 405, { error: 'Méthode non autorisée.' });
  } catch (error) {
    sendJson(response, error.statusCode || 500, {
      error: error.statusCode ? error.message : 'Une erreur serveur est survenue.',
    });
    if (!error.statusCode) {
      console.error(error);
    }
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`DataConvertor est disponible sur http://localhost:${port}`);
});
