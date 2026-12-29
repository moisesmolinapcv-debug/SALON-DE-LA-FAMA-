"use client";

import { ModeRunner } from "@/components/ModeRunner";
import { QuienEsGame } from "./QuienEsGame";

export function QuienEsRunner() {
  return (
    <ModeRunner modeId="quien-es" modeTitle="¿Quién es el pelotero?">
      {({ seed, finish }) => <QuienEsGame seed={seed} onFinish={finish} />}
    </ModeRunner>
  );
}
