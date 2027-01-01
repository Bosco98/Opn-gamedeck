# What counts as natural

A movement is natural when a real body could have made it and had a reason to. Both parts can be checked from the finished pose, frame by frame, without knowing how the pose was made. The same rules judge our own rig, an adopted character and a motion capture clip.

They work like static analysis. Passing them does not make a movement beautiful, but a movement that fails one looks wrong to everybody. Run them first and spend your eyes on what is left.

## The rules

| | Rule | Check | Limit comes from |
| --- | --- | --- | --- |
| 1 | **Joints stay in their range.** A knee or an elbow never bends the other way. | `range` | Range of motion studies, see the [joint table](gait.md#joint-limits) |
| 2 | **Bodies are solid.** A leg does not pass through the other one, a shoe not through the floor. | `clash`, `sink` | Thickness of the legs, zero overlap |
| 3 | **A standing foot stands.** It rolls over heel, ball and toes, and it does not slip. | `slide`, `float` | Our own limit of 2 mm |
| 4 | **Footholds come one after the other.** Each one is chosen at take-off, within reach, on its own side and clear of the foot before it. | `clash`, `range` | [Foothold rules](#footholds) |
| 5 | **Weight goes somewhere.** The centre of mass moves over the standing foot and rises and falls as in people. | `centreOfMass()` | Orendurff 2004 |
| 6 | **The ground only pushes.** In the air a body falls. On the floor it is pressed up, never held down, and it does not tip over. | `balanceInspector()` | Gravity |
| 7 | **Muscles need time.** No joint changes its speed in one frame, and a thigh is a heavy pendulum. | `snap`, `jerk` | Clark 2024 for the shape, our own limits for the numbers |
| 8 | **The head is calm.** Trunk and neck take out what the legs put in. | `headTilt` | Our own limit of 9 degrees |

Say which limits are measured and which are our own. The ones in the last column that say so were set just above the hardest steady movement that looks right. Do not raise one to make a test pass. Find the frame, read which joint it is, and look for the cause upstream.

## Weight

Give every segment a mass. [balance.js](../assets/locomotion/balance.js) uses the shares and centres of [de Leva 1996](https://doi.org/10.1016/0021-9290(95)00178-6), where one thigh weighs 14% of the body and the trunk 43%.

| Walking at | Rise and fall, people | Ours | Sway, people | Ours |
| --- | --- | --- | --- | --- |
| 0.7 m/s | 2.7 ± 0.5 cm | 2.1 | 7.0 ± 1.3 cm | 7.0 |
| 1.6 m/s | 4.8 ± 0.9 cm | 3.7 | 3.9 ± 1.4 cm | 5.1 |

People: [Orendurff 2004](https://pubmed.ncbi.nlm.nih.gov/15685471/). A slow walker leans from foot to foot, a fast one bounces. A run at 3.6 m/s presses about 2.2 times the body weight into the floor.

`balanceInspector()` reads the force the ground has to supply for the movement you made. `pull` above zero means that the floor would have to hold the body down. `tip` says how far outside the shoes the ground would have to push. `lean` flags a body that stands still and would fall.

A jump adds one more rule. Without a foot on the floor nothing but gravity moves the centre of mass, so its path is a parabola. `hover` is the force that would be missing: below 0.4 body weights in our standing jumps and hops, up to 1.2 for a moment in a leap out of a run and 1.6 out of a sprint, where the legs still swing hard.

## Muscles

You do not have to simulate muscles to move like something that has them. Three habits do most of the work:

- **The hip drives, the rest follows.** The thigh swings and the shin folds because it is dragged along. Over 154 trials from 3.1 to 10 m/s the thigh of runners followed a sine wave with a mean R2 above 0.94 ([Clark 2024](https://doi.org/10.1080/14763141.2021.1986124)). Ours reaches 0.94 to 0.98 between 3.1 and 6.4 m/s. A thigh that drops or stops short falls out of that shape at once.
- **Limbs in the air take the smoothest way** from the state they left the ground with to the state the landing needs, in angle, speed and acceleration.
- **A leg is a spring, not a rod.** The knee stays soft before touchdown, gives way under load and never locks to reach a spot. The foot can be over its spot before the body is, so the knee waits.

## Footholds

[footing.js](../assets/locomotion/footing.js) holds the rules for a spot on the floor. They do not depend on the movement:

- **Own side.** Feet do not cross. Side by side there is room for both shoes.
- **Reach.** The leg gets there with at most a small dip of the pelvis. The rest comes off the step.
- **Turn.** A foot opens outwards with ease and turns in only a little.
- **Clear way.** A foot in the air curves around the standing leg instead of through it.
- **Let go in time.** A foot lifts before its knee locks, before it leans too far across and before the pelvis has to sink for it.

A movement is then a list of footholds. Walking and running alternate the feet. A hop uses the same foot again, a jump with both feet plans two at once, and a leap is one long step. The rules above stay the same.

## Other standards

Nobody publishes a standard for natural movement. There are standards for the parts, and they fit together:

| | Gives you | Use it for |
| --- | --- | --- |
| [OpenSim](https://github.com/opensim-org/opensim-core) (Apache 2.0) | Muscles, joints and inertia of a human for research | Checking an unusual movement offline |
| [MuJoCo's MJCF](https://mujoco.readthedocs.io/en/stable/XMLreference.html) | A file format with a range for every joint and a mass for every body | Taking a character into physics |
| [SMPL](https://smpl.is.tue.mpg.de/modellicense.html) and [SMPL-X](https://smpl-x.is.tue.mpg.de/modellicense.html) | Learned body shapes, used by most motion datasets | Research only. The license excludes commercial use, also inside a product |
| Mixamo and Quaternius bone names | Meshes and clips | Characters you already have, through `adopt()` |

Our rig keeps a plain hierarchy with real leg lengths, a range for every joint and a mass for every segment. That is what the rules need.

## Judge a clip

Play it on its rig, feed `inspector()` and `balanceInspector()` the bones after every update, and read the reports. A clip fails for the same reasons as code: a planted foot that slips after retargeting, a knee that locks, a blend that throws a joint. `inspector()` expects bones that rest the way our rig does. For another rig start with `centreOfMass()`, which needs only joint positions, and with the slip of the ball of the foot.
