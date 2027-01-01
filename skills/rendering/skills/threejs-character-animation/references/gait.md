# Human gait in numbers

The code-driven motion starts from measured people. [gaits.js](../assets/locomotion/gaits.js) holds one curve per parameter over speed and marks each measured one with `[M]`. The rest is fitted so that the joints come out at the measured angles. Change a number here and there together, and say whether it was measured or fitted.

## The gait table

Reference body: hip to floor 0.93 m. Another leg length follows dynamic similarity. The same `speed / sqrt(g * leg)` gives the same movement, lengths scale with the leg and time with its square root.

| | Stroll 1.0 m/s | Walk 1.3 | Fast walk 1.7 | Jog 2.5 | Run 3.5 | Fast run 4.5 | Sprint 6.4 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Stride, two steps (m) | 1.28 | 1.46 | 1.66 | 1.89 | 2.50 | 3.01 | 3.62 |
| Strides per minute | 47 | 54 | 61 | 79 | 84 | 90 | 106 |
| Foot on the ground (% of the stride) | 65 | 62 | 59 | 40 | 37 | 32 | 28 |
| Trunk lean from the gait (degrees) | 2 | 2 | 4 | 6 | 8 | 10 | 13 |
| Hip flexion range (degrees) | -6 to 31 | -10 to 33 | -16 to 37 | 4 to 42 | -10 to 50 | -19 to 58 | -18 to 67 |
| Peak knee flexion (degrees) | 60 | 63 | 65 | 93 | 108 | 119 | 122 |
| Elbow range (degrees) | 12 to 24 | 13 to 28 | 17 to 34 | 76 to 96 | 79 to 105 | 79 to 111 | 72 to 115 |

These are measurements of the finished pose, taken by the [checks](code-driven.md#check-the-motion). Leaning into a start, a stop or a turn comes on top. Walking changes into running between 1.75 and 2.35 m/s, around Froude number 0.45.

## Against the studies

| Forward running | 2.5 m/s | 3.5 m/s | 4.5 m/s |
| --- | --- | --- | --- |
| Stride, measured / ours (m) | 1.86 / 1.89 | 2.46 / 2.50 | 2.96 / 3.01 |
| Strides per minute | 80.8 / 79.4 | 85.7 / 84.0 | 91.7 / 89.8 |
| Peak hip flexion (degrees) | 43.8 / 42 | 52.8 / 50 | 60.5 / 58 |
| Peak knee flexion (degrees) | 93.5 / 93 | 108.7 / 108 | 119.1 / 119 |
| Peak dorsiflexion (degrees) | 26.4 / 28 | 26.5 / 28 | 26.8 / 28 |
| Peak plantar flexion (degrees) | 16.6 / 25 | 20.5 / 34 | 23.2 / 41 |
| Thigh against a sine wave (R2) | above 0.94 / 0.91 | above 0.94 / 0.95 | above 0.94 / 0.95 |

Measured values are group means of 28 runners from [Fukuchi 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5426356). The last row is the mean over 40 runners at 3.1 to 10 m/s from [Clark 2024](https://doi.org/10.1080/14763141.2021.1986124), so 2.5 m/s lies outside of it. Plantar flexion is the known gap. At push-off itself the ankle matches, then it points further for about 40 ms before it recovers.

- **Walking:** 60% stance, about 60 degrees of knee flexion in the swing, 30 degrees of hip flexion at contact, 10 of extension behind the body and 20 of plantar flexion at push-off are standard clinical values ([joint angles in normal gait](https://pmc.ncbi.nlm.nih.gov/articles/PMC555760/table/T3), [Missouri teaching deck](https://medicine.missouri.edu/sites/default/files/pm-r/Normal_Gait.pdf)).
- **Contact time in running:** the curve falls from 39% of the stride at 2.5 m/s to 28% at 6.4 m/s. The table shows up to two points more, because the finished foot leaves the floor a moment after the clock does. The curve follows the treadmill regression of [Patoz 2020](https://www.frontiersin.org/articles/10.3389/fphys.2020.625557/full), read as centred on the mean speed of its runners.
- **Running backwards:** at a matched 5.1 to 5.2 m/s people take 2.50 m strides instead of 3.60 m, 124 per minute instead of 86, stay on the ground longer (31% instead of 27%) and bend the knee 83 instead of 119 degrees. Top speed is about 70% of forward ([Arata](https://pages.uoregon.edu/btbates/backward/alan2.htm)). The toes land first and the heel comes down last. Ours takes 2.17 m, 141 per minute, 29% and 88 degrees at 5.1 m/s, so the steps are shorter and quicker than measured. Slow backward steps are fitted.
- **Sideways:** fitted between forward and backward. We found no table of joint angles for it.
- **Pelvis:** turns 14 to 17 degrees in total between 10 and 14 km/h, and drops on the swing side by a similar amount ([Kovše](https://doi.org/10.3389/fspor.2025.1721641)). The chest turns the other way.
- **Arms:** the shoulder swings through 25 to 30 degrees while walking and the elbow through 14 to 17 ([Kim 2025](https://www.mdpi.com/2076-3417/15/12/6593)). Arms hang nearly straight in a walk and bend to about 90 degrees in a run ([Yegian 2019](https://doi.org/10.1242/jeb.197228)).
- **Flight:** the body is a projectile while both feet are in the air. Bounce height follows from gravity and cadence and is not a free parameter.
- **Limbs in the air:** people move them with the least total jerk ([Flash and Hogan 1985](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985)). The swing curves minimise the same quantity.

## Joint limits

[limits.js](../assets/locomotion/limits.js) holds one table for the solver and the checks. Values ease into a limit over 4 degrees, because a hard clamp stops the joint within one frame.

| Joint | Range (degrees) | Source |
| --- | --- | --- |
| Hip, extension to flexion | -20 to 130.4 | AAOS, CDC |
| Hip, adduction to abduction | -30 to 45 | AAOS |
| Knee flexion | 0 to 137.7 | CDC |
| Ankle, plantar flexion to dorsiflexion | -54.6 to 30 | CDC, Fukuchi under load |
| Big toe, flexion to extension | -10 to 70 | AAOS extension, flexion kept small |
| Shoulder, extension to flexion | -60 to 168.8 | AAOS, CDC |
| Elbow flexion | 0 to 144.6 | CDC |
| Wrist, extension to flexion | -70 to 80 | AAOS |
| Wrist deviation, radial to ulnar | -20 to 30 | AAOS |
| Neck rotation | -60 to 60 | AAOS |

CDC values are the lower of the two means for ages 20 to 44 in the [Normal Joint Range of Motion Study](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html). AAOS values are clinical reference numbers taken from secondary sources. A limit is the end of the range. Walking and running stay far inside it, with the wrist within 10 degrees of straight.
