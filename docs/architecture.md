# V1 architecture

The V1 is a single React + TypeScript + Vite web app. React Router provides the citizen screen URLs while a feature-first layout keeps sample catalog data and shared presentation styles apart. `App.tsx` currently owns the small amount of browser state (language, questionnaire progress, saved schemes and profile); saved schemes and profile fields persist in localStorage.

## Future extension points

- Move screens into `features/citizen/` as the UI grows.
- Move local state into a dedicated store when workflows need cross-screen domain actions.
- Replace `constants/schemes.ts` with a typed service layer when an API exists.
- Add volunteer and admin route groups/layouts separately from the citizen experience.
- Keep official source and eligibility caveats attached to scheme content.

The `apps/api` and shared packages are placeholders only. There is no database connection, authentication, eligibility engine, external integration, or live government scheme source in V1.
