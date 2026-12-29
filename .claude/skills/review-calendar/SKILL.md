---
name: review-calendar
description: Reviews a year's JSON calendars (a folder such as 2027/) sent by the church's congregations and departments. Compares them with the original drafts (.txt, .pdf, photos), finds errors, inconsistencies and missing data, applies the safe fixes and maintains perguntas-pendentes.txt. Use when the user asks to review, analyze, check or fix the calendars (in any language, e.g. "revisar os calendários"), or when a new congregation or department calendar arrives.
---

# Review the year's calendars

The calendars live in one folder per year (for example `2027/`). Each congregation (`cong-*.json`) or department (`dep-*.json`) sends a JSON exported by the app. Often it also sends the original draft (`.txt`, `.pdf`, `.heic`) with the same name. The file `perguntas-pendentes.txt` holds the open questions the church still needs to answer.

**Everything the user or the church reads must be in Brazilian Portuguese (pt-BR)**, in plain language: the report, the questions, and `perguntas-pendentes.txt`. The user forwards the questions to people at the church. These instructions and the scripts are in English, but the output is not.

## Step by step

1. **Run the automatic analysis** (read-only, changes nothing):
   ```
   python3 -I .claude/skills/review-calendar/scripts/analyze.py <year-folder>
   ```
   It lists every event with the weekday of each date and points out: structural problems, copied files, extra whitespace, locations spelled in different ways, services that should be weekly, and conflicts between one-off events.

2. **Read the original drafts** and compare them event by event with the JSON:
   - `.txt`: read directly.
   - `.pdf`: read with the Read tool.
   - `.heic`: convert first with `sips -s format jpeg <file>.heic --out <scratchpad>/x.jpg -Z 1600` and read the image.
   - Check: date, weekday, "which week of the month", time, location and name.

3. **Check the dates** when the draft says something like "2ª quarta de maio dia 05" (2nd Wednesday of May, day 05):
   ```
   python3 -I .claude/skills/review-calendar/scripts/check_dates.py <year> <month> <ordinal> <weekday> <day>
   ```
   `weekday` accepts English (`mon tue wed thu fri sat sun`) or Portuguese (`seg ter qua qui sex sab dom`), matching how the draft wrote it.
   - **Always check whether the draft was written while looking at the previous year's calendar.** If the written days fall on the right weekday only in the previous year, recompute the dates for the correct year from the description (for example "2ª quarta") and fix them.
   - If the written day falls on the right weekday in the calendar's year, the year is right. If only the ordinal does not match, keep the **written day** and ask. The script shows the "calendar grid row", which sometimes explains the ordinal: the person counted by the row of the wall calendar, not by occurrence.

4. **Read `perguntas-pendentes.txt`** so you do not repeat questions already asked and to see what has already been answered.

5. **Present the report** (see the format below). **Do not change any file in this step.**

6. **When the user says to apply:**
   - **Before any change, make a copy** of the files that will change. The year folder may not be in git. Keep the copy somewhere that will not be wiped (for example `<year-folder>/.backup/<date>/`) and say where it is. The scratchpad can be cleared at any time: do not rely on it alone.
   - Edit with a Python script that loads and writes the JSON: `ensure_ascii=False`, `indent=2`, and keep the trailing newline if there was one. Change only the fields that need it.
   - Afterwards, confirm that every file still parses, that the number of events is right and that no ID repeats.
   - **Delete a file** (for example a duplicate copy) **only with explicit confirmation**.
   - New event: use a numeric `id`, as a string, that does not yet exist in any file in the folder.

7. **Update `perguntas-pendentes.txt`** whenever the user asks, or when they answer questions:
   - Remove the answered questions and apply the answers to the JSON files.
   - Organize by section (`Congregação X` / `Departamento de X`), with questions numbered from 1 in each section.
   - Each question gives the date with its weekday, what the draft says, what was put in the JSON and what needs to be confirmed.
   - When a question involves two sections, write it in one and reference it in the other ("ver a pergunta 3 do Departamento de Missão").
   - Write it in pt-BR.

## Report format

Write the report in pt-BR. Group the points like this (keep these headings in Portuguese):
- **Com certeza** (certain): can be fixed without asking, and the meaning does not change (whitespace, obvious typos, capitalization of event names, spelling of a known location).
- **Quase certo** (almost certain): almost sure, but tell the user (for example, moving the location out of the name into the location field).
- **Precisa confirmar** (needs confirmation): only the church can answer. Becomes a question in `perguntas-pendentes.txt`.

Mark with 🆕 whatever is not yet in `perguntas-pendentes.txt`. End by saying what can be applied now.

## User's rules (decisions already made)

Do not ask again about anything below.

**What is NOT a problem (do not point out, do not ask):**
- **A special event on the day of a fixed service** at the same location: the event **replaces** the service. This also applies to a monthly service on the day of a weekly one (example: youth service on the 3rd Wednesday, in place of the doctrine service). The PDF shows fixed services as a rule ("Toda quarta-feira – …"), so nothing needs to change in the data.
- **Different congregations with events on the same day or time.** "Encontro unificado", "Consagração unificada" and similar events are **per congregation**. Do not compare dates across congregations.
- **Events without a department**, including Mother's Day and Father's Day. The department may vary or not exist. Leave it as is.
- **Calendars that have not arrived yet** (Sede, Jovens, Assistência Social, other congregations). They will be sent later.
- **Events the congregation did not include.** Do not suggest anything ("vão fazer Dia das Crianças?", "quais são os cultos fixos?", "há outros eventos?").

**What IS a problem:**
- **Two one-off events at the same location, day and time.** This is the only scheduling conflict worth asking about.
- A date that does not fall on the written weekday, or that was computed from the wrong year.
- An event without a location, or with the location written only in the name.
- A duplicate file (for example a name with a typo and the same events).
- A recurrence the app cannot draw (monthly without `weekOfMonth`, without `daysOfWeek`).

**Defaults to fix without asking:**
- **Missing time:** `19:00`. Exception: the EBD (Sunday school) end-of-quarter closing is `09:00`.
- **Culto evangelístico and Círculo de oração are every week.** If they are monthly from the 1st to the 4th week, change to `{"type": "weekly", "interval": 1, "daysOfWeek": [...]}`.
- Trim leading and trailing whitespace from `name` and `location`.
- Fix obvious typos ("dias dos pães" → "Dia dos pais", "circuito de oração" → "círculo de oração", "Cede" → "Sede").
- **Capitalization of event names:** only the first letter is uppercase ("Culto da família", "Campanha mensagem da cruz", "Culto do dia das mães"). If the name starts with a number, the first word keeps the uppercase ("13ª Semana pentecostal", "4º Encontro de mulheres"). Exceptions that keep their uppercase:
  - Acronyms: `EBD`, `EBF`, `CADUD`, `EMADBEQ`, `EIADBEQ`, `ESADBEQ`.
  - Proper names: Deus, Cristo, people (with their title, "Pb. Marcos Aurélio"), cities, states and congregations ("Ceará para Cristo", "Inauguração do templo Sede").
  - This applies to `name` only, never to `location`. Fix it in the year folder's files and in the consolidated `calendario-<year>.json`, if it exists.
- A "todo o mês" (whole month) period becomes a single event from day 1 to the last day of the month.

**Official spelling of locations.** The `location` field holds **only the name** of the congregation, **without "Congregação" in front** ("Fogareiro", not "Congregação Fogareiro"). If it comes with "Congregação", "Cong." or "Congregação do/da", remove it.
- `Sede`
- `Fogareiro`, `Maraquetá`, `Jupira`, `Carnaubinha`
- `Jaime Lopes`, `Pompéia`, `Conjunto Esperança` (the draft writes "C. Esperança" or "Conj. Esperança"), `Uruquê`
- `Monteiro de Morais` (the draft writes "M. Morais" or "M. de Morais"), `Pontal Alegre`, `Belém`, `Sabonete`, `Camará`
- Other locations carried over from the 2026 calendar, kept as they were: `Quinin`, `Guarujá`, `Belo Monte`, `Riacho dos Algodões`
- Fogareiro preaching points: `Montevidéo`, `Monte Castelo`, `Tigre dos Carneiros`, `Torado`, `Tinguir`, `Santa Helena`, `Retiro`, `Jurema`
- Citywide event: `Quixeramobim`

**Acronyms and names:**
- `EIADBEQ` = Encontro Infantil da Assembleia de Deus no Brasil em Quixeramobim (Children's Department). `EMADBEQ` is the youth one (JOV) and `ESADBEQ` the women's one (SEN, Encontro de Mulheres at Sede).
- Department codes accepted by the app (see `src/components/EventForm/EventForm.tsx`): MIS, JOV, SEN, INF, EBD, FAM, ASO, VAR (Varões, the men's group).
- The Women's Department prayer circle service (Culto do Círculo de Oração) is organized by the department itself (SEN).

## How the app reads the data

- `weekOfMonth: [n]` = the n-th time that weekday appears in the month (days 1–7 = 1st, 8–14 = 2nd…). `[1,2,3,4]` does **not** include the 5th occurrence. `[5]` = the **last** one in the month (4th or 5th), shown as "ÚLTIMA QUA".
- `daysOfWeek`: 0 = Sunday … 6 = Saturday.
- Dates in `YYYY-MM-DD` are read as local dates, with no timezone issue.
- `endDate` is optional. Without it, the event lasts a single day.
