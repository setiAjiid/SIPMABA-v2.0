import { useEffect, useState } from "react";
import Button from "../../components/Button";
import {
  BarisKosong,
  BarisPengguna,
  JudulSeksi,
  KartuDaftar,
} from "../../components/berbagi/DaftarPengguna";
import { DialogKonfirmasi } from "../../components/berbagi/Dialog";
import KerangkaBerbagi from "../../components/berbagi/KerangkaBerbagi";
import Lencana from "../../components/berbagi/Lencana";
import {
  cabutAkses,
  formatTanggal,
  muatPermintaanMasuk,
  ringkasData,
  tolakPermintaan,
  useBerbagi,
  waktuRelatif,
} from "../../lib/berbagi";

export default function KotakMasuk() {
  const { masuk } = useBerbagi();

  // { jenis: "tolak" | "cabut", permintaan, nama }
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");
  const [sedangMemproses, setSedangMemproses] = useState(false);
  const [galatAksi, setGalatAksi] = useState("");

  // Memuat daftar permintaan masuk dari backend.
  useEffect(() => {
    let masihAktif = true;

    async function muat() {
      try {
        setMemuat(true);
        setGalat("");

        await muatPermintaanMasuk();
      } catch (err) {
        if (masihAktif) {
          setGalat(
            err.message || "Gagal memuat permintaan masuk.",
          );
        }
      } finally {
        if (masihAktif) {
          setMemuat(false);
        }
      }
    }

    muat();

    return () => {
      masihAktif = false;
    };
  }, []);

  // Nama peminta berasal dari respons backend.
  const nama = (p) => p.peminta_nama || "Pengguna";

  const menunggu = masuk.filter(
    (p) => p.status === "menunggu",
  );

  // Akses yang sudah disetujui, termasuk yang masih menunggu peminta membuka
  // paket kunci. Keduanya bisa dicabut pemilik.
  const diberikan = masuk.filter(
    (p) => p.status === "aktif" || p.status === "menunggu_aktivasi",
  );

  function tanya(jenis, permintaan) {
    setGalatAksi("");
    setKonfirmasi({
      jenis,
      permintaan,
      nama: nama(permintaan),
    });
  }

  function tutupKonfirmasi() {
    if (sedangMemproses) return;

    setGalatAksi("");
    setKonfirmasi(null);
  }

  // Menjalankan aksi setelah pengguna mengonfirmasi dialog.
  async function jalankan() {
    if (!konfirmasi || sedangMemproses) return;

    try {
      setSedangMemproses(true);
      setGalatAksi("");

      if (konfirmasi.jenis === "tolak") {
        await tolakPermintaan(konfirmasi.permintaan.id);
      } else {
        await cabutAkses(konfirmasi.permintaan.id);
      }

      setKonfirmasi(null);
    } catch (err) {
      setGalatAksi(
        err.message || "Gagal memproses permintaan.",
      );
    } finally {
      setSedangMemproses(false);
    }
  }

  async function cobaMuatLagi() {
    try {
      setMemuat(true);
      setGalat("");

      await muatPermintaanMasuk();
    } catch (err) {
      setGalat(
        err.message || "Gagal memuat permintaan masuk.",
      );
    } finally {
      setMemuat(false);
    }
  }

  return (
    <KerangkaBerbagi
      judul="Kotak masuk"
      keterangan="Tinjau permintaan dari pengguna lain. Anda memutuskan data apa yang dibagikan, berapa lama, dan kepada siapa."
    >
      {memuat && (
        <p className="text-sm text-muted">
          Memuat permintaan masuk...
        </p>
      )}

      {galat && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/5 px-4 py-3 text-sm text-error"
        >
          {galat}

          <div className="mt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={cobaMuatLagi}
            >
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {!memuat && !galat && (
        <>
          <section className="flex flex-col gap-4">
            <JudulSeksi
              judul="Menunggu persetujuan"
              keterangan={
                menunggu.length > 0
                  ? `${menunggu.length} permintaan perlu ditanggapi.`
                  : "Tidak ada permintaan yang perlu ditanggapi."
              }
            />

            <KartuDaftar>
              {menunggu.length === 0 && (
                <BarisKosong>
                  Permintaan baru dari pengguna lain akan muncul di sini.
                </BarisKosong>
              )}

              {menunggu.map((p) => (
                <BarisPengguna
                  key={p.id}
                  nama={nama(p)}
                  keterangan={`Meminta ${ringkasData(p).toLowerCase()} · ${waktuRelatif(p.waktu_diajukan)}`}
                >
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => tanya("tolak", p)}
                  >
                    Tolak
                  </Button>

                  <Button
                    to={`/berbagi/kotak-masuk/${p.id}/setujui`}
                  >
                    Tinjau dan setujui
                  </Button>
                </BarisPengguna>
              ))}
            </KartuDaftar>
          </section>

          <section className="flex flex-col gap-4">
            <JudulSeksi
              judul="Akses yang sudah diberikan"
              keterangan="Anda dapat mencabut akses kapan saja."
            />

            <KartuDaftar
              catatan="Mencabut akses menghapus kunci bersama yang tersimpan di server. Kunci yang sudah dikirim tidak dapat dipakai lagi."
            >
              {diberikan.length === 0 && (
                <BarisKosong>
                  Belum ada akses yang Anda berikan.
                </BarisKosong>
              )}

              {diberikan.map((p) => (
                <BarisPengguna
                  key={p.id}
                  nama={nama(p)}
                  keterangan={`${ringkasData(p)} · Berlaku sampai ${formatTanggal(p.berlaku_sampai)}`}
                >
                  {p.status === "aktif" ? (
                    <Lencana varian="sukses">
                      Aktif
                    </Lencana>
                  ) : (
                    <Lencana>
                      Menunggu peminta membuka paket
                    </Lencana>
                  )}

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => tanya("cabut", p)}
                  >
                    Cabut akses
                  </Button>
                </BarisPengguna>
              ))}
            </KartuDaftar>
          </section>
        </>
      )}

      {konfirmasi && (
        <DialogKonfirmasi
          judul={
            konfirmasi.jenis === "tolak"
              ? `Tolak permintaan ${konfirmasi.nama}?`
              : `Cabut akses ${konfirmasi.nama}?`
          }
          keterangan={
            konfirmasi.jenis === "tolak"
              ? `${konfirmasi.nama} akan melihat permintaannya ditolak dan tidak menerima data apa pun. Mereka masih dapat mengajukan permintaan baru.`
              : `Kunci bersama untuk ${konfirmasi.nama} dihapus dari server, sehingga data Anda langsung tidak dapat dibuka lagi. Tindakan ini tidak dapat dibatalkan.`
          }
          labelSetuju={
            sedangMemproses
              ? "Memproses..."
              : konfirmasi.jenis === "tolak"
                ? "Tolak permintaan"
                : "Cabut akses"
          }
          onSetuju={jalankan}
          onTutup={tutupKonfirmasi}
        />
      )}

      {galatAksi && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/5 px-4 py-3 text-sm text-error"
        >
          {galatAksi}
        </div>
      )}
    </KerangkaBerbagi>
  );
}
