# KrishiSetu AI — Prototype

Government-supported agricultural machinery allocation. Farmers request machinery by **voice or form**
in their own language; a deterministic optimization engine (distance, cost, availability, capacity,
urgency) recommends the best machine with an explanation; officers approve and **track the fleet**.

## What's in it

**Sign up / log in (first page)** — separate Farmer and Govt officer tabs, each with Log in and Sign up.
Passwords are hashed (scrypt); sessions use signed tokens.

**Farmer**
- Chooses one of **11 languages** at sign-up (English, Hindi, Punjabi, Telugu, Bengali, Marathi, Gujarati,
  Tamil, Kannada, Malayalam, Odia). The farmer screens, crop names, statuses and lesson titles are
  translated; the language can be switched any time from the header.
- **Request machinery** — either:
  - 🎙️ **Speak**: tap the mic and say the crop, acres and date. The browser converts speech to text in the
    farmer's language, the server extracts crop / acres / date (see "How voice extraction works"), and the
    form is filled in for the farmer to check; or
  - ⌨️ **Type / select**: choose the crop, work, acres and date by hand. Nothing is pre-filled.
- **Learn videos** — after choosing a crop, the videos for the machine used for that crop appear on the
  request page; also on the recommendation page and a dedicated Learn screen. Videos can be saved for
  offline playback.
- AI recommendation with "why this machine", My allocations (status), Talk to officer.

**Govt officer**
- **Dashboard** — fleet counts, regional demand, group-allocation clusters.
- **Fleet & allocations** — total / **allocated** / **remaining (available)** / maintenance counts, a
  per-machine-type table, who currently has each machine, map links, "mark returned", send to/from
  maintenance, and **add a new machine**.
- **Requests** — approve / reject (with reason) / reassign. A machine can only be allocated to one
  request at a time; rejecting or completing a request frees the machine.
- **Training videos** — upload (MP4/WebM/MOV, ≤ 500 MB) per machine type, module and language.

## Run it

Requires Node.js 18+. Two terminals:

```bash
cd backend  && npm install && npm run dev     # http://localhost:4000
cd frontend && npm install && npm run dev     # http://localhost:5173
```

Open http://localhost:5173.

**Officer sign-up** needs an access code. Default: `KRISHI-OFFICER-2026`
(change it with the `OFFICER_ACCESS_CODE` environment variable before starting the backend).

## Voice input — requirements

Speech-to-text uses the browser's built-in Web Speech API: **Chrome or Edge**, with microphone
permission and an internet connection (the browser sends audio to its own speech service). Firefox/Safari
may not support it — the screen then falls back to typing/selecting automatically.

## How voice extraction works

`POST /api/nlp/parse` returns `{crop, operation, landAcres, requiredDate}`:

1. **Rule-based parser** (always on, `backend/services/nlpParser.js`): crop names in all 11 languages,
   acres/hectares, native-script digits, dates like "25 December", "25/12", "25 तारीख", "tomorrow / kal",
   "in 10 days". Number *words* are understood for English and Hindi only (speech engines normally output
   digits). Month names are understood for English and Hindi; for other languages a lone day number is
   used and the farmer is asked to check the date.
2. **Optional LLM** (better for all languages): set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`)
   before starting the backend and the sentence is also sent to Claude; its answer is merged with the
   rules. This sends the farmer's spoken sentence to Anthropic's API. Not enabled by default, and **not
   tested in this build** (no network/API key was available).

The farmer always sees what was understood and can correct it before searching.

## Sample data

- 10 machines (Harvester, Seed Drill, Maize Harvester, Sugarcane Harvester, Cotton Picker) in Haryana.
- 30 **sample placeholder videos** (English; title cards, not real training footage) so the video screens
  work immediately. Replace them from the officer's *Training videos* page. For a language with no
  uploaded video, farmers see the English one.
- Demo requests from three fictional farmers.

## Notes / next steps

- Data lives in JSON files under `backend/data/` (users, machines, requests, videos) and uploaded videos in
  `backend/uploads/videos/`. Swap for a real database before production.
- Translations were written for this prototype — please have native speakers review them.
- The login/sign-up screen itself is in English (the language is chosen during sign-up).
- Distance is straight-line (haversine). Use a routing API for real road distance and cost.
- Video files are served without login (training content). Add signed URLs if that matters.
- Tickets are kept in memory only.
