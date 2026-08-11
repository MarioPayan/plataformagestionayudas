import HelpFlow from "@/components/flows/HelpFlow";
import { getLocationPins } from "@/lib/aggregate";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quiero ayudar · Plataforma para la Gestión de Ayudas",
};

export default async function HelpPage() {
  const [pins, user] = await Promise.all([getLocationPins(), getSessionUser()]);
  return <HelpFlow pins={pins} isLoggedIn={Boolean(user)} />;
}
