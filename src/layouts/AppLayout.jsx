import { NavLink, Outlet, useNavigate } from "react-router-dom";
import TombolTema from "../components/TombolTema";
import { ambilNama, hapusToken, panggil } from "../lib/api";

const menu = [
  { to: "/beranda", label: "Beranda" },
  { to: "/biodata", label: "Biodata" },
  { to: "/berkas", label: "Berkas" },
  { to: "/analisis", label: "Analisis" },
  { to: "/berbagi", label: "Berbagi" },
  { to: "/tanda-tangan", label: "Tanda tangan" },
];

export default function AppLayout() {
  const navigate = useNavigate();

  async function keluar() {
    try {
      await panggil("/auth/keluar", { method: "POST" });
    } catch {
      /* tetap keluar walau server tidak menjawab */
    }
    hapusToken();
    navigate("/masuk", { replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="h-16 bg-gradient-to-r from-header-from to-header-to text-on-brand">
        <div className="flex h-full items-center justify-between px-6">
          <div className="flex h-full items-center gap-10">
            <span className="text-sm font-bold tracking-[0.2em]">SIPMABA</span>
            <nav className="flex h-full gap-1">
              {menu.map((m) => (
                <NavLink
                  key={m.to}
                  to={m.to}
                  className={({ isActive }) =>
                    `flex h-full items-center border-b-2 px-3 text-sm transition-colors ${
                      isActive
                        ? "border-surface font-semibold text-on-brand"
                        : "border-transparent text-on-brand/70 hover:text-on-brand"
                    }`
                  }
                >
                  {m.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-semibold">{ambilNama() ?? "Pengguna"}</span>
            <TombolTema varian="header" />
            <button
              type="button"
              onClick={keluar}
              className="rounded-lg border border-on-brand/70 px-4 py-2 transition-colors hover:bg-on-brand/10"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
