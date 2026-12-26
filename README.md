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
           student: "", days: 2, showTeacher: false
         }
       },

Achtung: `config.js` ist für jeden lesbar, der die MagicMirror-Weboberfläche
erreicht. Die Datei nicht weitergeben oder hochladen. Alternativ beide Felder
weglassen und SCHULMANAGER_USER / SCHULMANAGER_PASSWORD als Umgebungsvariablen setzen.

Fehler stehen am Spiegel und im Log. Nach falschem Passwort: MagicMirror neu starten.
