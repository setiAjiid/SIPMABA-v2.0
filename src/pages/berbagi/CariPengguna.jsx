import { useCallback, useEffect, useState } from "react";
import Button from "../../components/Button";
import Input from "../../components/Input";
import {
  BarisKosong,
  BarisPengguna,
  JudulSeksi,
  KartuDaftar,
} from "../../components/berbagi/DaftarPengguna";
import DialogAjukan from "../../components/berbagi/DialogAjukan";
import KerangkaBerbagi from "../../components/berbagi/KerangkaBerbagi";
import Lencana from "../../components/berbagi/Lencana";
import { panggil } from "../../lib/api";

function Aksi({ status, onMinta }) {
  if (status === "menunggu") {
    return <Lencana>Menunggu persetujuan</Lencana>;
  }

  if (status === "disetujui") {
    return <Lencana varian="sukses">Disetujui</Lencana>;
  }

  // Belum pernah meminta, ditolak, dicabut, atau kedaluwarsa.
  return (
    <Button type="button" variant="secondary" onClick={onMinta}>
      Minta akses
    </Button>
  );
}

export default function CariPengguna() {
  const [pengguna, setPengguna] = useState([]);
  const [isian, setIsian] = useState("");
  const [kataKunci, setKataKunci] = useState("");
  const [tujuan, setTujuan] = useState(null);
  const [pesan, setPesan] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  const ambilPengguna = useCallback(
    async ({ tampilkanMemuat = true, segar = false } = {}) => {
      try {
        if (tampilkanMemuat) setMemuat(true);
        setGalat("");

        // Tambahkan query param timestamp jika 'segar' agar browser tidak memakai cache GET
        const url = segar
          ? `/berbagi/users?_t=${Date.now()}`
          : "/berbagi/users";
        const respons = await panggil(url);

        setPengguna(Array.isArray(respons?.data) ? respons.data : []);
      } catch (err) {
        setGalat(err.message || "Gagal mengambil daftar pengguna.");
      } finally {
        if (tampilkanMemuat) setMemuat(false);
      }
    },
    [],
  );

  // Ambil daftar pengguna dari backend saat halaman pertama kali dibuka.
  // State awal sudah "memuat", jadi state hanya diubah setelah respons tiba.
  useEffect(() => {
    let aktif = true;
    panggil("/berbagi/users")
      .then((respons) => {
        if (aktif) setPengguna(Array.isArray(respons?.data) ? respons.data : []);
      })
      .catch((err) => {
        if (aktif) setGalat(err.message || "Gagal mengambil daftar pengguna.");
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });
    return () => {
      aktif = false;
    };
  }, []);

  // Pencarian berdasarkan nama pengguna atau nomor pendaftaran.
  const kunci = kataKunci.trim().toLowerCase();

  const hasil = pengguna.filter((p) => {
    return (
      !kunci ||
      (p.nama_pengguna || "").toLowerCase().includes(kunci) ||
      (p.no_pendaftaran || "").toLowerCase().includes(kunci)
    );
  });

  function cari(e) {
    e.preventDefault();
    setKataKunci(isian);
    setPesan("");
  }

  async function handleTerkirim(p) {
    const namaTujuan = p.nama || tujuan?.nama_pengguna;

    // Cocokkan berdasarkan id maupun nama_pengguna agar status pasti langsung berubah
    setPengguna((lama) =>
      lama.map((item) =>
        (p.id && item.id === p.id) ||
        item.nama_pengguna === (p.nama_pengguna || tujuan?.nama_pengguna)
          ? { ...item, status_berbagi: "menunggu" }
          : item,
      ),
    );

    setPesan(`Permintaan terkirim ke ${namaTujuan}.`);
    setTujuan(null);

    // Beri jeda singkat agar transaksi backend selesai, lalu ambil data segar (tanpa cache)
    await new Promise((resolve) => setTimeout(resolve, 300));
    await ambilPengguna({ tampilkanMemuat: false, segar: true });
  }

  return (
    <KerangkaBerbagi
      judul="Cari pengguna"
      keterangan="Ajukan permintaan untuk melihat data pribadi pengguna lain. Data baru dapat dibuka setelah pemilik menyetujui dan mengirimkan kunci kepada Anda."
    >
      <form onSubmit={cari} role="search" className="flex items-center gap-3">
        <Input
          type="search"
          aria-label="Cari nama pengguna atau nomor pendaftaran"
          placeholder="Cari nama pengguna atau nomor pendaftaran"
          value={isian}
          onChange={(e) => setIsian(e.target.value)}
          className="flex-1"
        />

        <Button type="submit">Cari</Button>
      </form>

      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Hasil pencarian"
          keterangan={
            <span role="status">
              {memuat
                ? "Memuat pengguna..."
                : galat
                  ? "Gagal memuat pengguna."
                  : `${hasil.length} pengguna ditemukan.`}
            </span>
          }
        />

        {galat && (
          <div role="alert" className="text-sm text-danger">
            {galat}
            <Button
              type="button"
              variant="secondary"
              onClick={() => ambilPengguna()}
            >
              Coba lagi
            </Button>
          </div>
        )}

        {pesan && (
          <p role="status" className="text-sm text-success">
            {pesan}
          </p>
        )}

        <KartuDaftar catatan="Hanya nama pengguna dan nomor pendaftaran yang ditampilkan. Data pribadi tidak terlihat sebelum pemilik menyetujui permintaan.">
          {memuat && <BarisKosong>Memuat daftar pengguna...</BarisKosong>}

          {!memuat && !galat && hasil.length === 0 && (
            <BarisKosong>Data tidak ditemukan</BarisKosong>
          )}

          {!memuat &&
            !galat &&
            hasil.map((p) => (
              <BarisPengguna
                key={p.id}
                nama={p.nama_pengguna}
                keterangan={`No. Pendaftaran: ${p.no_pendaftaran || "-"}`}
              >
                <Aksi
                  status={p.status_berbagi}
                  onMinta={() =>
                    setTujuan({
                      ...p,
                      nama: p.nama_pengguna,
                    })
                  }
                />
              </BarisPengguna>
            ))}
        </KartuDaftar>
      </section>

      {tujuan && (
        <DialogAjukan
          pengguna={tujuan}
          onTutup={() => setTujuan(null)}
          onTerkirim={handleTerkirim}
        />
      )}
    </KerangkaBerbagi>
  );
}
