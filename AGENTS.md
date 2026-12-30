# Vejledning til alle AI'er, der arbejder på siden

Gælder Antigravity, ChatGPT/Codex, Claude og andre. Appen er på dansk og skal blive ved med at være det.

Siden ligger på https://jkc-familie.github.io/familien/. Repoet hed `familie` indtil 28. december 2026.

**Repoet er offentligt, så alt indhold skal være låst.** Koden til appen, personerne, billederne og teksterne ligger krypteret i `d/`. Du låser dem op i mappen `ulaast/`, retter dér, og låser igen. `ulaast/` kommer aldrig på GitHub.

## Sådan arbejder du

Kræver Git og Node. Der skal ikke installeres andet.

1. Hent det nyeste, og lav en ny gren til opgaven: `git switch main`, `git pull` og `git switch -c antigravity/<emne>` eller `chatgpt/<emne>`.
2. `node laas-op.mjs` låser op. Første gang spørger den om kodeordet. Kan du ikke taste, så giv det i miljøvariablen `KODEORD`. Senere henter den bare det nyeste ind i `ulaast/` og bevarer dine rettelser.
3. Ret i `ulaast/`. Se appen med `node vis.mjs` på http://localhost:8123/, og prøv den på både computer- og telefonbredde.
4. `node laas.mjs "Kort besked på dansk"` kontrollerer, låser, laver et commit og sender grenen. Brug den i stedet for `git commit` og `git push`.
5. Åbn en pull request til `main`, når opgaven er færdig. Skriv kort, hvad der er ændret, og hvad du har prøvet. Flet den ikke selv: Claude kontrollerer og samler.

## Regler

- **Skriv aldrig kodeordet, navne eller oplysninger om personer i noget, alle kan læse:** beskeder til commits, grennavne, pull requests, kommentarer, issues og filer uden for `ulaast/`. Læg heller ikke skærmbilleder af appen dér.
- Flyt aldrig noget ud af `ulaast/`, og gå aldrig uden om kontrollen, heller ikke med `--no-verify`. Siger et script STOP, så ret årsagen.
- Læg aldrig noget direkte på `main`, ret ikke i en anden AI's gren, brug aldrig force-push, og omskriv ikke historikken.
- Ret kun kode og design: `ulaast/app/index.html` og css- og js-filerne ved siden af. Hent ikke skrifttyper, scripts eller andet udefra. Skal noget i `skal/` eller scripts i roden ændres, så skriv det i en pull request for sig.
- Ret ikke selv i oplysninger om personer: `personer/`, `blob/`, `app/img/`, `app/arbejde.json`, `app/fortaelling.json` og navne og fakta i koden. Finder du en fejl eller noget nyt, så skriv det i en ny fil i `ulaast/fund/` med kilde og link. Claude kontrollerer det og lægger det ind.
- Send ikke personoplysninger eller billeder til andre tjenester, og læg ikke appen op andre steder.
- Bevar de funktioner, der er.
- Mangler der filer i `ulaast/`, stopper scriptet. `node laas-op.mjs --hent` henter dem igen. Brug kun `--slet`, når de skal væk med vilje.

## Hvad ligger hvor i `ulaast/`

- `app/index.html`: siden, træet, kortet og personkortene. `bevaegelse`: Slægten i bevægelse. `fortaelling`: fortællingen og tidslinjen. `hvem`: ”Hvem er du?”. `fuld`: fuld skærm. `telefon`: fanerne i bunden på telefonen, og vejledningen til at lægge siden på hjemmeskærmen. `foreslaa`: ”Ved du mere?” på kortene, hvor familien sender forslag og billeder. De lander låst i en postkasse uden for siden og ændrer ikke noget her. `app/postkasse.json` må ikke ændres eller kopieres ud af `ulaast/`.
- `personer/<id>.json`: én fil pr. person. `blob/<id>.jpg`: billederne, som appen henter på `/_blob/<id>`.
- `fund/`: nye oplysninger, der venter på kontrol.

Uden for `ulaast/` ligger det, der gør siden til en app på telefonen: `app.webmanifest` (navn og ikoner), `i/` (ikonerne) og `sw.js` (gemmer de låste filer, så siden også åbner uden net). `sw.js` må aldrig gemme noget, der er låst op. Ændres dens måde at gemme på, så sæt tallet i `NAVN` én op.

Siden, familien åbner, er `app.laast`. Den bygges kun, når der låses på `main`.

`1.laast` og `2.laast` er udgaver til hver sin side af familien, hver med sit kodeord. `skal/sider.mjs` laver dem ud fra de samme filer og udelader den anden sides personer, tekster og billeder. `med` er de få fra den anden side, der alligevel er med på træet, uden deres egen slægt; `byt` og `medOrd` retter deres kort til. `ulaast/sider.json` siger, hvilke ord og afsnit der ikke må med. Nævner koden personer fra den ene side, så sæt den mellem `/*{r*/` og `/*r}*/` (fars side) eller `/*{b*/` og `/*b}*/` (mors side), eller læg den i de lister, der allerede er der.

## Kun Claude

**Lægge personer ind.** Det sker direkte på `main`. Flere kan skrive på samme tid, fordi hver person har sin egen fil.

1. Kør `git pull` og `node laas-op.mjs` lige før, du retter, og læs personens fil igen. Ret kun de felter, det handler om, og bevar resten.
2. Behold filernes form: indrykning på ét mellemrum, felterne i alfabetisk orden, æ, ø og å skrevet direkte, og et linjeskift til sidst.
3. En ny person får det næste ledige id af samme slags. Et nyt billede hedder de første 32 tegn af filens sha256, `blob/<32 tegn>.jpg`, og skal være en jpg.
4. `node laas.mjs "Nye fund"`. Den stopper, hvis noget ser forkert ud for en gæst: umulige datoer og aldre, det samme punkt to gange på tidslinjen, samme portræt eller person to steder, eller to pladser for samme ane, der ikke er ens (`skal/tjek.mjs`). Ret fejlen. Er det rigtigt alligevel, så skriv det i `ulaast/godkendt.json` med en begrundelse. Er en anden kommet først, henter scriptet det ind og prøver igen. Er samme person rettet to steder på en måde, der ikke kan samles, ligger den anden udgave ved siden af som `.deres`. Behold begges oplysninger, slet `.deres`-filen, og kør igen.

**Samle en gren.** På et ajourført `main`: `git fetch`, `node laas-op.mjs --flet origin/<gren>`, prøv appen, og kør `node laas.mjs "Samlet: <emne>"`. Åbne filer, som grenen har ændret, kommer ikke med af sig selv.

**Skifte kodeord.** `KODEORD='…' node laas.mjs "Nyt kodeord" --nyt-kodeord` på `main`. Det låser ikke noget ude, som nogen allerede har hentet.

Med `--udgave=1` (fars side) eller `--udgave=2` (mors side) er det kodeordet til den udgave.

**Når en udgave til én side stopper.** `node laas.mjs` på `main` stopper, hvis en udgave nævner den anden side, og viser hvor. Ret teksten, eller tilføj ordet eller afsnittet i `ulaast/sider.json`. En sætning med et ord fra listen `ord` udelades af sig selv i personernes tekster.
