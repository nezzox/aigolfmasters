# AI Golf Masters

Den första soloprototypen innehåller **Burn**, hål 1 på Old Course i St Andrews. Banan är handbyggd utifrån hålets layout, utan inmätta höjder eller inklistrade kart- eller klubbtillgångar. [Tekniska källor och terrängarbetet](docs/hole-01.md).

## Spela lokalt

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Öppna http://127.0.0.1:8000 i en WebGL 2-kompatibel webbläsare. Inga byggsteg, externa tillgångar eller serverkonton krävs.

1. Välj robotdelar och färger. Fördela de 50 startstegen mellan kraft, kontroll, kurva och spin, eller klicka på **Fördela jämnt**.
2. Efter flyovern: klicka på blyertsskissen för att sikta. Dra i linjens runda handtag för kurva, eller använd reglaget. Piltangenter flyttar punkten när skissen har fokus.
3. Byt klubba och spin efter behov. Ringen markerar ungefärlig räckvidd; den fyllda roströda punkten markerar första landningen och den ihåliga punkten uppskattat stopp. Med puttern är punkten ditt planerade rollmål.
4. Klicka **Lås slaget**. Roboten svingar själv, sedan följer kameran bollen. Spela hålet klart för att se scoren och prispengarna.

Roboten och prissaldot sparas i samma webbläsare. Första prototypen har inga inköp, online-lobbyer eller fullständiga ronder. Väderscenarierna är valbara, inte realtidsväder.

## Tester

```sh
node --test tests/*.test.mjs
```

## Planerad drift

Klient och statiska banpaket på GitHub Pages. Multiplayer planeras som en separat tjänst på samma RareCloud-VPS som Dangerous Waters. Process, sökväg och matchdata ska vara separata. Inget är publicerat eller aktiverat i den här förändringen.
