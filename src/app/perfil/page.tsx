import { redirect } from "next/navigation";
import ProfileTabs, { type ProfileContribution } from "@/components/ProfileTabs";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { displayItem, unitLabel } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mi perfil · Plataforma para la Gestión de Ayudas",
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/entrar?next=/perfil");

  const rows = await prisma.contribution.findMany({
    where: { userId: user.id },
    include: { items: true, location: true },
    orderBy: { createdAt: "desc" },
  });

  const contributions: ProfileContribution[] = rows.map((row) => ({
    id: row.id,
    type: row.type as ProfileContribution["type"],
    status: row.status as ProfileContribution["status"],
    amountCop: row.amountCop,
    createdAt: row.createdAt.toISOString(),
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    locationName: row.location.name,
    locationReference: row.location.reference,
    items: row.items.map((item) => {
      const info = displayItem(item.itemKey, item.customName);
      return {
        id: item.id,
        label: info.label,
        icon: info.icon,
        quantity: item.quantity,
        unitLabel: unitLabel(item.unit),
      };
    }),
  }));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Mi perfil</h1>
          <p className="text-sm text-muted">{user.name ? `${user.name} · ` : ""}{user.email}</p>
        </div>
        <form action="/api/auth/signout" method="post">
          <button type="submit" className="btn btn-ghost !py-2 !text-sm">
            Cerrar sesión
          </button>
        </form>
      </header>

      <ProfileTabs contributions={contributions} />
    </div>
  );
}
