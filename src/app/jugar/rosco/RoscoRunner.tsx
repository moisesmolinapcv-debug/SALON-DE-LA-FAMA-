"use client";

import { ModeRunner } from "@/components/ModeRunner";
import { RoscoGame } from "./RoscoGame";

export function RoscoRunner() {
  return (
    <ModeRunner modeId="rosco" modeTitle="Rosco del Diamante">
      {({ seed, finish }) => <RoscoGame seed={seed} onFinish={finish} />}
    </ModeRunner>
  );
}
