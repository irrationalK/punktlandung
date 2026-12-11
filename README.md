# Punktlandung

Tipps & Lösungen für den Unterricht – sortiert nach Fach und Klasse.

Jede Tippseite ist eine eigene HTML-Datei, zum Beispiel
[`inhalte/mathe/ef/bluetenaufgaben.html`](inhalte/mathe/ef/bluetenaufgaben.html).
Startseite, Fach- und Klassenübersichten entstehen automatisch.

```
inhalte/
└── mathe/                    ← Fach (Ordnername)
    └── ef/                   ← Klasse / Kurs (Ordnername)
        └── bluetenaufgaben.html
```

Die Seite ist danach erreichbar unter `…/mathe/ef/bluetenaufgaben.html`. Diese Adresse kannst du für einen QR-Code nutzen.

---

## Neue Tippseite hochladen (im Browser, ohne Programmieren)

1. Öffne das Repository auf GitHub und gehe in den Ordner der Klasse, z. B. `inhalte/mathe/ef`.
2. Klicke auf **Add file → Upload files** und ziehe deine HTML-Datei hinein.
3. Klicke auf **Commit changes**.
4. Nach etwa einer Minute ist die Seite online und steht in der Übersicht.

**Neue Klasse oder neues Fach:** Ziehe im Upload-Fenster einen ganzen Ordner hinein, z. B. `q1` mit deiner Datei darin.
Oder klicke auf **Add file → Create new file** und tippe als Namen `inhalte/physik/q1/` und dann den Dateinamen ein.
GitHub legt die Ordner dabei automatisch an.

### Tipps zu Dateinamen

- Nur Kleinbuchstaben, Zahlen und Bindestriche, z. B. `bluetenaufgaben.html`. So bleiben die Links (und QR-Codes) kurz und sicher.
- Optional mit Datum vorne: `2026-12-10-bluetenaufgaben.html`. Dann wird die Stunde mit diesem Datum einsortiert.
- Beginnt ein Dateiname mit `_` (z. B. `_klausur-loesung.html`), ist die Seite online, aber **nicht in der Übersicht** gelistet. Das ist praktisch, wenn du sie erst später freigeben willst. (Wer den Link kennt, kann sie trotzdem öffnen.)
- Eine bestehende Seite ändern: Lade einfach eine Datei mit **demselben Namen** hoch. Der Link bleibt gleich.

### Woher kommen Titel, Beschreibung und Datum?

Das Build-Skript liest sie aus deiner HTML-Datei:

| Angabe       | Quelle (in dieser Reihenfolge)                                                                |
|--------------|-----------------------------------------------------------------------------------------------|
| Titel        | `<meta name="punktlandung:titel">` → `<title>` → erste `<h1>` → Dateiname                     |
| Beschreibung | `<meta name="punktlandung:beschreibung">` → `<meta name="description">`                       |
| Datum        | `<meta name="punktlandung:datum" content="2026-12-10">` → Datum im Dateinamen → Hochlade-Datum |

Du musst nichts davon angeben. Eine gute `<title>`-Zeile reicht.

---

## Einstellungen: `punktlandung.json`

```json
{
  "titel": "Punktlandung",
  "untertitel": "Tipps & Lösungen",
  "faecher": {
    "mathe": { "name": "Mathematik", "kuerzel": "M", "farbe": "gelb" }
  },
  "klassen": { "ef": "EF", "q1": "Q1" },
  "projekte": [
    { "name": "Quizel", "beschreibung": "Quiz zum Üben", "link": "", "farbe": "rot" }
  ]
}
```

- **faecher**: schöner Name, Kürzel und Farbe je Fach-Ordner. Die Reihenfolge hier ist auch die Reihenfolge auf der Startseite.
  Fächer, die hier fehlen, erscheinen trotzdem (mit automatischem Namen und Farbe).
- **klassen**: Anzeigename und Reihenfolge der Klassen-Ordner (optional).
- **Farben:** `gelb`, `gruen`, `blau`, `rot`, `lila`.
- **projekte**: Links zu weiteren Projekten auf der Startseite.
  Ohne `link` steht dort „kommt bald“. Sobald Quizel online ist, trägst du die Adresse bei `link` ein.

---

## Einmalig einrichten: Veröffentlichung mit GitHub Pages

1. Auf GitHub: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
2. Der Branch, auf dem du hochlädst, muss `main` heißen (Standard-Branch).
3. Fertig. Jeder Upload startet automatisch den Ablauf „Punktlandung veröffentlichen“ (unter **Actions** zu sehen).
   Die Adresse lautet dann `https://<dein-github-name>.github.io/punktlandung/`.

Eine eigene Domain (z. B. `punktlandung.de`) kannst du später unter **Settings → Pages → Custom domain** eintragen.

## Lokal ansehen (optional)

Du brauchst [Node.js](https://nodejs.org) ab Version 18.

```bash
node scripts/build.js
```

```bash
python3 -m http.server -d _site 8000
```

Dann <http://localhost:8000> im Browser öffnen.

## Aufbau

| Pfad                         | Inhalt                                                     |
|------------------------------|------------------------------------------------------------|
| `inhalte/`                   | deine Tippseiten (Fach / Klasse / Datei)                   |
| `punktlandung.json`          | Namen, Farben, Reihenfolge, verlinkte Projekte             |
| `assets/punktlandung.css`    | Design der Übersichtsseiten                                |
| `scripts/build.js`           | baut die Seite nach `_site/` (ohne Zusatzpakete)           |
| `.github/workflows/pages.yml`| veröffentlicht automatisch bei jedem Upload                |
