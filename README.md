# Carl

Application mobile perso d'apprentissage à long terme. On importe un document (PDF, PowerPoint, texte), Carl le découpe en parties courtes et pose des questions ouvertes après chaque partie. Il les repose ensuite selon un calendrier de répétition espacée.

Expo SDK 58, Expo Router, SQLite local (Drizzle). Les routes API Expo appellent Claude côté serveur : la clé Anthropic n'est jamais dans l'app.

## Démarrer

```powershell
npm.cmd install
```

Copie `.env.example` en `.env` et remplis-le. `ANTHROPIC_API_KEY` est nécessaire pour importer. `APP_TOKEN` et `EXPO_PUBLIC_APP_TOKEN` prennent la même valeur, différente de `change-moi`. Ne commite jamais `.env`.

```powershell
npm.cmd start
```

Scanne le QR code avec Expo Go, sur le même Wi-Fi que le PC. Loin du PC : voir [docs/utiliser-sans-ordinateur.md](docs/utiliser-sans-ordinateur.md).

## Vérifier

```powershell
npm.cmd run typecheck
```

```powershell
npm.cmd run lint
```

```powershell
npm.cmd run test:coverage
```

## Où regarder

- [docs/plan-mvp.md](docs/plan-mvp.md) : état du projet, étapes, choix validés, cahier des charges, et ce qu'il faut savoir pour reprendre (étape 4).
- `src/app/` : les routes seulement. Les écrans sont dans `src/features/`, les composants dans `src/components/`, les tokens de design dans `src/theme/`.
- `docs/captures/` : captures de chaque étape.
