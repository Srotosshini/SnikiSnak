// works out which steps are done, what the team does next, and what YOUR job is right now

import type { Role } from "@snikisnak/shared";
import type { GoalCheck, GoalStep, LevelGoal } from "../content/goals";

export interface PlanState {
  // ticked off: done, or it doesn't matter any more
  done: boolean[];
  // the team's next step (-1 when everything's ticked)
  next: number;
  // your step right now. When all yours are done it's the last step (everyone out)
  job: number;
  // the step your job is waiting on (its `needs`), or -1
  waitingOn: number;
  // an earlier step somebody else is on, or -1
  team: number;
}

export function isMine(step: GoalStep, role: Role | ""): boolean {
  return step.who === "all" || (role !== "" && step.who.includes(role));
}

// `has` says if a check is true (steps that already ticked stay ticked, the caller handles that)
export function planState(goal: LevelGoal, has: (c: GoalCheck) => boolean, role: Role | ""): PlanState {
  const steps = goal.steps;
  const last = steps[steps.length - 1];
  const finished = !!last && last.check !== "none" && has(last.check);
  const done = steps.map((s, i) =>
    (s.check !== "none" && has(s.check)) || (!!s.skip && has(s.skip)) || (finished && i < steps.length - 1));

  // advice steps ("be the lookout") never tick, so the team's next is a real one if there is one
  let next = done.findIndex((d, i) => !d && steps[i].check !== "none");
  if (next < 0) next = done.findIndex((d) => !d);

  let job = -1;
  if (role !== "") {
    job = steps.findIndex((s, i) => !done[i] && isMine(s, role));
    if (job < 0) job = steps.length - 1;
  }

  let waitingOn = -1, team = -1;
  if (job >= 0) {
    const need = steps[job].needs;
    if (need && !has(need)) waitingOn = steps.findIndex((s) => s.check === need);
    if (waitingOn < 0) team = steps.findIndex((s, i) => i < job && !done[i] && s.check !== "none" && !isMine(s, role));
  }
  return { done, next, job, waitingOn, team };
}
