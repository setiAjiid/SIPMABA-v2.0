// Ringkasan hasil verifikasi tanda tangan PDF dari server:
// { valid, utuh, penanda_tangan, sidik_sertifikat, pesan }.
// Valid berarti tanda tangan cocok dengan isi dan sertifikatnya milik orang
// yang diharapkan; utuh berarti tidak ada data yang ditempel setelahnya.
export default function HasilVerifikasi({ hasil, ringkas = false }) {
  const baik = hasil.valid && hasil.utuh;
  const judul = baik
    ? "Tanda tangan valid"
    : hasil.valid
      ? "Tanda tangan valid, tetapi PDF ditambah setelah ditandatangani"
      : "Tanda tangan tidak valid";

  return (
    <div
      role="status"
      className={`flex flex-col gap-1 rounded-lg border px-3 py-2 text-xs ${
        baik ? "border-success/40 bg-success/5" : "border-error/40 bg-error/5"
      }`}
    >
      <p className={`font-bold ${baik ? "text-success" : "text-error"}`}>
        {judul}
      </p>
      {hasil.penanda_tangan && (
        <p className="text-ink">
          {/* Pada hasil tidak valid, nama ini hanya tulisan di sertifikat
              yang belum tentu milik orang tersebut. */}
          {hasil.valid ? "Penanda tangan" : "Nama di sertifikat (tidak terverifikasi)"}:{" "}
          <span className="font-semibold">{hasil.penanda_tangan}</span>
        </p>
      )}
      {!ringkas && hasil.sidik_sertifikat && (
        <p className="break-all font-mono text-[11px] text-muted">
          Sidik sertifikat: {hasil.sidik_sertifikat}
        </p>
      )}
      {hasil.pesan && <p className="text-muted">Keterangan: {hasil.pesan}</p>}
    </div>
  );
}
