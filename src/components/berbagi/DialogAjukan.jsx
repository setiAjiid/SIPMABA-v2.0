
import { useId, useState } from "react";
import Button from "../Button";
import { ajukanPermintaan } from "../../lib/berbagi";
import Dialog, { TombolDialog } from "./Dialog";
import KotakCentang from "./KotakCentang";

const BATAS_PESAN = 300;

const KATEGORI_PERMINTAAN = [
  { id: "data-diri", label: "Data diri" },
  { id: "pendidikan", label: "Pendidikan dan nilai TKA" },
  { id: "keluarga", label: "Data keluarga" },
  { id: "rumah", label: "Data rumah" },
  { id: "catatan-khusus", label: "Catatan khusus" },
  { id: "pendukung", label: "Data pendukung ekonomi" },
];

export default function DialogAjukan({ pengguna, onTutup, onTerkirim }) {
  const idPesan = useId();
  const idDurasi = useId();

  const [data, setData] = useState(["data-diri", "pendidikan"]);
  const [pesan, setPesan] = useState("");
  const [durasiHari, setDurasiHari] = useState(7);
  const [galat, setGalat] = useState("");
  const [mengirim, setMengirim] = useState(false);

  function alih(id) {
    setGalat("");

    setData((lama) =>
      lama.includes(id)
        ? lama.filter((d) => d !== id)
        : [...lama, id],
    );
  }

  async function kirim(e) {
    e.preventDefault();

    if (mengirim) return;

    if (data.length === 0) {
      setGalat("Pilih minimal satu data yang diminta.");
      return;
    }

    if (
      !Number.isInteger(Number(durasiHari)) ||
      Number(durasiHari) < 1 ||
      Number(durasiHari) > 30
    ) {
      setGalat("Durasi permintaan harus antara 1 sampai 30 hari.");
      return;
    }

    if (!pengguna?.nama_pengguna) {
      setGalat("Data pengguna tidak ditemukan.");
      return;
    }

    // Urutan cakupan mengikuti daftar kategori, bukan urutan klik.
    const cakupanTerpilih = KATEGORI_PERMINTAAN
      .map((kategori) => kategori.id)
      .filter((id) => data.includes(id));

    setMengirim(true);
    setGalat("");

    try {
      await ajukanPermintaan(
        pengguna.nama_pengguna,
        cakupanTerpilih,
        pesan.trim(),
        Number(durasiHari),
      );

      onTerkirim?.(pengguna);
      onTutup();
    } catch (err) {
      setGalat(
        err?.message || "Permintaan gagal dikirim. Silakan coba lagi.",
      );
    } finally {
      setMengirim(false);
    }
  }

  return (
    <Dialog
      judul={`Minta akses data ${pengguna.nama}`}
      keterangan="Pemilik akan meninjau permintaan Anda. Data baru dapat dibuka setelah pemilik mengirim kunci."
      onTutup={mengirim ? undefined : onTutup}
    >
      <form onSubmit={kirim} className="flex flex-col gap-5">
        {/* Pilihan cakupan data */}
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold text-ink">
            Data yang diminta
          </legend>

          {KATEGORI_PERMINTAAN.map((kategori) => (
            <KotakCentang
              key={kategori.id}
              label={kategori.label}
              checked={data.includes(kategori.id)}
              onChange={() => alih(kategori.id)}
            />
          ))}
        </fieldset>

        {/* Durasi permintaan */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor={idDurasi}
            className="text-sm font-semibold text-ink"
          >
            Durasi akses yang diminta
          </label>

          <div className="flex items-center gap-3">
            <input
              id={idDurasi}
              type="number"
              min="1"
              max="30"
              step="1"
              required
              value={durasiHari}
              onChange={(e) => {
                setDurasiHari(e.target.value);
                setGalat("");
              }}
              disabled={mengirim}
              className="w-24 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
            />

            <span className="text-sm text-muted">hari (maksimal 30 hari)</span>
          </div>
        </div>

        {/* Pesan untuk pemilik */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor={idPesan}
            className="text-sm font-semibold text-ink"
          >
            Pesan untuk pemilik (opsional)
          </label>

          <textarea
            id={idPesan}
            value={pesan}
            onChange={(e) => setPesan(e.target.value)}
            maxLength={BATAS_PESAN}
            disabled={mengirim}
            placeholder="Tulis alasan permintaan Anda"
            className="h-[88px] w-full resize-none rounded-lg border border-border bg-surface px-4 py-3 text-sm leading-6 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
          />

          <p className="text-right text-xs text-muted">
            {pesan.length}/{BATAS_PESAN} karakter
          </p>
        </div>

        {/* Informasi */}
        <p className="text-xs text-muted">
          Kunci akan dikirim pemilik lewat email atau WhatsApp dalam bentuk
          terenkripsi. Permintaan hanya dapat diakses setelah pemilik
          menyetujuinya.
        </p>

        {/* Pesan error */}
        {galat && (
          <p role="alert" className="text-xs text-error">
            {galat}
          </p>
        )}

        {/* Tombol aksi */}
        <TombolDialog>
          <Button
            type="button"
            variant="secondary"
            onClick={onTutup}
            disabled={mengirim}
          >
            Batal
          </Button>

          <Button type="submit" disabled={mengirim}>
            {mengirim ? "Mengirim..." : "Kirim permintaan"}
          </Button>
        </TombolDialog>
      </form>
    </Dialog>
  );
}

