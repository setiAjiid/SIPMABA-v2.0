import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import Button from "../../components/Button";
import Select from "../../components/Select";
import { JudulSeksi } from "../../components/berbagi/DaftarPengguna";
import KerangkaBerbagi, {
  TidakTersedia,
} from "../../components/berbagi/KerangkaBerbagi";
import KotakCentang from "../../components/berbagi/KotakCentang";
import {
  BarisRincian,
  KartuRincian,
  Kode,
} from "../../components/berbagi/Rincian";

import { daftarUlang } from "../../data/berkas";

import {
  ambilKunciPeminta,
  cariPengguna,
  kirimPaketLewatEmail,
  muatPermintaanMasuk,
  ringkasData,
  salinTeks,
  setujuiPermintaan,
  useBerbagi,
} from "../../lib/berbagi";
import {
  buatKunciBersama,
  bungkusKunci,
  keB64Url,
} from "../../lib/kunciBerbagi";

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
  // undefined = belum dimuat, null = peminta belum punya kunci publik.
  const [kunciPeminta, setKunciPeminta] = useState(undefined);
  const [galatKunci, setGalatKunci] = useState("");
  // Hasil mode manual: kunci bersama yang terenkripsi kunci publik peminta.
  const [paket, setPaket] = useState(null);
  const [galatData, setGalatData] = useState("");
  const [info, setInfo] = useState("");
  const [mengirim, setMengirim] = useState(false);
  const [mengirimEmail, setMengirimEmail] = useState(false);

  // Kunci publik peminta hanya dibutuhkan pada mode manual.
  useEffect(() => {
    if (mode !== "manual" || kunciPeminta !== undefined) return;
    let aktif = true;
    ambilKunciPeminta(permintaan.id)
      .then((hasil) => aktif && setKunciPeminta(hasil))
      .catch((err) => {
        if (!aktif) return;
        setKunciPeminta(null);
        setGalatKunci(err.message || "Kunci publik peminta gagal dimuat.");
      });
    return () => {
      aktif = false;
    };
  }, [mode, kunciPeminta, permintaan.id]);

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

  async function salinPaket() {
    const berhasil = await salinTeks(pesanKirim);

    setInfo(
      berhasil
        ? "Paket kunci beserta petunjuknya disalin."
        : "Gagal menyalin otomatis. Silakan salin paket secara manual.",
    );
  }

  async function kirimEmailServer() {
    setMengirimEmail(true);
    setInfo("");
    try {
      await kirimPaketLewatEmail(
        kunciPeminta.nama_pengguna,
        paket.isi,
        paket.sidik,
      );
      setInfo(`Paket kunci dikirim ke email ${peminta.nama}.`);
    } catch (err) {
      setInfo(err.message || "Paket kunci gagal dikirim lewat email.");
    } finally {
      setMengirimEmail(false);
    }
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

    if (mode === "manual" && !kunciPeminta) {
      setGalatData(
        `${peminta.nama} belum membuat pasangan kunci, jadi kunci bersama belum bisa dikirim dengan aman. Pilih aktivasi otomatis atau minta ${peminta.nama} membuat kunci di tab Kunci saya.`,
      );
      return;
    }

    setMengirim(true);
    setGalatData("");
    setInfo("");
    setPaket(null);

    // Mode manual: kunci bersama dibuat di peramban pemilik, lalu dienkripsi
    // dengan kunci publik peminta (RSA-OAEP) sebelum persetujuan dikirim.
    // Server menerima kunci mentahnya sekali untuk membungkus kunci data,
    // sedangkan yang keluar dari aplikasi hanya paket terenkripsi.
    let bersama = null;

    try {
      let paketBaru = null;
      if (mode === "manual") {
        bersama = await buatKunciBersama();
        paketBaru = {
          isi: await bungkusKunci(bersama.mentah, kunciPeminta.kunci_publik),
          sidik: bersama.sidik,
        };
      }

      await setujuiPermintaan(permintaan.id, {
        data: cakupanTerpilih,
        berkas_ids: berkasTerpilih,
        hari: Number(hari),
        mode,
        kunci_bersama: bersama ? keB64Url(bersama.mentah) : undefined,
      });

      if (mode === "manual") {
        setPaket(paketBaru);
        setInfo(
          "Permintaan disetujui. Kirim paket kunci kepada peminta untuk mengaktifkan akses.",
        );
      } else {
        setInfo("Permintaan disetujui dan akses langsung diaktifkan.");
        navigate(KOTAK_MASUK);
      }
    } catch (err) {
      setGalatData(err.message || "Gagal menyetujui permintaan berbagi data.");
    } finally {
      // Kunci mentah tidak dibutuhkan lagi di peramban pemilik.
      bersama?.mentah.fill(0);
      setMengirim(false);
    }
  }

  // Isi pesan WA/email hanya paket terenkripsi; tanpa kunci pribadi peminta
  // paket ini tidak berguna walaupun pesannya bocor.
  const pesanKirim = paket
    ? [
        `Halo ${peminta.nama},`,
        "",
        "Permintaan berbagi data SIPMABA Anda telah disetujui.",
        "Di bawah ini paket kunci yang terenkripsi dengan kunci publik Anda.",
        "Buka SIPMABA > Berbagi > Permintaan saya > Masukkan kunci, lalu tempel paket ini.",
        "",
        `Sidik kunci: ${paket.sidik}`,
        "",
        paket.isi,
      ].join("\n")
    : "";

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
                Peramban Anda membuat kunci bersama acak, lalu mengenkripsinya
                dengan kunci publik peminta. Anda mengirim paket terenkripsi itu
                lewat WhatsApp atau email. Akses baru aktif setelah peminta
                membukanya dengan kunci pribadinya.
              </span>
            </span>
          </label>

          {mode === "manual" && (
            <div className="rounded-lg bg-background px-4 py-3 text-sm leading-6 text-ink">
              {kunciPeminta === undefined && !galatKunci && (
                <span className="text-muted">
                  Memuat kunci publik {peminta.nama}...
                </span>
              )}
              {galatKunci && <span className="text-error">{galatKunci}</span>}
              {kunciPeminta === null && !galatKunci && (
                <span role="alert" className="text-error">
                  {peminta.nama} belum membuat pasangan kunci. Minta{" "}
                  {peminta.nama} membuat kunci di tab Kunci saya, atau pilih
                  aktivasi otomatis.
                </span>
              )}
              {kunciPeminta && (
                <span>
                  Sidik kunci publik {peminta.nama}:{" "}
                  <Kode>{kunciPeminta.sidik}</Kode>. Bila ragu, cocokkan
                  dengan yang tertera di tab Kunci saya milik {peminta.nama}.
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* 3. Tombol persetujuan */}
      {/* ------------------------------------------------------------------ */}

      {!paket && (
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
      {/* 3. Paket kunci untuk mode manual */}
      {/* ------------------------------------------------------------------ */}

      {paket && (
        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="3. Kirim paket kunci"
            keterangan={`Paket ini hanya bisa dibuka dengan kunci pribadi ${peminta.nama}. Paket tidak disimpan dan tidak dapat ditampilkan lagi setelah halaman ditutup.`}
          />

          <KartuRincian
            tambahan={
              <div className="flex flex-col gap-4 px-6 py-4">
                <textarea
                  aria-label="Paket kunci terenkripsi"
                  readOnly
                  value={paket.isi}
                  rows={4}
                  className="w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-xs break-all text-ink"
                />

                <div className="flex flex-wrap gap-3">
                  <Button type="button" onClick={salinPaket}>
                    Salin paket
                  </Button>

                  <Button
                    variant="secondary"
                    href={`https://wa.me/?text=${encodeURIComponent(pesanKirim)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Kirim lewat WhatsApp
                  </Button>

                  <Button
                    variant="secondary"
                    href={`mailto:?subject=${encodeURIComponent(
                      "Paket kunci SIPMABA",
                    )}&body=${encodeURIComponent(pesanKirim)}`}
                  >
                    Kirim lewat email Anda
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={kirimEmailServer}
                    disabled={mengirimEmail}
                  >
                    {mengirimEmail
                      ? "Mengirim..."
                      : `Kirim ke email ${peminta.nama}`}
                  </Button>
                </div>

                {info && (
                  <p role="status" className="text-sm text-muted">
                    {info}
                  </p>
                )}
              </div>
            }
            catatan="Kunci bersama mentah sudah dihapus dari peramban ini. Server hanya menyimpan hash-nya sampai peminta mengaktifkan akses."
          >
            <BarisRincian label="Enkripsi paket">
              RSA-OAEP 2048 bit, SHA-256
            </BarisRincian>
            <BarisRincian label="Untuk kunci publik">
              <Kode>{kunciPeminta.sidik}</Kode>
            </BarisRincian>
            <BarisRincian label="Sidik kunci bersama">
              <Kode>{paket.sidik}</Kode>
            </BarisRincian>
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
