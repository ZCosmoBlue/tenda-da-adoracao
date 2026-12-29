import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/security";
import NoticeBoard from "../../notice-board";
import Link from "../document-link";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Quadro de Avisos | Tenda da Adoração",
  robots: { index: false, follow: false },
};
export default async function Notices() {
  const user = await isAdmin();
  if (!user) redirect("/administrador/login");
  return (
    <main className="admin-shell">
      <header className="admin-header">
        <Link href="/administrador">← Voltar ao painel</Link>
        <Link href="/#avisos">Ver no site ↗</Link>
      </header>
      <NoticeBoard manage={user.role === "owner"} />
    </main>
  );
}
