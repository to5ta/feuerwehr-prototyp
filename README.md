# Feuerwehr-Prototyp

Ein kleines 3D-Minispiel für den Browser: Tor der Feuerwache öffnen, mit dem Löschfahrzeug durch die Stadt zum Brand fahren, mit dem Wasserwerfer löschen, weiter zum nächsten Brand.

Es ist ein früher, bewusst einfacher Prototyp (Version 0.2.0) ohne Ton, Levels und Speicherstand.

Direkt spielen: <https://to5ta.github.io/feuerwehr-prototyp/>

## Starten

`index.html` im Browser öffnen. Es gibt keinen Build und nichts zu installieren, three.js liegt bei. Der Browser braucht WebGL.

Falls der Browser lokale Dateien blockiert, hilft ein kleiner Webserver, zum Beispiel mit Python:

```
python -m http.server 8151
```

Danach `http://localhost:8151` öffnen.

## Steuerung

| Phase | Taste | Wirkung |
| --- | --- | --- |
| Wache | Leertaste halten | Tor öffnen |
| Fahren | Pfeiltasten oder WASD | Gas, Bremse, Lenken |
| Löschen | Pfeiltasten oder WASD | Wasserwerfer zielen |
| Löschen | Leertaste halten | Wasser |

Der gelbe Pfeil zeigt zum Brand. Im gelben Kreis hält das Auto von selbst an. Der Ring zeigt, wo das Wasser auftrifft; er wird grün, wenn dort ein Brandherd ist.

Auf Handy und Tablet erscheinen beim Spielen ein Joystick rechts und ein großer Knopf links:

- **Tor:** Knopf halten.
- **Fahren:** Joystick hoch gibt Gas, runter bremst und fährt rückwärts, seitlich lenkt. Alles geht stufenlos und gleichzeitig.
- **Löschen:** Der Joystick zielt, der Knopf spritzt.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `index.html`, `style.css` | Seite und Anzeige |
| `js/helfer.js` | Modelle aus Grundkörpern bauen, Schilder, Zufallszahlen |
| `js/eingabe.js` | Tastatur, Joystick und Knopf für den Finger |
| `js/stadt.js` | Straßen, Häuser, Feuerwache mit Tor, Hindernisse |
| `js/fahrzeug.js` | Löschfahrzeug: Modell, Fahrverhalten, Zusammenstöße, Wasserwerfer |
| `js/feuer.js` | Flammen, Rauch, Wasserstrahl und Treffer |
| `js/spiel.js` | Spielablauf, Kamera, Anzeige, Hauptschleife |
| `vendor/` | three.js r160 mit Lizenz |

Die Dateien sind klassische Skripte und werden in dieser Reihenfolge geladen. Der Einstieg zum Lesen ist die Funktion `step` in `js/spiel.js`: Sie rechnet einen Zeitschritt und wechselt zwischen den Phasen Tor, Ausrücken, Fahren, Löschen und Gelöscht.

## Lizenz

Feuerwehr-Prototyp © 2026 to5ta, lizenziert unter [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.de). Der vollständige Text steht in `LICENSE`.

Kurz gesagt: Nutzen, Ändern und Weitergeben sind erlaubt, wenn du to5ta als Urheber nennst, auf die Lizenz verweist und Änderungen kennzeichnest. Kommerzielle Nutzung ist nicht erlaubt. Bearbeitungen dürfen nur unter denselben Bedingungen weitergegeben werden. Maßgeblich ist der Lizenztext.

Ausgenommen ist der Ordner `vendor/`: [three.js](https://threejs.org) r160 steht unter der MIT-Lizenz, siehe `vendor/three-LICENSE.txt`. Das GitHub-Zeichen im Link ist eine Marke von GitHub.
