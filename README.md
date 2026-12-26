# MMM-Schulmanager

Stundenplan mit Vertretungen aus Schulmanager Online. Nutzt eine inoffizielle
Schnittstelle. Benötigt Node 18 oder neuer, kein `npm install`.

1. Ordner nach `MagicMirror/modules/` kopieren.
2. In `config/config.js`:

       {
         module: "MMM-Schulmanager",
         position: "top_left",
         header: "Stundenplan",
         config: {
           username: "deine@mail.de",
           password: "dein-passwort",
           student: "", days: 1, showTeacher: false
         }
       },

Achtung: `config.js` ist für jeden lesbar, der die MagicMirror-Weboberfläche
erreicht. Die Datei nicht weitergeben oder hochladen. Alternativ beide Felder
weglassen und SCHULMANAGER_USER / SCHULMANAGER_PASSWORD als Umgebungsvariablen setzen.

Abruf: 6-8 Uhr alle 10 Minuten, sonst stündlich. Nach Schulschluss erscheint
der nächste Schultag.

Fehler stehen am Spiegel und im Log. Nach falschem Passwort: MagicMirror neu starten.
