"use client";

import { ModeRunner } from "@/components/ModeRunner";
import { AlmanaqueGame } from "./AlmanaqueGame";

export function AlmanaqueRunner() {
  return (
    <ModeRunner modeId="almanaque" modeTitle="El Almanaque">
      {({ seed, finish }) => <AlmanaqueGame seed={seed} onFinish={finish} />}
    </ModeRunner>
  );
}
