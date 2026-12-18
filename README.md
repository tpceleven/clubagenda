# Clubagenda TC eleveN

De activiteitenkalender van TC eleveN, online op **https://agenda.tceleven.be** en getoond op tceleven.be (Club > Activiteitenkalender).

## Hoe werkt het?

- Alle activiteiten staan in één bestand: [`activities.json`](activities.json).
- Elke wijziging in dat bestand wordt automatisch gecontroleerd en staat binnen ongeveer een minuut online.
- Een fout in het bestand (verkeerde datum, ontbrekende naam, ...) gaat **niet** online: de controle houdt ze tegen en toont wat er mis is.
- Elke wijziging is terug te vinden (wie, wanneer, wat) en kan ongedaan gemaakt worden.

## Beheerpagina (aanbevolen)

**https://agenda.tceleven.be/beheer/** — formulier om activiteiten toe te voegen (ook herhalend: wekelijks, tweewekelijks, maandelijks), aan te passen, te kopiëren, te verbergen, te verwijderen en te exporteren (Excel of afdrukken).

- Aanmelden met een persoonlijke **beheersleutel** (GitHub fine-grained token): resource owner `tpceleven`, enkel repository `clubagenda`, permissie *Contents: Read and write*, vervaldatum max. 1 jaar.
- De sleutel blijft enkel in de browser van de beheerder. *Afmelden* wist hem van het toestel. Intrekken kan in GitHub (Settings → Developer settings → Personal access tokens) of door de organisatie-eigenaar.
- Elke opslag is een commit op `main` met de naam van de beheerder; de controle en publicatie lopen zoals hieronder.

## Een activiteit toevoegen of wijzigen

**Via ChatGPT (of een andere AI met toegang tot deze repository):** vraag bv. *"Voeg in activities.json een activiteit toe: Afterwork op 5 maart 2027 om 18:00, categorie Events, contact sophie.ally@tceleven.be."*

**Rechtstreeks in GitHub:** open `activities.json`, klik op het potlood (Edit), pas aan en klik op *Commit changes*.

Een activiteit ziet er zo uit:

```json
{
  "id": "afterwork-2027-03-05",
  "name": "Afterwork",
  "date": "2027-03-05",
  "endDate": "2027-03-05",
  "time": "18:00",
  "categories": ["Events"],
  "location": "Oever 3, 9850 Deinze",
  "audience": "Iedereen",
  "description": "Korte omschrijving",
  "contact": "sophie.ally@tceleven.be",
  "link": ""
}
```

| Veld | Uitleg |
|---|---|
| `id` | Unieke code, bv. naam + datum. Niet wijzigen bij bestaande activiteiten. |
| `name` | Titel (verplicht) |
| `date` / `endDate` | JJJJ-MM-DD. `endDate` = zelfde dag bij een eendaagse activiteit. |
| `time` | UU:MM of leeg |
| `categories` | Eén of meer van: `Tennis`, `Padel`, `Events`, `Jeugd`, `Andere` |
| `location`, `audience`, `description`, `contact`, `link` | Optioneel, mag leeg (`""`) |

Een activiteit verbergen zonder ze te verwijderen: voeg `"hidden": true` toe.

## Beheer

- Eigenaar: TC eleveN (organisatie `tpceleven` op GitHub).
- Beheerders: Jacob Mareen, Sophie Ally.
- Technisch: statische pagina (`index.html`), gehost via GitHub Pages; domein `agenda.tceleven.be` via een CNAME-record bij ITAF.
