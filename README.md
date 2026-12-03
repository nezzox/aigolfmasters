# AI Golf Masters

Soloprototypen innehåller **Burn**, hål 1 på Old Course i St Andrews. Höjdmodellen utgår från öppna skotska LiDAR-data, men spelytorna och miljön är modellerade för prototypen. [Terrängkällor](docs/hole-01.md) · [Ljudkällor](docs/sound-credits.md) · [Material](docs/world-materials.md).

## Spela lokalt

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Öppna http://127.0.0.1:8000 i en WebGL 2-kompatibel webbläsare. Inga byggsteg, externa tillgångar eller serverkonton krävs.

1. Välj robotdelar och färger. Fördela de 50 startstegen mellan kraft, kontroll, kurva och spin, eller klicka på **Fördela jämnt**.
2. Efter flyovern: klicka i **Planera slag** för att sikta. 3D-banan fyller skärmen och planeringen försvinner under slag och bollflykt. Dra i linjens runda handtag för kurva, eller använd reglaget. Piltangenter flyttar punkten när skissen har fokus.
3. Byt klubba och spin efter behov. Ringen markerar ungefärlig räckvidd; den fyllda roströda punkten markerar första landningen och den ihåliga punkten uppskattat stopp. Med puttern är punkten ditt planerade rollmål.
4. Klicka **Lås slaget**. Roboten svingar själv, sedan följer kameran bollen. **Ljud** växlar mellan på och av; inställningen sparas i webbläsaren. Spela hålet klart för att se scoren och prispengarna.

3D-vyn anpassar den interna upplösningen till skärm och belastning. Bollens studs och rull påverkas av terräng, underlag och väta.

Roboten och prissaldot sparas i samma webbläsare. Robotvyn i verkstaden visar samma modell som ute på banan. Dra i den eller använd vänster/högerpil för att rotera. Första prototypen har inga inköp, online-lobbyer eller fullständiga ronder. Väderscenarierna är valbara, inte realtidsväder.

## Tester

```sh
node --test tests/*.test.mjs
```

## Planerad drift

Klient och statiska banpaket på GitHub Pages. Multiplayer planeras som en separat tjänst på samma RareCloud-VPS som Dangerous Waters. Process, sökväg och matchdata ska vara separata. Den första soloversionen är publicerad på [GitHub Pages](https://nezzox.github.io/aigolfmasters/). Ingen RareCloud-tjänst är aktiverad för golfen.
