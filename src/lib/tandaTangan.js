import { panggil } from "./api";
import { bacaBase64 } from "./berkas";

// Batas unggahan verifikasi di server; amplop enkripsi maksimal 1 MiB.
export const MAKS_PDF_VERIFIKASI = 700 * 1024;

// Sertifikat tanda tangan pengguna ini, atau null bila pasangan kuncinya
// belum dibuat.
export async function ambilSertifikat() {
  try {
    return await panggil("/tanda-tangan/sertifikat");
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

// Membuat pasangan kunci RSA-2048 dan sertifikat bila belum ada. Kunci yang
// sudah ada tidak diganti.
export const buatKunciTandaTangan = () =>
  panggil("/tanda-tangan/sertifikat", { method: "POST" });

// Memeriksa PDF dari luar aplikasi. Server mencari penanda tangannya di
// antara sertifikat yang terdaftar.
export async function verifikasiPdfUnggahan(file) {
  if (file.size > MAKS_PDF_VERIFIKASI) {
    throw new Error("PDF terlalu besar untuk diverifikasi (maks 700 KB).");
  }
  return panggil("/tanda-tangan/verifikasi", {
    method: "POST",
    body: { isi_base64: await bacaBase64(file) },
  });
}

// Peminta memeriksa PDF yang dibagikan pemilik kepadanya.
export const verifikasiDokumenBerbagi = (permintaanId, berkasId) =>
  panggil(
    `/berbagi/${encodeURIComponent(permintaanId)}/berkas/${encodeURIComponent(berkasId)}/verifikasi`,
  );

export const adalahPdf = (nama) => /\.pdf$/i.test(nama ?? "");
