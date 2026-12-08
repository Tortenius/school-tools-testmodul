# Stoppuhr & Countdown – externes Modul für School-Tools

Nachinstallierbares Modul für [School-Tools](https://github.com/Tortenius/school-tools):
große Stoppuhr (mit Runden) und Countdown für den Unterricht. Am Ende des Countdowns
blinkt die Anzeige, ein Signalton erklingt (abschaltbar) und School-Tools blendet einen
Hinweis ein.

- **ID:** `stoppuhr` · **Recht:** `stoppuhr.use`
- **Fähigkeiten:** `toast` (Hinweis am Ende), `storage` (letzte Countdown-Zeit, Signalton an/aus)
- Kein Netz, keine Dateien, keine Personendaten. Läuft in School-Tools abgeschottet im
  sandboxed iFrame; Farben und Hell/Dunkel kommen vom Hauptprogramm.
- Bedienung: Leertaste = Start/Pause, `R` = Zurücksetzen.

## Aufbau

```
module/           Inhalt des Pakets (wird 1:1 gezippt)
  manifest.json   ID, Version, Rechte, Fähigkeiten
  index.html      Startseite
  app.js          Logik
  host.js         Client der Host-API (Kopie aus examples/ota-module-example)
  style.css       Darstellung mit den --st-*-Variablen von School-Tools
scripts/pack.mjs  Paket bauen, Registry-Eintrag ausgeben
dist/             gebaute zip (nicht im Repo)
```

Zum Ausprobieren ohne School-Tools `module/index.html` direkt im Browser öffnen
(Einstellungen werden dann nicht gespeichert).

## Paket bauen

Braucht Node ≥ 20 und das School-Tools-Repo als Nachbarordner (`../school-tools`) –
sonst den Pfad per `SCHOOL_TOOLS_DIR` angeben.

```powershell
npm run pack
```

Ergebnis: `dist/stoppuhr-<version>.zip`, SHA-256 und der fertige Eintrag für
`registry/modules.json`. Das Packen ist reproduzierbar (gleiche Dateien → gleicher Hash).

## Neue Version veröffentlichen

1. `version` in `module/manifest.json` erhöhen (z. B. `1.0.1`) und committen.
2. `npm run pack`.
3. Auf GitHub in diesem Repo ein Release mit Tag **`v<version>`** anlegen (z. B. `v1.0.1`)
   und `dist/stoppuhr-<version>.zip` als Asset hochladen – **Dateiname nicht ändern**,
   die URL im Registry-Eintrag hängt davon ab.
4. Im School-Tools-Repo den ausgegebenen Eintrag in `registry/modules.json` eintragen
   (alten `stoppuhr`-Eintrag ersetzen), dann signieren, prüfen, committen, pushen:

   ```powershell
   node scripts/module-sign.mjs sign
   node scripts/module-sign.mjs verify --public-key <öffentlicher Schlüssel>
   git add registry/modules.json registry/modules.json.sig
   git commit -m "Registry: stoppuhr <version>"
   git push origin main
   ```

Die Apps sehen das Update nach spätestens 24 Stunden oder per **Module → Jetzt prüfen**.
Details: `docs/externe-module.md` im School-Tools-Repo.
