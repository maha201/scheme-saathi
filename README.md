# Scheme Saathi — திட்ட சாத்தி

Tamil-first helper that matches people to government schemes. **Rules decide eligibility, the LLM only explains, and every answer links to the official source.**

## Run

Needs Node.js 20+.

```sh
npm install
cp .env.example .env     # optional: add ANTHROPIC_API_KEY and/or SARVAM_API_KEY
npm run dev              # web on http://localhost:5173, API on http://localhost:8787
npm test                 # eligibility engine tests
```

It works with **no keys**: fixed rules, template explanations and the browser's own voice (Chrome/Edge). Each key adds a feature:

| Key | Adds |
|---|---|
| `ANTHROPIC_API_KEY` | Claude explains schemes in simple spoken Tamil/English (only from the scheme record) and reads free-text profiles more reliably |
| `SARVAM_API_KEY` | Tamil speech-to-text (Saarika) and Tamil voice replies (Bulbul) |

The chat header shows which ones are active.

## What's where

- `apps/web/src/App.tsx`: citizen UI (home, schemes, eligibility check, Ask Saathi, saved, centres, profile)
- `apps/web/src/components/AskSaathi.tsx`: chat with mic, quick replies, scheme cards, sources and audio
- `apps/web/src/lib/eligibility.ts`: **rules engine**, used by both the eligibility page and the chat. Profiles use bands, so each rule passes, fails or is uncertain ("Check details").
- `apps/web/src/constants/schemes.ts`: 15 curated schemes with official source links
- `apps/api/src/server.ts`: `POST /api/chat` flow (extract profile → ask next best question → match → explain), plus `GET /api/schemes`
- `apps/api/src/extract.ts`: key-free Tamil/English profile extraction
- `apps/api/src/ai.ts`: Claude explanation and extraction, Sarvam STT/TTS

## Demo script

1. Open **Ask Saathi** and switch to Tamil. Tap the mic, or the first sample, and say: *"எனக்கு 52 வயசு, கணவர் இறந்துட்டாரு, கூலி வேலை, தென்காசி"*
2. The bot asks about income. Tap **< ₹1 லட்சம்**.
3. Cards appear: Widow Pension, Destitute Widow Pension, Magalir Urimai Thogai, e-Shram and others.
4. Tap **விளக்கு** on the widow pension. You get the benefit, who can apply, documents and where to apply, with the official link. Tap **கேள்** to hear it.
5. Switch to English and try: *"I'm a girl, 18, studied in a government school, now joining B.Sc in Tamil Nadu"*. **Pudhumai Penn** is matched.
6. The **Eligibility check** page uses the same rules engine through a step-by-step form.

## Honest limits (roadmap)

Scheme amounts are only shown where the official page states them; otherwise the app says to check the current order. Income "BPL" is approximated from the income band and is verified by the Revenue department. Not built yet: WhatsApp, Pinecone RAG over Government Orders, n8n data watchers, reminders and the nearest-centre map. This is an independent helper, not a government service.
