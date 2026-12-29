# DataConvertor

Application Node.js avec interface web et API REST pour convertir des données
entre JSON, YAML, XML, CSV et TOML.

## Conception

Consultez le [diagramme d’architecture](docs/architecture.md) pour voir les
composants de l’application et le parcours d’une conversion.

## Démarrage

Prérequis : Node.js 18 ou plus récent.

```sh
npm ci
npm start
```

Ouvrez ensuite <http://localhost:3000>. Le port peut être modifié avec la
variable d’environnement `PORT`.

## API

- `GET /api/formats` — liste les formats pris en charge.
- `POST /api/convert` — convertit les données fournies.

Exemple de requête :

```json
{
  "content": "[{\"name\":\"Ada\",\"city\":\"London\"}]",
  "sourceFormat": "json",
  "targetFormat": "csv"
}
```

Les données sont transmises comme texte dans `content`. Le CSV est adapté aux
objets tabulaires à valeurs simples ; les objets et listes imbriqués ne sont pas
pris en charge. TOML ne peut pas représenter les valeurs `null`.

## Tests

```sh
npm test
```
