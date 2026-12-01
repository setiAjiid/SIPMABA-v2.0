
import { useEffect, useState } from "react";
import { File } from "lucide-react";
import { useParams } from "react-router-dom";

import Button from "../../components/Button";
import { JudulSeksi } from "../../components/berbagi/DaftarPengguna";
import KerangkaBerbagi, {
  TidakTersedia,
} from "../../components/berbagi/KerangkaBerbagi";
import HasilVerifikasi from "../../components/HasilVerifikasi";
import Lencana from "../../components/berbagi/Lencana";
import {
  BarisRincian,
  KartuRincian,
} from "../../components/berbagi/Rincian";

import {
  aksesBerlaku,
  ambilBerkasDibagikan,
  ambilBiodataDibagikan,
  ambilInfoBerkasDibagikan,
  formatTanggal,
  muatDetailPermintaan,
} from "../../lib/berbagi";
import { adalahPdf, verifikasiDokumenBerbagi } from "../../lib/tandaTangan";

const PERMINTAAN = "/berbagi/permintaan";

const NAMA_TAB = {
  "data-diri": "Data Diri",
  pendidikan: "Pendidikan",
  keluarga: "Keluarga",
  rumah: "Rumah",
  "catatan-khusus": "Catatan Khusus",
  pendukung: "Pendukung Ekonomi",
};

function formatNilai(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (typeof value === "boolean") {
    return value ? "Ya" : "Tidak";
  }

  if (Array.isArray(value)) {
    return value.length
      ? value.map(formatNilai).join(", ")
      : "-";
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, val]) => `${formatLabel(key)}: ${formatNilai(val)}`)
      .join(" | ");
  }

  return String(value);
}

function formatLabel(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function DataDibagikan() {
  const { id } = useParams();

  const [permintaan, setPermintaan] = useState(null);
  const [biodata, setBiodata] = useState({});
  const [loading, setLoading] = useState(true);
  const [galat, setGalat] = useState("");
  const [berkasLoading, setBerkasLoading] = useState("");
  // Nama dan jenis tiap berkas, untuk menampilkan nama dan mengenali PDF.
  const [infoBerkas, setInfoBerkas] = useState({});
  // Hasil verifikasi tanda tangan per berkas: { hasil } atau { galat }.
  const [verifikasi, setVerifikasi] = useState({});

  useEffect(() => {
    let aktif = true;

    async function muatData() {
      setLoading(true);
      setGalat("");
      setPermintaan(null);
      setBiodata({});

      try {
        const data = await muatDetailPermintaan(id);

        if (!aktif) return;

        setPermintaan(data);

        if (!aksesBerlaku(data)) {
          return;
        }

        const hasil = {};

        for (const tab of data.data ?? []) {
          if (!aktif) return;

          try {
            hasil[tab] = await ambilBiodataDibagikan(id, tab);
          } catch (err) {
            hasil[tab] = null;
            console.error(`Gagal memuat ${tab}:`, err);
          }
        }

        if (aktif) {
          setBiodata(hasil);
        }
      } catch (err) {
        if (aktif) {
          setGalat(err?.message || "Gagal memuat data permintaan.");
        }
      } finally {
        if (aktif) {
          setLoading(false);
        }
      }
    }

    if (id) {
      muatData();
    } else {
      setGalat("ID permintaan tidak ditemukan.");
      setLoading(false);
    }

    return () => {
      aktif = false;
    };
  }, [id]);

  useEffect(() => {
    if (!aksesBerlaku(permintaan)) return;
    let aktif = true;
    Promise.all(
      (permintaan.berkas_disetujui ?? []).map((berkasId) =>
        ambilInfoBerkasDibagikan(permintaan.id, berkasId)
          .then((info) => [berkasId, info])
          .catch(() => [berkasId, null]),
      ),
    ).then((pasangan) => {
      if (aktif) setInfoBerkas(Object.fromEntries(pasangan));
    });
    return () => {
      aktif = false;
    };
  }, [permintaan]);

  // Verifikator memeriksa bahwa PDF ditandatangani pemiliknya dan belum
  // berubah sejak ditandatangani.
  async function periksaTandaTangan(berkasId) {
    if (verifikasi[berkasId]) {
      setVerifikasi((v) => {
        const sisa = { ...v };
        delete sisa[berkasId];
        return sisa;
      });
      return;
    }
    setBerkasLoading(berkasId);
    try {
      const hasil = await verifikasiDokumenBerbagi(permintaan.id, berkasId);
      setVerifikasi((v) => ({ ...v, [berkasId]: { hasil } }));
    } catch (err) {
      setVerifikasi((v) => ({
        ...v,
        [berkasId]: { galat: err?.message || "Tanda tangan gagal diperiksa." },
      }));
    } finally {
      setBerkasLoading("");
    }
  }

  async function bukaBerkas(berkasId, mode) {
    if (!permintaan?.id || berkasLoading) return;

    setGalat("");
    setBerkasLoading(berkasId);

    let url = null;

    try {
      const hasil = await ambilBerkasDibagikan(
        permintaan.id,
        berkasId
      );

      if (!hasil?.blob) {
        throw new Error("Berkas tidak ditemukan atau tidak dapat dibuka.");
      }

      url = URL.createObjectURL(hasil.blob);

      if (mode === "lihat") {
        const jendela = window.open(
          url,
          "_blank",
          "noopener,noreferrer"
        );

        if (!jendela) {
          throw new Error(
            "Browser memblokir tab baru. Izinkan pop-up untuk melihat berkas."
          );
        }

        // Beri waktu kepada browser untuk memuat berkas.
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 60000);
      } else {
        const tautan = document.createElement("a");

        tautan.href = url;
        tautan.download = hasil.nama || "berkas";

        document.body.appendChild(tautan);
        tautan.click();
        tautan.remove();

        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
      }
    } catch (err) {
      if (url) {
        URL.revokeObjectURL(url);
      }

      setGalat(
        err?.message || "Terjadi kesalahan saat membuka berkas."
      );
    } finally {
      setBerkasLoading("");
    }
  }

  if (loading) {
    return (
      <KerangkaBerbagi
        sapaan="Permintaan saya"
        sapaanKe={PERMINTAAN}
        judul="Memuat data..."
        tab={false}
      >
        <p className="text-sm text-muted">
          Mengambil data dari server.
        </p>
      </KerangkaBerbagi>
    );
  }

  if (!permintaan || !aksesBerlaku(permintaan)) {
    return (
      <KerangkaBerbagi
        sapaan="Permintaan saya"
        sapaanKe={PERMINTAAN}
        judul="Data tidak dapat dibuka"
        tab={false}
      >
        <TidakTersedia
          pesan={
            permintaan?.status === "disetujui"
              ? "Permintaan ini sudah disetujui, tetapi kuncinya belum Anda masukkan."
              : "Akses ke data ini tidak ditemukan, belum disetujui, atau masa berlakunya sudah berakhir."
          }
          kembali={
            permintaan?.status === "disetujui"
              ? `${PERMINTAAN}/${permintaan.id}/kunci`
              : PERMINTAAN
          }
          labelKembali={
            permintaan?.status === "disetujui"
              ? "Masukkan kunci"
              : "Kembali ke Permintaan saya"
          }
        />
      </KerangkaBerbagi>
    );
  }

  const tabs = permintaan.data ?? [];
  const berkas = permintaan.berkas_disetujui ?? [];

  return (
    <KerangkaBerbagi
      sapaan="Permintaan saya"
      sapaanKe={PERMINTAAN}
      judul={`Data pribadi ${permintaan.pemilik_nama}`}
      keterangan={`Data ini dibagikan oleh ${permintaan.pemilik_nama}. Anda hanya dapat melihatnya selama akses berlaku.`}
      tab={false}
    >
      <div className="flex flex-wrap items-center gap-4">
        <Lencana>Hanya baca</Lencana>

        <p className="text-xs text-muted">
          Berlaku sampai {formatTanggal(permintaan.berlaku_sampai)}
        </p>
      </div>

      {galat && (
        <p role="alert" className="text-sm text-error">
          {galat}
        </p>
      )}

      {tabs.map((tab) => {
        const data = biodata[tab];

        return (
          <section key={tab} className="flex flex-col gap-4">
            <JudulSeksi
              judul={NAMA_TAB[tab] ?? formatLabel(tab)}
              keterangan={`Data ${NAMA_TAB[tab] ?? tab} yang dibagikan.`}
            />

            {data === null || data === undefined ? (
              <p className="text-sm text-muted">
                Data tidak tersedia atau gagal dimuat.
              </p>
            ) : (
              <KartuRincian>
                {typeof data === "object" && !Array.isArray(data) ? (
                  Object.entries(data).map(([key, value]) => (
                    <BarisRincian
                      key={key}
                      label={formatLabel(key)}
                      tebal
                    >
                      {formatNilai(value)}
                    </BarisRincian>
                  ))
                ) : (
                  <BarisRincian label="Data" tebal>
                    {formatNilai(data)}
                  </BarisRincian>
                )}
              </KartuRincian>
            )}
          </section>
        );
      })}

      {berkas.length > 0 && (
        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="Berkas"
            keterangan={`${berkas.length} berkas dibagikan.`}
          />

          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            <ul className="divide-y divide-border">
              {berkas.map((berkasId) => (
                <li
                  key={berkasId}
                  className="flex flex-wrap items-center gap-4 px-6 py-4"
                >
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-ink">
                    <File
                      className="size-6"
                      aria-hidden="true"
                    />
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate text-sm font-bold text-ink">
                      {infoBerkas[berkasId]?.nama_asli ?? berkasId}
                    </p>

                    <p className="text-xs text-muted">
                      Berkas terenkripsi
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-3">
                    {adalahPdf(infoBerkas[berkasId]?.nama_asli) && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!!berkasLoading}
                        onClick={() => periksaTandaTangan(berkasId)}
                      >
                        Periksa tanda tangan
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!!berkasLoading}
                      onClick={() => bukaBerkas(berkasId, "lihat")}
                    >
                      {berkasLoading === berkasId
                        ? "Memuat..."
                        : "Lihat"}
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!!berkasLoading}
                      onClick={() => bukaBerkas(berkasId, "unduh")}
                    >
                      {berkasLoading === berkasId
                        ? "Memuat..."
                        : "Unduh"}
                    </Button>
                  </div>

                  {verifikasi[berkasId] && (
                    <div className="w-full">
                      {verifikasi[berkasId].hasil ? (
                        <HasilVerifikasi hasil={verifikasi[berkasId].hasil} />
                      ) : (
                        <p role="alert" className="text-xs text-error">
                          {verifikasi[berkasId].galat}
                        </p>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <p className="border-t border-border bg-background px-6 py-4 text-xs text-muted">
              Berkas didekripsi saat dibuka dan hanya dapat diakses
              selama masa berlaku.
            </p>
          </div>
        </section>
      )}
    </KerangkaBerbagi>
  );
}

