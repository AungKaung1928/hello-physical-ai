# Hello Physical AI

From demonstrations to intelligent robots. Understand how robots learn.

An interactive study app that follows one SO-ARM100 robot arm from real logs to a fitted MuJoCo simulator.
Each chapter has one figure that plays on its own: step through it, change one variable, replay it, then read the evidence.

![Chapter 1: held-out tracking error per joint, before and after the real-to-sim fit](docs/ch1.png)

Chapter 1 asks whether the simulator matches the real arm. Fitting the joint offsets and the motor and friction
parameters cuts the mean held-out tracking error on the pick-and-place data from 0.370° to 0.294°. Elbow stays the
worst joint, on the fit task and on a new stacking task.

## Run it

Node 22.

```bash
git clone https://github.com/AungKaung1928/hello-physical-ai.git
cd hello-physical-ai
npm ci
npm run dev        # open the printed URL; ?lang=ja or ?lang=my switches language
```

Checks (the same steps CI runs): `npm run lint && npm test && npm run build && node scripts/verify.mjs`.
`verify.mjs` needs Chrome or Chromium. It loads the built page in English, Japanese and Burmese, checks that the
figure moves within 1 s and that reduced motion shows a still frame, checks for console errors, measures the 390 px
layout, and saves screenshots to `verify-out/`.

## Where the numbers come from

No number is typed in by hand. Each data file in `src/data/` records its source repo, file and commit in `_source`,
and a vitest test pins every number shown on screen. Chapter 1 reads `runs/real2sim_fit.json` and
`runs/real2sim_transfer.json` from [so-arm100-sim](https://github.com/AungKaung1928/so-arm100-sim).

## License

MIT
