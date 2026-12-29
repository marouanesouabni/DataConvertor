# DataConvertor

Application Node.js avec interface web et API REST pour convertir des données
entre JSON, YAML, XML, CSV et TOML.

## Conception

Consultez le [diagramme d’architecture](docs/architecture.md) pour voir les
composants de l’application et le parcours d’une conversion.

## Démarrage

Prérequis : Node.js 18.17+ (18.x), 20.3+ (20.x) ou 21.1+ (Node 19 et 21.0 ne
sont pas pris en charge).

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

Les données sont transmises comme texte dans `content`. Pour une source XML, le
champ facultatif `xsdSchema` contient le schéma XSD à appliquer. Le schéma doit
être autonome et ne pas dépasser 256 Ko ; les inclusions et imports externes ne
sont pas chargés. Le CSV est adapté aux objets tabulaires à valeurs simples ;
les objets et listes imbriqués ne sont pas pris en charge. TOML ne peut pas
représenter les valeurs `null`.

Exemple de XSD à coller dans le champ dédié :

```xml
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:element name="person">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="name" type="xs:string"/>
      </xs:sequence>
    </xs:complexType>
  </xs:element>
</xs:schema>
```

Il valide par exemple `<person><name>Ada</name></person>`.

## Tests

```sh
npm test
```
