# עין התנשמת · Owl's Eye

רחפן חכם שמאתר סימני מכרסמים בשדות בעזרת בינה מלאכותית, בונה מפת פעילות וממליץ היכן להציב תיבות קינון לתנשמות ולבזים.
פרויקט של תלמידי כיתה ט', חט"ב אלזהראא – נצרת.

A smart drone concept that finds signs of rodent activity in farm fields with AI, builds an activity heatmap and recommends where to place barn owl and kestrel nest boxes. A 9th-grade competition project (Hebrew, RTL).

## What's inside

| File | What it is |
|---|---|
| `index.html` | Interactive website: labelled drone diagram, live mission simulation, heatmap, nest box algorithm, AI threshold experiment, flight-height calculator |
| `slides.html` / `slides.pdf` | 14-slide presentation (←/→ to move, **N** speaker notes, **F** full screen) |
| `poster.html` / `poster.pdf` | One-page poster (A-series ratio, prints at A3/A2/A1) |
| `guide.html` / `guide.pdf` | Student guide: explanations, Hebrew–Arabic glossary, script, judge Q&A |

## How to open

No installation and no internet needed. Open `index.html` in Chrome or Edge.

## Editing names

Student, teacher and school names live in one place: `assets/js/config.js`. Every page updates from it. Re-print the PDFs from the browser after editing.

## Note

The field and the rodent signs in the simulation are computer-generated. The activity heatmap and the nest box recommendation algorithm genuinely calculate from that data (`assets/js/field-sim.js`).
