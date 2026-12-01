import { useEffect, useId, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "../../components/Button";
import InputKataSandi from "../../components/InputKataSandi";
import { JudulSeksi } from "../../components/berbagi/DaftarPengguna";
import FormBuatKunci from "../../components/berbagi/FormBuatKunci";
import FormPulihkanKunci from "../../components/berbagi/FormPulihkanKunci";
import KerangkaBerbagi, {
  TidakTersedia,
} from "../../components/berbagi/KerangkaBerbagi";
import {
  aktifkanBerbagi,
  muatPermintaanKeluar,
  useBerbagi,
} from "../../lib/berbagi";
import {
  GalatKunci,
  ambilPaket,
  bukaKunciPribadi,
  bukaPaket,
  keB64Url,
} from "../../lib/kunciBerbagi";

const PERMINTAAN = "/berbagi/permintaan";
const UKURAN_BERKAS_MAKS = 16 * 1024;
const LANGKAH = ["Permintaan disetujui", "Kunci diterima", "Data terbuka"];

function Langkah({ aktif }) {
  return (
    <ol className="flex flex-wrap items-center gap-4">
      {LANGKAH.map((label, i) => {
        const selesai = i < aktif;
        const sekarang = i === aktif;
        return (
          <li
            key={label}
            aria-current={sekarang ? "step" : undefined}
            className={`flex items-center gap-4 ${i > 0 ? "flex-1" : ""}`}
          >
            {i > 0 && (
              <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-border" />
            )}
            <span className="flex items-center gap-3">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  selesai
                    ? "bg-success text-surface"
                    : sekarang
                      ? "bg-brand-fill text-on-brand"
                      : "border border-border bg-surface text-muted"
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`text-sm whitespace-nowrap ${
                  sekarang
                    ? "leading-5 font-bold text-ink"
                    : selesai
                      ? "leading-6 text-ink"
                      : "leading-6 text-muted"
                }`}
              >
                {label}
                {selesai && <span className="sr-only"> (selesai)</span>}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function UnggahKunci({ onBerkas }) {
  const inputRef = useRef(null);
  const [seret, setSeret] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setSeret(true);
      }}
      onDragLeave={() => setSeret(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSeret(false);
        onBerkas(e.dataTransfer.files[0]);
      }}
      className={`flex min-h-[146px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
        seret ? "border-brand bg-brand-soft" : "border-border bg-background"
      }`}
    >
      <Upload className="size-5 text-ink" aria-hidden="true" />
      <p className="text-sm font-bold text-ink">
        Tarik berkas kunci ke sini atau pilih berkas
      </p>
      <Button
        type="button"
        variant="secondary"
        onClick={() => inputRef.current.click()}
      >
        Pilih berkas
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        onChange={(e) => {
          onBerkas(e.target.files[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function FormKunci({ permintaan, pemilik }) {
  const navigate = useNavigate();
  const idPaket = useId();
  const { kunci } = useBerbagi();
  const [teks, setTeks] = useState("");
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState({});
  const [info, setInfo] = useState("");
  const [sibuk, setSibuk] = useState(false);

  function isiPaket(isi, keterangan) {
    setTeks(isi);
    setInfo(keterangan);
    setGalat((g) => ({ ...g, paket: undefined }));
  }

  async function bacaBerkas(berkas) {
    if (!berkas) return;
    setInfo("");
    if (berkas.size > UKURAN_BERKAS_MAKS) {
      setGalat((g) => ({ ...g, paket: "Berkas kunci terlalu besar." }));
      return;
    }
    const paket = ambilPaket(await berkas.text());
    if (!paket) {
      setGalat((g) => ({
        ...g,
        paket: `${berkas.name} tidak berisi paket kunci.`,
      }));
      return;
    }
    isiPaket(paket, `Paket dari ${berkas.name} dimuat.`);
  }

  async function buka(e) {
    e.preventDefault();
    const baru = {};
    if (!teks.trim()) {
      baru.paket = "Tempel paket kunci atau unggah berkasnya terlebih dahulu.";
    }
    if (!sandi) baru.sandi = "Masukkan kata sandi kunci pribadi.";
    setGalat(baru);
    if (Object.keys(baru).length > 0) return;

    setSibuk(true);
    try {
      let pribadi;
      try {
        pribadi = await bukaKunciPribadi(kunci, sandi);
      } catch (err) {
        if (err instanceof GalatKunci) {
          setGalat({ sandi: err.message });
          return;
        }
        throw err;
      }
      // Paket dibuka di peramban ini. Kunci bersama hasilnya dikirim ke
      // server sekali untuk memindahkan kunci data ke kunci pengguna Anda,
      // lalu dihapus dari memori.
      const { mentah } = await bukaPaket(teks, pribadi);
      try {
        await aktifkanBerbagi(permintaan.id, keB64Url(mentah));
      } catch (err) {
        if (err.status === 400) {
          throw new GalatKunci(
            `Paket terbuka, tetapi kuncinya bukan untuk permintaan ini. Minta ${pemilik.nama} mengirim ulang paket.`,
          );
        }
        throw err;
      } finally {
        mentah.fill(0);
      }
      navigate(`${PERMINTAAN}/${permintaan.id}/data`, { replace: true });
    } catch (err) {
      setGalat({
        paket:
          err instanceof GalatKunci
            ? err.message
            : err.message || "Kunci tidak dapat dibuka. Coba lagi.",
      });
    } finally {
      setSibuk(false);
    }
  }

  if (!kunci) {
    return (
      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Pulihkan pasangan kunci dulu"
          keterangan={`Pasangan kunci tidak ditemukan di peramban ini. Paket dari ${pemilik.nama} dienkripsi untuk kunci publik yang terdaftar saat persetujuan, jadi hanya kunci pribadi pasangannya yang bisa membukanya. Pulihkan dari berkas cadangan kunci Anda.`}
        />
        <div className="rounded-xl border border-border bg-surface p-6 shadow-card">
          <FormPulihkanKunci />
        </div>
        <JudulSeksi
          judul="Tidak punya cadangan?"
          keterangan={`Buat kunci baru, lalu minta ${pemilik.nama} menyetujui ulang permintaan Anda, karena paket yang sudah dikirim tidak bisa dibuka dengan kunci baru.`}
        />
        <div className="rounded-xl border border-border bg-surface p-6 shadow-card">
          <FormBuatKunci />
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={buka} noValidate className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Paket kunci"
          keterangan={`Kunci ini hanya berlaku untuk data milik ${pemilik.nama} yang disetujui.`}
        />
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
          <div className="flex flex-col gap-6 p-6">
            <div className="flex flex-col gap-2">
              <label htmlFor={idPaket} className="text-sm font-semibold text-ink">
                Paket kunci terenkripsi
              </label>
              <textarea
                id={idPaket}
                value={teks}
                onChange={(e) => isiPaket(e.target.value, "")}
                aria-invalid={galat.paket ? true : undefined}
                aria-describedby={`${idPaket}-catatan`}
                placeholder="Tempel paket kunci terenkripsi di sini"
                spellCheck={false}
                className={`h-[120px] w-full resize-y rounded-lg border bg-surface px-4 py-3 font-mono text-xs leading-5 break-all text-ink placeholder:font-sans placeholder:text-sm placeholder:leading-6 placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                  galat.paket ? "border-error" : "border-border"
                }`}
              />
              <p
                id={`${idPaket}-catatan`}
                role={galat.paket ? "alert" : "status"}
                className={`text-xs ${galat.paket ? "text-error" : "text-muted"}`}
              >
                {galat.paket || info}
              </p>
            </div>
            <p className="text-xs text-muted">atau unggah berkas kunci</p>
            <UnggahKunci onBerkas={bacaBerkas} />
            <InputKataSandi
              label="Kata sandi kunci pribadi"
              placeholder="Masukkan kata sandi kunci pribadi"
              autoComplete="off"
              value={sandi}
              onChange={(e) => {
                setSandi(e.target.value);
                setGalat((g) => ({ ...g, sandi: undefined }));
              }}
              error={galat.sandi}
            />
          </div>
          <p className="border-t border-border bg-background px-6 py-4 text-xs text-muted">
            Paket dienkripsi RSA-OAEP dengan kunci publik Anda dan dibuka di
            peramban ini. Kunci pribadi tidak pernah dikirim ke server.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Button to={PERMINTAAN} variant="secondary">
          Batal
        </Button>
        <Button type="submit" disabled={sibuk}>
          {sibuk ? "Membuka kunci..." : "Buka kunci"}
        </Button>
      </div>
    </form>
  );
}

export default function MasukkanKunci() {
  const { id } = useParams();
  const { keluar, kunciDimuat } = useBerbagi();
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  // Muat ulang dari server agar status menunggu aktivasi selalu terbaru,
  // juga bila halaman dibuka langsung dari tautan.
  useEffect(() => {
    let aktif = true;
    muatPermintaanKeluar()
      .catch((err) => {
        if (aktif) setGalat(err.message || "Gagal memuat permintaan.");
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });
    return () => {
      aktif = false;
    };
  }, []);

  const permintaan = keluar.find((p) => p.id === id);

  if (memuat) {
    return (
      <KerangkaBerbagi
        sapaan="Permintaan saya"
        sapaanKe={PERMINTAAN}
        judul="Memuat permintaan..."
        tab={false}
      >
        <p className="text-sm text-muted">Mengambil status permintaan...</p>
      </KerangkaBerbagi>
    );
  }

  if (galat || permintaan?.status !== "menunggu_aktivasi") {
    return (
      <KerangkaBerbagi
        sapaan="Permintaan saya"
        sapaanKe={PERMINTAAN}
        judul="Kunci tidak dapat dimasukkan"
        tab={false}
      >
        <TidakTersedia
          pesan={
            galat ||
            "Permintaan ini tidak ditemukan, belum disetujui pemilik, atau aksesnya sudah aktif."
          }
          kembali={PERMINTAAN}
          labelKembali="Kembali ke Permintaan saya"
        />
      </KerangkaBerbagi>
    );
  }

  const pemilik = { nama: permintaan.pemilik_nama || "Pemilik data" };
  return (
    <KerangkaBerbagi
      sapaan="Permintaan saya"
      sapaanKe={PERMINTAAN}
      judul={`Masukkan kunci dari ${pemilik.nama}`}
      keterangan={`Tempel paket kunci yang dikirim ${pemilik.nama} lewat email atau WhatsApp, atau unggah berkasnya. Paket dibuka dengan kunci pribadi Anda.`}
      tab={false}
    >
      <Langkah aktif={1} />
      {kunciDimuat && <FormKunci permintaan={permintaan} pemilik={pemilik} />}
    </KerangkaBerbagi>
  );
}
