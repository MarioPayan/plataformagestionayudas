import NeedHelpFlow from "@/components/flows/NeedHelpFlow";
import { getLocationPins } from "@/lib/aggregate";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Necesito ayuda · Plataforma para la Gestión de Ayudas",
};

export default async function NeedHelpPage() {
  const pins = await getLocationPins();
  return <NeedHelpFlow pins={pins} />;
}
