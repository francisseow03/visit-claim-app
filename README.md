# Visit & Claim (demo)

A playable demo of the field sales app: salesmen check in at customers and claim petrol, toll and meals against the day's visits, the accountant approves claims, and the boss sees the team's day and a 6-month report.

It follows the Figma design (teal with amber, Plus Jakarta Sans, white slim sidebar on desktop) and works in both phone and desktop layouts. It can be added to a phone's home screen.

**Everything here is sample data.** Companies, amounts and phone numbers are made up. People are shown by position only (Salesman 1 to 4, Accountant, Boss). Data is kept only in the browser (localStorage) and is rebuilt each new day, so each person who opens the link has their own copy. There is no database and no keys in this repo. When someone uses an AI button, what it needs goes to Claude through the small server in `server/`.

## Try it

Demo password for every account: `demo1234`, or tap an account on the login screen.

| Role | Login |
| --- | --- |
| Salesman | 012-345 6789 |
| Accountant | accountant@company.demo |
| Boss | boss@company.demo |

The whole app is in English and Chinese (中文); switch on the login screen or in Settings. Settings also lets you switch account and reset the sample data.

## What works

- **Salesman:** Today (visits this week, next visit, today's plan), customer list with search and add, follow-ups due and open complaints with Done and Undo, check in with GPS and a camera photo (warns when far from the customer or when the location can't be confirmed, and records it as it is), a reminder to finish a visit, visit form, new order linked to the visit, claims for today and the past 7 days with the day's visits pulled in, receipts by camera, a check before sending (missing receipt, receipt already used, repeated order number, unfinished visit), submit, My claims with the accountant's comments, resend a rejected claim, This week with visits by day, and Plan visits (pick a day this week or next, tick several customers, change the time, move or remove).
- **Accountant:** Claims to review with automatic checks (no visits, missing receipt, high amount per visit, far from the customer, location not confirmed, no photo, same receipt photo or order number used twice), bulk approve, claim detail with the visits on a map and photos, approve or reject with a comment, mark as paid, all claims, month-end export as CSV (download or copy) and print to PDF.
- **Boss:** Visit plans for the whole team (view only), Team today with an alert for anyone without a check-in, Needs attention (open complaints, overdue follow-ups, customers not visited for 30 days), today's map, team and customer lists, salesman profile, customer history, and the 6-month report (sales per RM 1 claimed, per salesman).

## Also in this version

- **Detail pages:** add and edit customers (with a duplicate warning), customer detail with orders, order detail (edit or delete), visit detail for the boss, and Manage team for the boss (add a salesman, switch off a login, move customers).
- **Guided tour:** opened from Settings → Show me around. A start screen lets people pick the language and which tour to take (a role's full tour or one chapter, such as Claims). The tour then lights up the real buttons one at a time and explains them. People tap the lit-up tab to move on, can skip it, and can come back to the start screen from Settings → Show me around. The steps are in `src/lib/tour-steps.js`, and each lit-up element has a `data-tour` name.
- **Import customers:** upload an Excel (.xlsx) or CSV list, match the columns (English or Chinese names), choose Existing or Potential for rows without a type, skip or update customers already in the list, and check every row before importing. Templates download as Excel or CSV. Excel files are read in the browser with no library.

## Tutorial

The first time each role logs in, the app asks for a language and goes straight into lesson 1 (`#/start`, `src/tour/Start.jsx`); it can be skipped. Lessons start with doing something: the salesman adds a customer, the accountant approves a claim, the boss adds a salesman. All lessons and the short films are under **Tutorial** in Settings (`#/learn`), 29 lessons and 135 steps in all. Lessons run on a practice copy, so real visits and claims never change, and the AI lessons use sample answers.

The lessons are written in English and Chinese. The voice and the films are in English; in Chinese the films start with Chinese subtitles.

The words are in `src/tour/lessons.js`. Each step has a voice file, `public/tutor/en/<lesson>-<step>.mp3` (made with ElevenLabs). After changing the words, record that file again and raise `VOICE` in `src/tour/Tour.jsx`. For the films in `public/films`, raise `FILMS` in `src/tour/Learn.jsx`.

## AI

- **Salesman:** tidies rough or spoken notes into a visit report, writes a short brief before a visit, and reads a receipt photo to fill in the amount and type.
- **Accountant:** receipts are compared with the claim: amount, date, type, and whether the same paper was claimed before, even with a new photo. AI only reads the receipt; the app's own rules do the comparing, and a person always approves.
- **Boss:** ask a question about the team, get the week in short, or see what customers are saying, with links to the visits behind it.
- **Everyone:** translate a note typed in another language.

One key on the server in `server/` covers everyone who opens the link, with a daily spending limit. Until a key is added there, the AI buttons stay hidden and everything else works. Inside claude.ai the page asks Claude directly instead. No API key is ever stored in this app or repo.

## Run it on a computer

```bash
npm install
npm run dev
```

Build for hosting with `npm run build`; the `dist` folder works from any folder or domain (relative paths, hash routes).

## Next steps (from the plan)

- Swap the browser storage in `src/data/store.jsx` for Firebase (Firestore and Authentication) with security rules per role.
- Real maps with OpenStreetMap and Leaflet (the demo draws its own simple map).
- Offline saving of visits, Malay if the client needs it, and the fuller visit report.
