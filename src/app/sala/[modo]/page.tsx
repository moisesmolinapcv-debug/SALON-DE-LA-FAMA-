import { notFound } from "next/navigation";
import { SalaCerrada } from "@/components/SalaCerrada";
import { MODES, getMode } from "@/lib/modes";

export function generateStaticParams() {
  const closed = MODES.filter((m) => !m.playable).map((m) => ({ modo: m.id }));
  // Next exige al menos una ruta; si todas las salas abren, queda una ruta que responde 404
  return closed.length ? closed : [{ modo: "cerrada" }];
}

export default async function SalaPage({ params }: PageProps<"/sala/[modo]">) {
  const { modo } = await params;
  const mode = getMode(modo);
  if (!mode || mode.playable) notFound();
  return <SalaCerrada title={mode.title} script={mode.script} fase="F3" active="/" />;
}
