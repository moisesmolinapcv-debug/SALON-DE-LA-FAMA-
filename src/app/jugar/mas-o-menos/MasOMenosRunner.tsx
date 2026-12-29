"use client";

import { ModeRunner } from "@/components/ModeRunner";
import { MasOMenosGame } from "./MasOMenosGame";

export function MasOMenosRunner() {
  return (
    <ModeRunner modeId="mas-o-menos" modeTitle="Más o Menos">
      {({ seed, finish }) => <MasOMenosGame seed={seed} onFinish={finish} />}
    </ModeRunner>
  );
}
