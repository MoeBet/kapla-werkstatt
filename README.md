# Kapla-Werkstatt

Offline-App für Holzplättchen im Kapla-Format: 421 Bauanleitungen in 3D (bis 1000 Steine), Ideen-Würfel, Baukasten, Umwerfen und Challenges.

- `docs/` ist die fertige App. GitHub Pages liefert den Hauptordner von `main` aus, `index.html` leitet dorthin weiter.
- `src/` enthält den Quellcode. `node src/build.js` prüft die Statik aller Modelle und aktualisiert `docs/`.

Auf dem iPhone: Seite in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“. Einmal mit Internet starten, danach läuft sie offline. Bauten, Fotos und Ergebnisse bleiben auf dem Gerät.

Verwendet [three.js](https://threejs.org) (MIT) und [Rapier](https://rapier.rs) (Apache 2.0), siehe `docs/licenses/`. Kein offizielles Produkt der Marke KAPLA.
