import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Button from "../../components/Button";
import Select from "../../components/Select";
import { JudulSeksi } from "../../components/berbagi/DaftarPengguna";
import KerangkaBerbagi, {
  TidakTersedia,
} from "../../components/berbagi/KerangkaBerbagi";
import KotakCentang from "../../components/berbagi/KotakCentang";
import { KartuRincian } from "../../components/berbagi/Rincian";

import { daftarUlang } from "../../data/berkas";

import {
  cariPengguna,
  muatPermintaanMasuk,
  ringkasData,
  salinTeks,
  setujuiPermintaan,
  useBerbagi,
} from "../../lib/berbagi";

import { useDaftarBerkas } from "../../lib/berkas";
import { useStatusBiodata } from "../../lib/useStatusBiodata";

const KOTAK_MASUK = "/berbagi/kotak-masuk";

const MASA_BERLAKU = [1, 3, 7, 14, 30].map((hari) => ({
  nilai: String(hari),
  label: `${hari} hari`,
}));

// Cakupan hanya untuk kelompok data diri (bukan berkas/dokumen).
const CAKUPAN = [
  { id: "data-diri", label: "Data Diri" },
  { id: "pendidikan", label: "Pendidikan & Nilai TKA" },
  { id: "keluarga", label: "Data Keluarga" },
  { id: "rumah", label: "Data Rumah" },
  { id: "catatan-khusus", label: "Catatan Khusus" },
  { id: "pendukung", label: "Pendukung Ekonomi" },
];

const LABEL_KODE_BERKAS = Object.fromEntries(
  daftarUlang.map((b) => [b.kode, b.nama]),
);

function labelBerkas(item) {
  const jenis =
    LABEL_KODE_BERKAS[item.kode_berkas] ||
    (item.kode_berkas === "video_dokumentasi"
      ? "Video Dokumentasi"
      : item.kode_berkas === "dokumen_lain"
        ? "Dokumen Tambahan"
        : item.kode_berkas);

  return item.nama_asli ? `${jenis} — ${item.nama_asli}` : jenis;
}

// -----------------------------------------------------------------------------
// Form persetujuan
// -----------------------------------------------------------------------------

function FormSetujui({ permintaan, peminta }) {
  const navigate = useNavigate();
  const [biodata] = useStatusBiodata();
  const [berkasState] = useDaftarBerkas();

  // Filter cakupan agar hanya menampilkan yang diminta oleh peminta
  const cakupanTersedia = useMemo(() => {
    const diminta = permintaan.cakupan_diminta ?? permintaan.data ?? [];
    return CAKUPAN.filter((c) => diminta.includes(c.id));
  }, [permintaan]);

  // Hanya berkas yang sudah selesai terunggah yang bisa dibagikan.
  const daftarBerkasTersedia = useMemo(
    () => (berkasState?.berkas ?? []).filter((b) => b.status === "terunggah"),
    [berkasState],
  );

  // Cakupan data diri yang dipilih pemilik (default mengikuti permintaan jika diminta).
  const [cakupanTerpilih, setCakupanTerpilih] = useState(() =>
    cakupanTersedia.map((c) => c.id),
  );

  // ID dokumen individual yang dipilih pemilik.
  const [berkasTerpilih, setBerkasTerpilih] = useState(
    () => permintaan.berkas_diminta ?? [],
  );

  // Sinkronkan pilihan awal saat daftar berkas selesai dimuat jika peminta meminta berkas.
  useEffect(() => {
    if (!daftarBerkasTersedia.length) return;

    const tersediaIds = new Set(daftarBerkasTersedia.map((b) => b.id));
    setBerkasTerpilih((lama) => {
      const valid = lama.filter((id) => tersediaIds.has(id));
      if (valid.length > 0) return valid;

      // Jika peminta meminta berkas secara umum tanpa ID spesifik,
      // pemilik tetap memilih manual (tidak otomatis mencentang semua).
      return [];
    });
  }, [daftarBerkasTersedia]);

  const [hari, setHari] = useState("7");
  const [mode, setMode] = useState("automatic");
  const [kodeAktivasi, setKodeAktivasi] = useState("");
  const [galatData, setGalatData] = useState("");
  const [info, setInfo] = useState("");
  const [mengirim, setMengirim] = useState(false);

  const jumlahBagianBiodata = useMemo(() => {
    if (!biodata?.status) return null;
    return Object.values(biodata.status).filter((s) => s?.tersimpan).length;
  }, [biodata]);

  function alihCakupan(id) {
    setGalatData("");
    setCakupanTerpilih((lama) =>
      lama.includes(id) ? lama.filter((item) => item !== id) : [...lama, id],
    );
  }

  function alihBerkas(berkasId) {
    setGalatData("");
    setBerkasTerpilih((lama) =>
      lama.includes(berkasId)
        ? lama.filter((id) => id !== berkasId)
        : [...lama, berkasId],
    );
  }

  async function salinKode() {
    const berhasil = await salinTeks(kodeAktivasi);

    setInfo(
      berhasil
        ? "Kode aktivasi berhasil disalin."
        : "Gagal menyalin otomatis. Silakan salin kode secara manual.",
    );
  }

  async function setujui() {
    if (cakupanTerpilih.length === 0 && berkasTerpilih.length === 0) {
      setGalatData(
        "Pilih minimal satu cakupan data diri atau satu dokumen yang akan dibagikan.",
      );
      return;
    }

    if (!["automatic", "manual"].includes(mode)) {
      setGalatData("Pilih metode aktivasi yang valid.");
      return;
    }

    setMengirim(true);
    setGalatData("");
    setInfo("");
    setKodeAktivasi("");

    try {
      console.log(cakupanTerpilih, berkasTerpilih, hari, mode);
      const response = await setujuiPermintaan(permintaan.id, {
        data: cakupanTerpilih,
        berkas_ids: berkasTerpilih,
        hari: Number(hari),
        mode,
      });

      if (mode === "manual") {
        const kode = response?.activation_code;

        if (!kode) {
          throw new Error(
            "Persetujuan diproses, tetapi server tidak mengembalikan kode aktivasi.",
          );
        }

        setKodeAktivasi(kode);
        setInfo(
          "Permintaan berhasil disetujui. Kirim kode aktivasi kepada peminta.",
        );
      } else {
        setInfo("Permintaan disetujui dan akses langsung diaktifkan.");
        navigate(KOTAK_MASUK);
      }
    } catch (err) {
      setGalatData(err.message || "Gagal menyetujui permintaan berbagi data.");
    } finally {
      setMengirim(false);
    }
  }

  const pesanWhatsApp = [
    `Halo ${peminta.nama},`,
    "",
    "Permintaan berbagi data SIPMABA Anda telah disetujui.",
    "",
    `Kode aktivasi: ${kodeAktivasi}`,
    `ID permintaan: ${permintaan.id}`,
    "",
    "Silakan masuk ke SIPMABA dan masukkan kode tersebut untuk mengaktifkan akses.",
  ].join("\n");

  const pesanEmail = [
    `Halo ${peminta.nama},`,
    "",
    "Permintaan berbagi data SIPMABA Anda telah disetujui.",
    "",
    `Kode aktivasi: ${kodeAktivasi}`,
    `ID permintaan: ${permintaan.id}`,
    "",
    "Silakan masuk ke SIPMABA dan masukkan kode tersebut untuk mengaktifkan akses.",
  ].join("\n");

  return (
    <KerangkaBerbagi
      sapaan="Kotak masuk"
      sapaanKe={KOTAK_MASUK}
      judul={`Setujui permintaan ${peminta.nama}`}
      keterangan="Pilih cakupan data diri dan/atau dokumen individual yang akan dibagikan, tentukan masa berlaku akses, lalu pilih metode aktivasi."
      tab={false}
    >
      {/* ------------------------------------------------------------------ */}
      {/* 1. Pilih data diri & dokumen individual */}
      {/* ------------------------------------------------------------------ */}

      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="1. Pilih data yang dibagikan"
          keterangan={`${peminta.nama} meminta ${ringkasData(
            permintaan,
          ).toLowerCase()}. Pilih cakupan data diri dan dokumen spesifik yang ingin Anda bagikan.`}
        />

        <div className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-6 shadow-card">
          {permintaan.pesan && (
            <p className="rounded-lg bg-background px-4 py-3 text-sm leading-6 text-ink">
              <span className="font-semibold">Pesan dari {peminta.nama}:</span>{" "}
              {permintaan.pesan}
            </p>
          )}

          {/* Bagian A: Cakupan Data Diri (Bukan Dokumen) */}
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold text-ink">
              Cakupan data diri
            </legend>

            {cakupanTersedia.map((cakupan) => (
              <KotakCentang
                key={cakupan.id}
                label={
                  jumlahBagianBiodata !== null
                    ? `${cakupan.label} (${jumlahBagianBiodata} bagian tersimpan)`
                    : cakupan.label
                }
                checked={cakupanTerpilih.includes(cakupan.id)}
                onChange={() => alihCakupan(cakupan.id)}
              />
            ))}
          </fieldset>

          <div className="border-t border-border" />

          {/* Bagian B: Dokumen Individual */}
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold text-ink">
              Dokumen individual ({berkasTerpilih.length} dipilih)
            </legend>

            {!berkasState ? (
              <p className="text-sm text-muted">Memuat daftar dokumen...</p>
            ) : daftarBerkasTersedia.length === 0 ? (
              <p className="text-sm text-muted">
                Belum ada dokumen yang terunggah di akun Anda.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {daftarBerkasTersedia.map((item) => (
                  <KotakCentang
                    key={item.id}
                    label={labelBerkas(item)}
                    checked={berkasTerpilih.includes(item.id)}
                    onChange={() => alihBerkas(item.id)}
                  />
                ))}
              </div>
            )}
          </fieldset>

          <div className="border-t border-border" />

          <Select
            label="Masa berlaku akses"
            options={MASA_BERLAKU}
            placeholder={null}
            value={hari}
            onChange={(event) => setHari(event.target.value)}
          />

          {galatData && (
            <p role="alert" className="text-sm text-error">
              {galatData}
            </p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 2. Pilih metode aktivasi */}
      {/* ------------------------------------------------------------------ */}

      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="2. Pilih metode aktivasi"
          keterangan="Tentukan apakah akses langsung aktif atau harus diaktifkan menggunakan kode."
        />

        <div className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-6 shadow-card">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name="mode-aktivasi"
              value="automatic"
              checked={mode === "automatic"}
              onChange={() => setMode("automatic")}
              className="mt-1"
            />

            <span className="flex flex-col gap-1">
              <span className="font-semibold text-ink">Aktivasi otomatis</span>

              <span className="text-sm leading-6 text-muted">
                Setelah Anda menyetujui permintaan, backend langsung
                mengaktifkan akses peminta. Peminta tidak perlu memasukkan kode
                aktivasi.
              </span>
            </span>
          </label>

          <div className="border-t border-border" />

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name="mode-aktivasi"
              value="manual"
              checked={mode === "manual"}
              onChange={() => setMode("manual")}
              className="mt-1"
            />

            <span className="flex flex-col gap-1">
              <span className="font-semibold text-ink">Aktivasi manual</span>

              <span className="text-sm leading-6 text-muted">
                Backend membuat kode aktivasi setelah persetujuan. Anda mengirim
                kode tersebut kepada peminta melalui WhatsApp, email, atau
                salin-tempel. Akses baru aktif setelah kode dimasukkan dengan
                benar.
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 3. Tombol persetujuan */}
      {/* ------------------------------------------------------------------ */}

      {!kodeAktivasi && (
        <div className="flex flex-wrap justify-end gap-3">
          <Button to={KOTAK_MASUK} variant="secondary">
            Batal
          </Button>

          <Button type="button" onClick={setujui} disabled={mengirim}>
            {mengirim ? "Memproses..." : "Setujui permintaan"}
          </Button>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 4. Kode aktivasi untuk mode manual */}
      {/* ------------------------------------------------------------------ */}

      {kodeAktivasi && (
        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="3. Kirim kode aktivasi"
            keterangan={`Bagikan kode berikut kepada ${peminta.nama} agar mereka dapat mengaktifkan akses.`}
          />

          <KartuRincian>
            <div className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="kode-aktivasi"
                  className="text-sm font-semibold text-ink"
                >
                  Kode aktivasi
                </label>

                <textarea
                  id="kode-aktivasi"
                  readOnly
                  value={kodeAktivasi}
                  rows={3}
                  className="w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-sm text-ink"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={salinKode}>
                  Salin kode
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  href={`https://wa.me/?text=${encodeURIComponent(
                    pesanWhatsApp,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Kirim lewat WhatsApp
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  href={`mailto:?subject=${encodeURIComponent(
                    "Kode aktivasi SIPMABA",
                  )}&body=${encodeURIComponent(pesanEmail)}`}
                >
                  Kirim lewat email
                </Button>
              </div>

              {info && (
                <p role="status" className="text-sm text-muted">
                  {info}
                </p>
              )}

              <p className="text-xs leading-5 text-muted">
                Kode aktivasi bersifat rahasia. Kirim hanya kepada peminta yang
                dituju. Kode memiliki masa berlaku dan hanya dapat digunakan
                untuk permintaan ini.
              </p>
            </div>
          </KartuRincian>

          <div className="flex justify-end">
            <Button type="button" onClick={() => navigate(KOTAK_MASUK)}>
              Selesai
            </Button>
          </div>
        </section>
      )}
    </KerangkaBerbagi>
  );
}

// -----------------------------------------------------------------------------
// Halaman utama SetujuiPermintaan
// -----------------------------------------------------------------------------

export default function SetujuiPermintaan() {
  const { id } = useParams();
  const { pengguna, masuk } = useBerbagi();

  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    let aktif = true;

    async function muat() {
      try {
        setMemuat(true);
        setGalat("");

        await muatPermintaanMasuk();
      } catch (err) {
        if (aktif) {
          setGalat(err.message || "Gagal memuat permintaan berbagi data.");
        }
      } finally {
        if (aktif) {
          setMemuat(false);
        }
      }
    }

    muat();

    return () => {
      aktif = false;
    };
  }, [id]);

  const permintaan = masuk.find((item) => item.id === id);

  if (memuat) {
    return (
      <KerangkaBerbagi
        sapaan="Kotak masuk"
        sapaanKe={KOTAK_MASUK}
        judul="Memuat permintaan..."
        tab={false}
      >
        <p className="text-sm text-muted">
          Mengambil detail permintaan dari server...
        </p>
      </KerangkaBerbagi>
    );
  }

  if (galat || !permintaan || permintaan.status !== "menunggu") {
    return (
      <KerangkaBerbagi
        sapaan="Kotak masuk"
        sapaanKe={KOTAK_MASUK}
        judul="Permintaan tidak tersedia"
        tab={false}
      >
        <TidakTersedia
          pesan={
            galat || "Permintaan ini tidak ditemukan atau sudah ditanggapi."
          }
          kembali={KOTAK_MASUK}
          labelKembali="Kembali ke Kotak masuk"
        />
      </KerangkaBerbagi>
    );
  }

  const peminta = cariPengguna(pengguna, permintaan.peminta) || {
    nama: permintaan.peminta_nama || "Pengguna",
    nama_pengguna: permintaan.peminta_id,
  };

  return <FormSetujui permintaan={permintaan} peminta={peminta} />;
}
