# Ouvrir Carl dans Expo Go sans être devant l'ordinateur

Deux méthodes, selon que le PC reste allumé ou non. La clé Anthropic reste toujours côté serveur : elle n'est jamais dans l'app.

## Méthode 1 — le PC reste allumé

Le PC sert l'app et les routes `/api` comme d'habitude, mais par un tunnel Internet : le téléphone n'a plus besoin d'être sur le même Wi-Fi.

1. Sur le PC, dans le dossier du projet :

   ```powershell
   npm.cmd run start:tunnel
   ```

   Depuis le SDK 58, ce tunnel demande d'être connecté à un compte Expo (`npx.cmd expo login`, à faire toi-même). Sans compte, passe par ngrok :

   ```powershell
   npm.cmd install --no-save @expo/ngrok@^4.1.0
   ```

   ```powershell
   npx.cmd expo start --tunnel ngrok
   ```

   L'installation locale (`--no-save`) contourne un défaut de Windows où Expo ne trouve pas ngrok installé globalement ; un prochain `npm install` la retire, il suffit alors de la relancer.
2. Expo affiche un QR code et une adresse `exp://….exp.direct`.
   - **QR code** : scanne-le avec l'appareil photo (iPhone) ou depuis Expo Go (Android).
   - **Lien** : envoie-toi l'adresse `exp://…` (mail, note, message), puis touche-la sur le téléphone. Expo Go s'ouvre.
3. Ensuite, Expo Go garde le projet dans « Récemment ouverts » : tant que le PC tourne, tu le rouvres de n'importe où.

`.env` doit contenir `ANTHROPIC_API_KEY`, `APP_TOKEN` et `EXPO_PUBLIC_APP_TOKEN` (même valeur que `APP_TOKEN`), comme en local. Laisse `EXPO_PUBLIC_API_URL` vide : l'app appelle le PC par le tunnel, en https.

Limite : si le PC s'éteint ou se met en veille, l'app ne charge plus et l'import ne marche plus.

## Méthode 2 — le PC peut être éteint (serveur et app en ligne chez Expo)

Deux pièces à mettre en ligne :

- les routes `/api` (lecture des PDF, analyse, questions) sur **EAS Hosting** ;
- l'app elle-même sur **EAS Update**.

Ces commandes publient sur ton compte Expo. Lance-les toi-même, ou demande-moi de le faire au moment voulu.

### Une fois

1. Créer un compte sur [expo.dev](https://expo.dev/signup), puis :

   ```powershell
   npx.cmd eas-cli@latest login
   ```

2. Lier le projet et configurer les mises à jour :

   ```powershell
   npx.cmd eas-cli@latest update:configure
   ```

   La commande ajoute `runtimeVersion`, `updates.url` et l'identifiant du projet dans `app.json`. Elle installe `expo-updates` si besoin.
3. Déclarer les secrets du serveur sur EAS. Tu tapes les valeurs toi-même, elles ne passent pas par le dépôt.

   ```powershell
   npx.cmd eas-cli@latest env:create --name ANTHROPIC_API_KEY --environment production --visibility secret
   ```

   ```powershell
   npx.cmd eas-cli@latest env:create --name APP_TOKEN --environment production --visibility secret
   ```

### Mettre le serveur en ligne

```powershell
npx.cmd expo export --platform web
```

```powershell
npx.cmd eas-cli@latest deploy --environment production
```

La commande donne une adresse du type `https://carl--xxxx.expo.app`. Ajoute ensuite deux variables à l'environnement `preview`, utilisées par l'app publiée :

- `EXPO_PUBLIC_API_URL` = cette adresse ;
- `EXPO_PUBLIC_APP_TOKEN` = la même valeur que `APP_TOKEN`.

### Publier l'app

```powershell
npx.cmd eas-cli@latest update --channel preview --message "Carl" --environment preview
```

La page de la mise à jour sur expo.dev affiche un QR code et un lien d'aperçu.

- Si ton Expo Go propose de l'ouvrir : c'est fait, plus besoin du PC.
- Sinon (selon les versions, Expo Go ne charge plus les mises à jour publiées), il faut une fois une « development build » de Carl : `eas build --profile development`, installée sur le téléphone. Elle charge ensuite chaque mise à jour par son lien ou son QR code.

Vérifie les options exactes avec `--help` avant de lancer une commande : le CLI d'EAS évolue souvent.

### À savoir

- **Les données sont stockées par app.** Les documents importés avec le PC (méthode 1) ne sont pas forcément visibles dans la version publiée (méthode 2), et inversement : chaque version a sa propre base sur le téléphone.
- **Le jeton.** `EXPO_PUBLIC_APP_TOKEN` est lisible dans l'app : il évite seulement que n'importe qui utilise ton serveur. La clé Anthropic, elle, ne quitte jamais le serveur.
- **Le coût.** EAS Hosting et EAS Update ont une offre gratuite. Les appels à Claude sont facturés sur ton compte Anthropic.
