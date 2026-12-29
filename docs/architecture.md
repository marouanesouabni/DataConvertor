# Diagramme de conception

## Architecture et flux de conversion

```mermaid
flowchart LR
    User[Utilisateur] <--> UI[Interface web<br/>HTML · CSS · JavaScript]
    UI -->|GET /api/formats| API[Serveur Node.js<br/>API REST]
    API -->|Liste des formats| UI
    UI -->|POST /api/convert<br/>contenu + formats source/destination| API

    API --> Static[Fichiers statiques<br/>public/]
    API --> Convert[Module convertisseur<br/>src/converter.js]
    Convert --> Parse[Analyse du format source]
    Parse --> Data[Valeur JavaScript normalisée]
    Data --> Serialize[Sérialisation au format cible]
    Serialize -->|Résultat ou erreur de conversion| API
    API -->|JSON : output ou error| UI

    Parse --> JSON[JSON]
    Parse --> YAML[YAML]
    Parse --> XML[XML]
    Parse --> CSV[CSV]
    Parse --> TOML[TOML]
    Serialize --> JSON
    Serialize --> YAML
    Serialize --> XML
    Serialize --> CSV
    Serialize --> TOML
```

Le navigateur charge l’interface et récupère la liste des formats auprès de
l’API. Lors d’une conversion, le serveur analyse le contenu source en valeur
JavaScript, puis le sérialise dans le format de destination choisi. Le résultat
est renvoyé au navigateur en JSON. Les erreurs de saisie ou de conversion sont
également renvoyées à l’interface pour être affichées à l’utilisateur.
