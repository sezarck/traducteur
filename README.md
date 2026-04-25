# JamesTraductor Mobile (Expo)

Application mobile React Native/Expo inspiree du design de `Capture.PNG`, testable avec Expo Go.

## Fonctionnalites

- Traduction de texte via API MyMemory (`https://api.mymemory.translated.net`).
- Lecture vocale du texte traduit via `expo-speech`.
- Historique local des traductions via `@react-native-async-storage/async-storage`.
- Gestion des favoris.

## Lancer le projet

1. Installer les dependances:

```bash
npm install
```

2. Demarrer Expo:

```bash
npm run start
```

3. Ouvrir Expo Go sur ton telephone et scanner le QR code.

## APIs utilisees

- **Traduction**: API MyMemory (gratuite, sans cle obligatoire).
- **Voix**: API native du mobile via `expo-speech`.
- **Stockage local**: AsyncStorage.

## Structure utile

- `App.js`: interface mobile + logique traduction/favoris/historique.
- `app.json`: configuration Expo.
- `index.js`: point d'entree Expo.
