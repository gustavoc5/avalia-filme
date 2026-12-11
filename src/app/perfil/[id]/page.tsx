import { redirect } from "next/navigation";
import { metricsHref } from "@/lib/metrics-shared";
import { isProfileId } from "@/lib/profiles";

type Props = {
  params: Promise<{ id: string }>;
};

/** Perfis foram unidos em Métricas com filtro por pessoa. */
export default async function PerfilPage({ params }: Props) {
  const { id: raw } = await params;
  if (isProfileId(raw)) {
    redirect(metricsHref({ quem: raw }));
  }
  redirect("/metricas");
}
