"use client";

import { TimerCountdown } from "@/components/timer/TimerCountdown";
import { useTimer } from "@/components/timer/TimerProvider";
import { TimerSetup } from "@/components/timer/TimerSetup";

/** Kitchen timer. Works without Google, so there is no BoardGate here. */
export default function TimerPage() {
  const { timer } = useTimer();
  return timer ? <TimerCountdown timer={timer} /> : <TimerSetup />;
}
