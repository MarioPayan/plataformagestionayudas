import HelpFlow from "@/components/flows/HelpFlow";
import { getLocationDetail, getLocationPins } from "@/lib/aggregate";
import { getSessionUser } from "@/lib/auth";
import { storageConfigured } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quiero ayudar · Plataforma para la Gestión de Ayudas",
};

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ lugar?: string }>;
}) {
  const [pins, user, { lugar }] = await Promise.all([
    getLocationPins(),
    getSessionUser(),
    searchParams,
  ]);

  // Enlace compartido de un punto concreto: lo dejamos abierto de una vez.
  const shared = lugar ? await getLocationDetail(lugar) : null;

  return (
    <HelpFlow
      pins={pins}
      isLoggedIn={Boolean(user)}
      storageReady={storageConfigured()}
      initialLocationId={shared?.id ?? null}
      initialDetail={shared}
    />
  );
}
