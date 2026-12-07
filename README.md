# Physical AI field guide

An interactive study app that follows one SO-ARM100 robot arm from real logs to a fitted MuJoCo simulator.
Each chapter has one figure that plays on its own: step through it, change one variable, replay it, then read the evidence.

![Chapter 1: held-out tracking error per joint, before and after the real-to-sim fit](docs/ch1.png)

Chapter 1 asks whether the simulator matches the real arm. Fitting the joint offsets and the motor and friction
parameters cuts the mean held-out tracking error on the pick-and-place data from 0.370° to 0.294°. Elbow stays the
worst joint, on the fit task and on a new stacking task.

Chapter 2 asks whether domain randomization covers the real arm. The joint friction refitted on each of 20 real
episodes alone comes out at 2.13 to 2.96 times the simulator value, so all 20 fall outside the default randomization
range (up to 2.0 times). The real-informed range (up to 3.5 times) covers all of them.

Chapter 3 asks whether a success-rate gap is real or seed noise. A scripted expert, 100 episodes on each of 5 seeds:
a smaller cube drops lift from 0.93 to 0.73, beyond the seed spread, while push stays inside the spread under every
physics change.

Chapter 4 puts an ACT imitation policy next to the scripted expert it learned from (lift task). On the fitted
real-servo physics it stays inside its seed spread (0.77 to 0.75). With 3 control steps of latency it drops to 0.65
while the expert holds 0.92.

Chapter 5 compares two RL training recipes over 5 training seeds: default domain randomization against ranges
centred on the real fit. On 3 steps of latency the centred recipe is ahead in 4 of 5 seeds (+0.169 ± 0.167), but the
paired t of 2.25 stays under the 2.78 needed at 5 %, so it is a lead, not a shown effect.

Chapter 6 times one policy step on 1 CPU thread over 5 rounds: median 1.28 to 2.08 ms in PyTorch, 0.35 to 0.44 ms
from C++ with ONNX Runtime, under 1 % of the 50 ms control period. The C++ p99 moves between 0.66 and 2.75 ms across
rounds on a laptop running other jobs, so the chapter makes no p99 claim.

## Run it

Node 22.

```bash
git clone https://github.com/AungKaung1928/physical-ai-field-guide.git
cd physical-ai-field-guide
npm ci
npm run dev        # open the printed URL; ?lang=ja or ?lang=my switches language
```

Checks (the same steps CI runs): `npm run lint && npm test && npm run build && node scripts/verify.mjs`.
`verify.mjs` needs Chrome or Chromium. It loads the built page in English, Japanese and Burmese, checks that the
figure moves within 1 s and that reduced motion shows a still frame, checks for console errors, measures the 390 px
layout, and saves screenshots to `verify-out/`.

## Where the numbers come from

No number is typed in by hand. Each data file in `src/data/` records its source repo, file and commit in `_source`,
and a vitest test pins every number shown on screen. Chapters 1 to 3 read `runs/real2sim_fit.json`,
`runs/real2sim_transfer.json`, `runs/real2sim_spread.json`, `runs/expert_success*.json` and the physics settings in `so_arm100_sim/dr.py` from [so-arm100-sim](https://github.com/AungKaung1928/so-arm100-sim).
Chapter 4 reads `runs/eval_bc_act_lift*.json` from [so-arm100-il](https://github.com/AungKaung1928/so-arm100-il),
chapter 5 `runs/dr_ab.json` from [so-arm100-rl](https://github.com/AungKaung1928/so-arm100-rl),
chapter 6 `runs/act_cpp.json` from [so-arm100-vla](https://github.com/AungKaung1928/so-arm100-vla).

## License

MIT
