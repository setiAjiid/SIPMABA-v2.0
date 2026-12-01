import { useId, useState } from "react";
import Button from "../Button";
import InputKataSandi from "../InputKataSandi";
import { simpanKunci } from "../../lib/berbagi";
import { GalatKunci, pulihkanCadangan } from "../../lib/kunciBerbagi";

const UKURAN_CADANGAN_MAKS = 64 * 1024;

// Memulihkan pasangan kunci dari berkas cadangan JSON, misalnya setelah
// pindah peramban atau data situs terhapus. Kunci baru tidak dibuat, jadi
// paket yang sudah dikirim untuk kunci ini tetap bisa dibuka.
export default function FormPulihkanKunci({
  labelTombol = "Pulihkan kunci",
  onSelesai,
  onBatal,
}) {
  const idBerkas = useId();
  const [berkas, setBerkas] = useState(null);
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState({});
  const [sibuk, setSibuk] = useState(false);

  async function pulihkan(e) {
    e.preventDefault();
    const baru = {};
    if (!berkas) baru.berkas = "Pilih berkas cadangan kunci (.json).";
    else if (berkas.size > UKURAN_CADANGAN_MAKS) {
      baru.berkas = "Berkas terlalu besar untuk cadangan kunci.";
    }
    if (!sandi) baru.sandi = "Masukkan kata sandi kunci pribadi.";
    setGalat(baru);
    if (Object.keys(baru).length > 0) return;

    setSibuk(true);
    try {
      const kunci = await pulihkanCadangan(await berkas.text(), sandi);
      simpanKunci(kunci);
      onSelesai?.(kunci);
    } catch (err) {
      const pesan =
        err instanceof GalatKunci
          ? err.message
          : "Cadangan tidak dapat dipulihkan. Coba lagi.";
      setGalat(/sandi/i.test(pesan) ? { sandi: pesan } : { berkas: pesan });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={pulihkan} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor={idBerkas} className="text-sm font-semibold text-ink">
          Berkas cadangan kunci
        </label>
        <input
          id={idBerkas}
          type="file"
          accept=".json,application/json"
          aria-invalid={galat.berkas ? true : undefined}
          onChange={(e) => {
            setBerkas(e.target.files[0] ?? null);
            setGalat((g) => ({ ...g, berkas: undefined }));
          }}
          className="text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ink"
        />
        {galat.berkas && (
          <p role="alert" className="text-xs text-error">
            {galat.berkas}
          </p>
        )}
      </div>
      <InputKataSandi
        label="Kata sandi kunci pribadi"
        placeholder="Kata sandi saat kunci dibuat"
        autoComplete="off"
        value={sandi}
        onChange={(e) => {
          setSandi(e.target.value);
          setGalat((g) => ({ ...g, sandi: undefined }));
        }}
        error={galat.sandi}
      />
      <div className="flex flex-wrap justify-end gap-3">
        {onBatal && (
          <Button type="button" variant="secondary" onClick={onBatal}>
            Batal
          </Button>
        )}
        <Button type="submit" disabled={sibuk}>
          {sibuk ? "Memeriksa cadangan..." : labelTombol}
        </Button>
      </div>
    </form>
  );
}
