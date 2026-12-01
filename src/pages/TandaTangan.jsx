import { useEffect, useId, useState } from "react";
import Button from "../components/Button";
import HasilVerifikasi from "../components/HasilVerifikasi";
import { ambilNama } from "../lib/api";
import {
  MAKS_PDF_VERIFIKASI,
  ambilSertifikat,
  buatKunciTandaTangan,
  verifikasiPdfUnggahan,
} from "../lib/tandaTangan";

const formatTanggal = (waktu) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(waktu));

// Sertifikat berisi kunci publik saja, jadi aman diunduh dan dibagikan.
function unduhSertifikat(sertifikat) {
  const der = Uint8Array.from(atob(sertifikat.sertifikat_base64), (c) =>
    c.charCodeAt(0),
  );
  const url = URL.createObjectURL(
    new Blob([der], { type: "application/pkix-cert" }),
  );
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = `sertifikat-sipmaba-${sertifikat.nama_pengguna}.cer`;
  tautan.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Baris({ label, children }) {
  return (
    <div className="flex flex-col gap-1 px-6 py-3 text-sm sm:flex-row sm:gap-6">
      <dt className="shrink-0 text-muted sm:w-[180px]">{label}</dt>
      <dd className="min-w-0 flex-1 break-all text-ink">{children}</dd>
    </div>
  );
}

function Kartu({ children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      {children}
    </div>
  );
}

function SertifikatSaya() {
  // undefined = memuat, null = belum punya pasangan kunci.
  const [sertifikat, setSertifikat] = useState(undefined);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    let aktif = true;
    ambilSertifikat()
      .then((hasil) => aktif && setSertifikat(hasil))
      .catch((err) => aktif && setGalat(err.message));
    return () => {
      aktif = false;
    };
  }, []);

  async function buat() {
    setSibuk(true);
    setGalat("");
    try {
      setSertifikat(await buatKunciTandaTangan());
    } catch (err) {
      setGalat(err.message || "Pasangan kunci gagal dibuat.");
    } finally {
      setSibuk(false);
    }
  }

  if (galat) {
    return (
      <p role="alert" className="text-sm text-error">
        {galat}
      </p>
    );
  }
  if (sertifikat === undefined) {
    return <p className="text-sm text-muted">Memuat sertifikat...</p>;
  }
  if (sertifikat === null) {
    return (
      <Kartu>
        <div className="flex flex-col items-start gap-4 p-6">
          <p className="text-sm leading-6 text-ink">
            Anda belum punya pasangan kunci tanda tangan. Buat sekarang, atau
            kunci akan dibuat otomatis saat Anda mengunggah PDF pertama. Kunci
            pribadi disimpan di server dalam keadaan terenkripsi dengan kunci
            akun Anda.
          </p>
          <Button type="button" onClick={buat} disabled={sibuk}>
            {sibuk ? "Membuat kunci..." : "Buat pasangan kunci"}
          </Button>
        </div>
      </Kartu>
    );
  }

  return (
    <Kartu>
      <dl className="divide-y divide-border">
        <Baris label="Pemilik">{sertifikat.nama_pengguna}</Baris>
        <Baris label="Algoritma">{sertifikat.algoritma}</Baris>
        <Baris label="Nomor seri">
          <span className="font-mono text-xs">{sertifikat.nomor_seri}</span>
        </Baris>
        <Baris label="Berlaku">
          {formatTanggal(sertifikat.berlaku_dari)} sampai{" "}
          {formatTanggal(sertifikat.berlaku_sampai)}
        </Baris>
        <Baris label="Sidik SHA-256">
          <span className="font-mono text-xs">{sertifikat.sidik}</span>
        </Baris>
      </dl>
      <div className="flex flex-col items-start gap-3 border-t border-border px-6 py-4">
        <Button
          type="button"
          variant="secondary"
          onClick={() => unduhSertifikat(sertifikat)}
        >
          Unduh sertifikat (.cer)
        </Button>
        <p className="text-xs leading-5 text-muted">
          Sertifikat ini self-signed. Agar PDF reader lain (misalnya Adobe
          Acrobat Reader) menganggap tanda tangan Anda tepercaya, impor berkas
          ini sebagai identitas tepercaya di pengaturan tanda tangan reader
          tersebut, lalu cocokkan sidiknya dengan yang tertera di sini.
        </p>
      </div>
    </Kartu>
  );
}

function VerifikasiPdf() {
  const idBerkas = useId();
  const [berkas, setBerkas] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function periksa(e) {
    e.preventDefault();
    if (!berkas) {
      setGalat("Pilih berkas PDF terlebih dahulu.");
      return;
    }
    setSibuk(true);
    setGalat("");
    setHasil(null);
    try {
      setHasil(await verifikasiPdfUnggahan(berkas));
    } catch (err) {
      setGalat(err.message || "PDF gagal diperiksa.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <Kartu>
      <form onSubmit={periksa} noValidate className="flex flex-col gap-4 p-6">
        <div className="flex flex-col gap-2">
          <label htmlFor={idBerkas} className="text-sm font-semibold text-ink">
            Berkas PDF
          </label>
          <input
            id={idBerkas}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              setBerkas(e.target.files[0] ?? null);
              setHasil(null);
              setGalat("");
            }}
            className="text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink"
          />
          <p className="text-xs text-muted">
            Maksimal {Math.round(MAKS_PDF_VERIFIKASI / 1024)} KB. Penanda tangan
            dikenali dari sertifikat yang terdaftar di SIPMABA, bukan dari nama
            yang tertulis di dalam PDF.
          </p>
        </div>
        {galat && (
          <p role="alert" className="text-sm text-error">
            {galat}
          </p>
        )}
        {hasil && <HasilVerifikasi hasil={hasil} />}
        <div>
          <Button type="submit" disabled={sibuk}>
            {sibuk ? "Memeriksa..." : "Verifikasi tanda tangan"}
          </Button>
        </div>
      </form>
    </Kartu>
  );
}

function JudulSeksi({ judul, keterangan }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-bold text-ink">{judul}</h2>
      <p className="text-sm leading-6 text-muted">{keterangan}</p>
    </div>
  );
}

export default function TandaTangan() {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-14 pb-20">
      <div className="flex max-w-[960px] flex-col gap-10">
        <div className="flex flex-col gap-2 border-b border-border pb-8">
          <p className="text-sm font-semibold text-muted">
            {ambilNama() ?? "Pengguna"}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Tanda tangan digital
          </h1>
          <p className="text-sm leading-6 text-muted">
            Setiap PDF yang Anda unggah ditandatangani dengan kunci pribadi
            Anda. Tanda tangan tertanam di dalam PDF, sehingga perubahan sekecil
            apa pun setelah ditandatangani akan ketahuan saat diverifikasi.
          </p>
        </div>

        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="Sertifikat saya"
            keterangan="Sertifikat berisi kunci publik untuk memverifikasi tanda tangan Anda."
          />
          <SertifikatSaya />
        </section>

        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="Verifikasi PDF"
            keterangan="Periksa PDF yang Anda terima di luar aplikasi, misalnya lewat WhatsApp atau email: siapa penanda tangannya dan apakah isinya masih utuh."
          />
          <VerifikasiPdf />
        </section>
      </div>
    </div>
  );
}
