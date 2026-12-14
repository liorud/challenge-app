# Challenge – Fitness & Ernährung

React-App (Vite + TypeScript) für Training, Ernährung, Schlaf und Erfolge. Läuft auf dem iPhone als installierte Web-App (ohne Mac, ohne App Store) und ist für einen späteren nativen Build mit Capacitor vorbereitet.

## Funktionen

- **Onboarding** beim ersten Start: Name, Geschlecht, Alter, Größe, Gewicht, Aktivität, Ziel und Tempo. Daraus berechnet die App Grundumsatz (Mifflin-St Jeor), Gesamtumsatz, Kalorienziel, Makros und Wasserziel.
- **Home**: verbleibende Kalorien, Makro-Balken, Tagesverlauf (Schlaf, Mahlzeiten, Training auf einer 24-h-Leiste), Schlaf, Wasser, Trainingswoche, Gewichtskurve, Kalorien der letzten 7 Tage.
- **Fitness**: Läufe und Cardio (Laufen, Gehen, Wandern, Rad, Schwimmen) mit Pace und Kalorienschätzung. Krafttraining mit Übungen, Sätzen, kg und Wiederholungen, „Letztes Mal“-Hinweis, Training als Vorlage wiederholen, Bestleistungen (längster Lauf, schnellste Pace, geschätztes 1RM).
- **Ernährung**: Tagesansicht mit Mahlzeiten, Barcode-Scanner, Online-Suche und Nährwerte über Open Food Facts, manuelle Eingabe (Gesamtwerte oder pro 100 g), „Meine Lebensmittel“, Wasser-Gläser, Protein der letzten 7 Tage.
- **Erfolge**: Serie (Tage in Folge), Aktivitätskalender der letzten 16 Wochen und 31 Abzeichen, z. B. „30 Tage durchgezogen“, „Halbmarathon“, „10 Tonnen bewegt“.
- **Einstellungen**: Profil, Ziele (automatisch oder manuell), hell/dunkel/System, Trainingskalorien addieren, Backup exportieren/importieren, alles zurücksetzen.

Alle Daten bleiben auf dem Gerät (localStorage). Nur Barcodes und Suchbegriffe gehen an Open Food Facts.

## Am PC starten

```powershell
npm install
npm run dev
```

Dann http://localhost:5173 im Browser öffnen.

## Aufs iPhone bringen

### Online-Version (so ist es eingerichtet)

Die App ist auf GitHub Pages veröffentlicht: **https://liamdwl.github.io/challenge-app/**

1. Die Adresse in **Safari** auf dem iPhone öffnen (nicht in Chrome, nur Safari kann Apps zum Home-Bildschirm hinzufügen).
2. Teilen-Symbol (Quadrat mit Pfeil) → **„Zum Home-Bildschirm“** → „Hinzufügen“.
3. Die App ab jetzt nur noch über das Icon öffnen. Sie startet im Vollbild mit Startbildschirm und funktioniert auch offline.

**Updates:** Änderungen committen und auf `main` pushen. GitHub baut die App automatisch neu (`.github/workflows/deploy.yml`, dauert etwa 1 Minute). Die App auf dem iPhone lädt die neue Version beim nächsten Öffnen im Hintergrund und zeigt sie ab dem übernächsten Start.

Deine Daten liegen nur auf dem iPhone, nicht auf GitHub. Online ist nur der Code.

### A) Schnell testen im WLAN

PC und iPhone müssen im selben WLAN sein.

```powershell
npm run dev:phone
```

1. Im Terminal steht eine Zeile `Network: https://192.168.…:5173`. Diese Adresse in Safari auf dem iPhone öffnen.
2. Safari warnt vor dem Zertifikat (es ist selbst erstellt): „Details einblenden“ → „diese Website besuchen“.
3. Teilen-Symbol → „Zum Home-Bildschirm“.

Das funktioniert nur, solange `npm run dev:phone` am PC läuft.

### B) Bei einem anderen Hoster

```powershell
npm run build
```

Den Ordner `dist` bei einem kostenlosen Hoster veröffentlichen, z. B. per Drag & Drop auf https://app.netlify.com/drop (oder Vercel, Cloudflare Pages). Liegt die App dort in einem Unterordner, beim Bauen `BASE_PATH=/ordner/` setzen. Die HTTPS-Adresse dann in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

Danach startet die App im Vollbild wie eine normale App, funktioniert offline, und die Kamera für den Scanner ist freigegeben. Updates: neu bauen und `dist` erneut hochladen, die App holt sich die neue Version beim nächsten Start.

### C) Native App mit Capacitor

Dafür brauchst du einen Mac mit Xcode (oder einen Cloud-Build-Dienst).

```powershell
npm install @capacitor/ios
npx cap add ios
npm run cap:sync
npx cap open ios
```

In Xcode unter `Info.plist` den Eintrag `NSCameraUsageDescription` (z. B. „Zum Scannen von Barcodes“) ergänzen, sonst funktioniert der Scanner nicht.

## Backup

Die installierte Web-App hat ihren eigenen Speicher, getrennt von Safari. Wenn du die App vom Home-Bildschirm löschst, sind die Daten weg. Sichere sie regelmäßig über **Einstellungen → Backup exportieren**.

## Projektstruktur

```
src/
  App.tsx                 Navigation, Theme, Erfolgs-Benachrichtigungen
  screens/                Home, Fitness, Ernährung, Erfolge, Einstellungen, Onboarding
  features/               Sheets (Formulare) je Bereich, inkl. Barcode-Scanner
  components/             Glass-Tab-Bar, Sheet, Diagramme, Formular-Bausteine
  components/reactbits/   Counter (rollende Ziffern) von reactbits.dev
  lib/                    Berechnungen, Statistik, Erfolge, Open-Food-Facts-Anbindung
  store/                  Zustand-Stores (Daten werden lokal gespeichert)
  styles/                 Design-Tokens, Liquid-Glass-Stile, Screens
  assets/icons/           Eigene Icons (aus „app icons/“ erzeugt)
```

## Eigene Icons

Die Icons kommen aus dem Ordner `app icons/` (schwarze PNGs auf transparentem Hintergrund). Neue oder geänderte Icons dort ablegen und dann ausführen:

```
npm run icons:ui
```

Das Skript verkleinert sie nach `src/assets/icons/`. In der App färben sie sich automatisch passend (hell/dunkel, Akzentfarben). Ein neues Icon muss zusätzlich in `src/components/Icon.tsx` beim Typ `IconName` eingetragen werden.

Die iOS-Startbildschirme (schwarzer Verlauf mit Logo, für alle iPhones und iPads) erzeugt `npm run icons:splash`. Das Skript trägt die passenden Tags auch gleich in `index.html` ein.

Die frühere HTML-Version liegt unverändert in `www/index.html`.

## Hinweis

Kalorien- und Bedarfswerte sind Schätzungen und ersetzen keine ärztliche oder ernährungswissenschaftliche Beratung.
