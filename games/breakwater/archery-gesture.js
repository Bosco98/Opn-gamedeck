// Integrate only the short pull towards the chest. Stop at the braking
// impulse or a quiet interval, then keep the bowstring at the drawn length.
export function gesture() {
  let armed = false,
    power = 0,
    velocity = 0,
    age = 0,
    pending = 0,
    quiet = 0,
    hold = 0;
  let seq,
    gap = 0;
  return (dt, input, target) => {
    const { pose, a, press, release, cancel, alt } = input;
    gap += dt;
    if (cancel || alt || (!a && !release) || gap > 0.18) armed = false;
    if (!armed) {
      power = velocity = age = pending = quiet = hold = 0;
      if (press && !cancel && !alt && a) armed = true;
    }
    if (pose.seq !== seq) {
      const elapsed = Math.min(gap, 0.05);
      seq = pose.seq;
      gap = 0;
      if (armed && a) {
        const pull = -pose.forward;
        const axial = pull > Math.max(0.65, Math.abs(pose.up), Math.abs(pose.side));
        if (velocity || axial) {
          if (axial) age += elapsed;
          quiet = Math.abs(pull) < 0.4 ? quiet + elapsed : 0;
          const next = Math.max(0, Math.min(1.2, velocity + pull * elapsed));
          // Confirm sustained travel before counting the first few samples.
          pending += (((velocity + next) / 2) * elapsed) / 0.2;
          if (age >= 0.05) {
            power = Math.min(1, power + pending);
            pending = 0;
          }
          velocity = next;
          if ((age < 0.05 && !axial) || quiet >= 0.12 || !velocity) {
            velocity = age = pending = quiet = 0;
          }
        }
      }
    }
    const drawn = power >= 0.2;
    if (drawn) hold += dt;
    const shake = Math.min(0.12, Math.max(0, hold - 2.5) * 0.06) * Math.sin(hold * 17);
    const fire = armed && !!release && drawn;
    if (release) armed = false;
    return {
      power,
      fire,
      shake,
      lock: false,
      drill: fire ? "release" : drawn ? "draw" : undefined,
      hint: !armed
        ? "Aim · Hold A to draw"
        : !drawn
          ? "Pull towards your chest"
          : hold > 2.5
            ? "Arm tiring · Release A"
            : power >= target - 0.05
              ? "Release A"
              : "Pull to the mark · Release A",
    };
  };
}
