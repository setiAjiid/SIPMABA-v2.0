
import { useCallback, useEffect, useState } from "react";
import Button from "../../components/Button";
import {
  BarisKosong,
  BarisPengguna,
  JudulSeksi,
  KartuDaftar,
} from "../../components/berbagi/DaftarPengguna";
import { DialogKonfirmasi } from "../../components/berbagi/Dialog";
import DialogAjukan from "../../components/berbagi/DialogAjukan";
import KerangkaBerbagi from "../../components/berbagi/KerangkaBerbagi";
import Lencana from "../../components/berbagi/Lencana";
import {
  batalkanPermintaan,
  cariPengguna,
  formatTanggal,
  muatPermintaanKeluar,
  ringkasData,
  useBerbagi,
} from "../../lib/berbagi";

function keteranganWaktu(p) {
  switch (p.status) {
    case "disetujui":
      return "Disetujui";

    case "aktif":
      return p.berlaku_sampai
        ? `Berlaku sampai ${formatTanggal(p.berlaku_sampai)}`
        : "Akses aktif";

    case "ditolak":
      return "Ditolak";

    case "berakhir":
      return p.berlaku_sampai
        ? `Berakhir ${formatTanggal(p.berlaku_sampai)}`
        : "Permintaan berakhir";

    case "dibatalkan":
      return "Dibatalkan oleh Anda";

    default:
      return `Diajukan ${formatTanggal(p.waktu_diajukan)}`;
  }
}

function Aksi({
  permintaan: p,
  onBatal,
  onAjukanUlang,
}) {
  switch (p.status) {
    case "disetujui":
      return (
        <>
          <Lencana varian="tindakan">
            Menunggu kunci dari Anda
          </Lencana>
          <Button to={`/berbagi/permintaan/${p.id}/kunci`}>
            Masukkan kunci
          </Button>
        </>
      );

    case "aktif":
      return (
        <>
          <Lencana varian="sukses">
            Kunci terpasang
          </Lencana>
          <Button to={`/berbagi/permintaan/${p.id}/data`}>
            Lihat data
          </Button>
        </>
      );

    case "ditolak":
    case "berakhir":
      return (
        <>
          {p.status === "ditolak" ? (
            <Lencana varian="galat">
              Ditolak
            </Lencana>
          ) : (
            <Lencana>Berakhir</Lencana>
          )}

          {onAjukanUlang && (
            <Button
              type="button"
              variant="secondary"
              onClick={onAjukanUlang}
            >
              Ajukan ulang
            </Button>
          )}
        </>
      );

    case "dibatalkan":
      return <Lencana>Dibatalkan</Lencana>;

    case "menunggu":
    default:
      return (
        <>
          <Lencana>Menunggu persetujuan</Lencana>
          <Button
            type="button"
            variant="secondary"
            onClick={onBatal}
          >
            Batalkan
          </Button>
        </>
      );
  }
}

export default function PermintaanSaya() {
  const { pengguna, keluar } = useBerbagi();

  const [dibatalkan, setDibatalkan] = useState(null);
  const [diajukanUlang, setDiajukanUlang] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [sedangMembatalkan, setSedangMembatalkan] =
    useState(false);
  const [galat, setGalat] = useState("");
  const [galatBatal, setGalatBatal] = useState("");

  const muatData = useCallback(async () => {
    setMemuat(true);
    setGalat("");

    try {
      await muatPermintaanKeluar();
    } catch (err) {
      setGalat(
        err?.message || "Gagal mengambil daftar permintaan."
      );
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muatData();
  }, [muatData]);

  async function prosesBatalkan() {
    if (!dibatalkan || sedangMembatalkan) return;

    setSedangMembatalkan(true);
    setGalatBatal("");

    try {
      await batalkanPermintaan(dibatalkan.id);

      setDibatalkan(null);

      // Sinkronkan kembali daftar dengan data dari server.
      await muatData();
    } catch (err) {
      setGalatBatal(
        err?.message || "Gagal membatalkan permintaan."
      );
    } finally {
      setSedangMembatalkan(false);
    }
  }

  return (
    <KerangkaBerbagi
      judul="Permintaan saya"
      keterangan="Pantau permintaan akses yang Anda ajukan. Setelah pemilik menyetujui, kunci dikirim lewat email atau WhatsApp dan harus dimasukkan di sini."
    >
      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Permintaan yang diajukan"
          keterangan={
            memuat
              ? "Memuat permintaan..."
              : `${keluar.length} permintaan.`
          }
        />

        <KartuDaftar catatan="Kunci dikirim pemilik lewat email atau WhatsApp dalam bentuk terenkripsi. Kunci hanya dapat dibuka dengan kunci pribadi Anda.">
          {memuat && (
            <BarisKosong>
              Memuat daftar permintaan...
            </BarisKosong>
          )}

          {!memuat && galat && (
            <BarisKosong>
              <span className="flex flex-col items-center gap-3">
                <span role="alert">{galat}</span>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={muatData}
                >
                  Coba lagi
                </Button>
              </span>
            </BarisKosong>
          )}

          {!memuat && !galat && keluar.length === 0 && (
            <BarisKosong>
              <span className="flex flex-col items-center gap-4">
                Anda belum mengajukan permintaan akses.

                <Button to="/berbagi" variant="secondary">
                  Cari pengguna
                </Button>
              </span>
            </BarisKosong>
          )}

          {!memuat &&
            !galat &&
            keluar.map((p) => {
              const pemilik =
                cariPengguna(pengguna, p.pemilik) ?? {
                  nama: p.pemilik_nama || "Pengguna",
                  nama_pengguna: null,
                };

              return (
                <BarisPengguna
                  key={p.id}
                  nama={pemilik.nama}
                  keterangan={`${ringkasData(p)} · ${keteranganWaktu(p)}`}
                >
                  <Aksi
                    permintaan={p}
                    onBatal={() => {
                      setGalatBatal("");
                      setDibatalkan({
                        ...p,
                        nama: pemilik.nama,
                      });
                    }}
                    onAjukanUlang={
                      pemilik.nama_pengguna
                        ? () => setDiajukanUlang(pemilik)
                        : null
                    }
                  />
                </BarisPengguna>
              );
            })}
        </KartuDaftar>
      </section>

      {dibatalkan && (
        <DialogKonfirmasi
          judul={`Batalkan permintaan ke ${dibatalkan.nama}?`}
          keterangan={
            galatBatal ||
            "Permintaan yang masih menunggu akan dibatalkan. Riwayat permintaan tetap tersimpan."
          }
          labelSetuju={
            sedangMembatalkan
              ? "Membatalkan..."
              : "Batalkan permintaan"
          }
          labelBatal="Kembali"
          onSetuju={prosesBatalkan}
          onTutup={() => {
            if (sedangMembatalkan) return;
            setDibatalkan(null);
            setGalatBatal("");
          }}
        />
      )}

      {diajukanUlang && (
        <DialogAjukan
          pengguna={diajukanUlang}
          onTutup={() => setDiajukanUlang(null)}
          onTerkirim={() => {
            setDiajukanUlang(null);
            muatData();
          }}
        />
      )}
    </KerangkaBerbagi>
  );
}

