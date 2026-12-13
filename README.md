# RayNeo iO apps

Apps for RayNeo iO smart glasses, built with the rapp SDK (`@rayneo/rapp-packs` 1.0.0).

- `glance_timer/`: 抬头计时 / Glance Timer. Start a countdown from the glasses knob or the phone.
- `需求文档/glance_timer/`: PRD (`features.md`), architecture, dev handoff.
- `preview/feature/`: design preview sources (screens, state model, style bridge).

## Setup

RayNeo's agent skills and preview scaffold are not in git (no license to republish). Restore them:

```sh
npm i -g @rayneo/rapp-packs@1.0.0
node scripts/restore-vendor.mjs
cd glance_timer && npm install && npm test --if-present && npm run build
```

Dev loop with phone + glasses: `cd glance_timer && npm run dev`, then paste the pairing line in the RayNeo AI App, DevTool, Project live updates.
