import type { Metadata } from "next";
import { RankingVista } from "./RankingVista";

export const metadata: Metadata = { title: "Ranking y ligas · Salón de la Fama" };

export default function RankingPage() {
  return <RankingVista />;
}
