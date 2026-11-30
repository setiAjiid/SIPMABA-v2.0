
import { useEffect, useState } from "react";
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

  // Ambil daftar pengguna dari backend.
  useEffect(() => {
    let aktif = true;

    async function ambilPengguna() {
      try {
        setMemuat(true);
        setGalat("");

        const respons = await panggil("/berbagi/users");

        if (!aktif) return;

        setPengguna(
          Array.isArray(respons?.data) ? respons.data : []
        );
      } catch (err) {
        if (!aktif) return;

        setGalat(err.message || "Gagal mengambil daftar pengguna.");
      } finally {
        if (aktif) {
          setMemuat(false);
        }
      }
    }

    ambilPengguna();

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

  return (
    <KerangkaBerbagi
      judul="Cari pengguna"
      keterangan="Ajukan permintaan untuk melihat data pribadi pengguna lain. Data baru dapat dibuka setelah pemilik menyetujui dan mengirimkan kunci kepada Anda."
    >
      <form
        onSubmit={cari}
        role="search"
        className="flex items-center gap-3"
      >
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
              onClick={() => {
                setMemuat(true);
                setGalat("");

                panggil("/berbagi/users")
                  .then((respons) => {
                    setPengguna(
                      Array.isArray(respons?.data)
                        ? respons.data
                        : []
                    );
                  })
                  .catch((err) => {
                    setGalat(err.message || "Gagal mengambil pengguna.");
                  })
                  .finally(() => setMemuat(false));
              }}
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
          {memuat && (
            <BarisKosong>
              Memuat daftar pengguna...
            </BarisKosong>
          )}

          {!memuat && !galat && hasil.length === 0 && (
            <BarisKosong>
              Data tidak ditemukan
            </BarisKosong>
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
          onTerkirim={(p) => {
            setPesan(
              `Permintaan terkirim ke ${p.nama || tujuan.nama_pengguna}.`
            );
            setTujuan(null);
          }}
        />
      )}
    </KerangkaBerbagi>
  );
}

