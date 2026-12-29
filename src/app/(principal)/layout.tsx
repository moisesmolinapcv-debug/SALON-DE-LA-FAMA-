import { NavegacionPrincipal } from "@/components/NavegacionPrincipal";

/** Salas, Ranking, Colección y Perfil comparten barra inferior y deslizamiento: esta capa no se destruye al pasar de una a otra. */
export default function PrincipalLayout({ children }: LayoutProps<"/">) {
  return <NavegacionPrincipal>{children}</NavegacionPrincipal>;
}
