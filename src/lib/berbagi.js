import { useSyncExternalStore } from "react";
import { ambilNama } from "./api";
import {
  buatKunciBersama,
  buatPasanganKunci,
  bungkusKunci,
} from "./kunciBerbagi";
import {
  pengguna as penggunaAwal,
  permintaanKeluar,
  permintaanMasuk,
} from "../data/berbagi";
import { panggil } from "./api";

// Penyimpanan sementara fitur Berbagi Data. Endpoint berbagi belum ada di
// server, jadi keadaan disimpan di memori dan kembali ke data contoh saat
// halaman dimuat ulang. Halaman hanya memakai fungsi di modul ini, sehingga
// nanti cukup modul ini yang diganti dengan pemanggilan `panggil(...)`.
let keadaan = {
  pengguna: penggunaAwal,
  keluar: permintaanKeluar,
  masuk: permintaanMasuk,
  kunci: null,
  kunciDimuat: false,
};

const pendengar = new Set();

function langganan(fungsi) {
  pendengar.add(fungsi);
  return () => pendengar.delete(fungsi);
}

export function ubah(pembaru) {
  keadaan = { ...keadaan, ...pembaru(keadaan) };
  pendengar.forEach((fungsi) => fungsi());
}

export const bacaKeadaan = () => keadaan;

export function useBerbagi() {
  return useSyncExternalStore(langganan, bacaKeadaan, bacaKeadaan);
}

export const cariPengguna = (daftar, namaPengguna) =>
  daftar.find((p) => p.nama_pengguna === namaPengguna);

// Permintaan terbaru pengguna ini kepada seorang pemilik data.
export const permintaanUntuk = (keluar, namaPengguna) =>
  keluar.find((p) => p.pemilik === namaPengguna);

// Permintaan baru menggantikan permintaan lama kepada pemilik yang sama
// (ditolak atau berakhir), sehingga satu pemilik hanya punya satu baris.
// Tambahkan parameter berkasIds pada ajukanPermintaan jika peminta juga memilih dokumen
export async function ajukanPermintaan(
  pemilik,
  data,
  pesan = "",
  durasiHari = 7,
  berkasIds = [],
) {
  const response = await panggil("/berbagi", {
    method: "POST",
    body: {
      nama_pengguna_pemilik: pemilik,
      cakupan: data,
      berkas_ids: berkasIds,
      pesan,
      durasi_hari: durasiHari,
    },
  });

  const baru = {
    id: response.id,
    pemilik,
    data: response.cakupan ?? data,
    berkas_diminta: response.berkas_diminta ?? berkasIds,
    pesan: response.pesan ?? pesan,
    status: response.status,
    waktu_diajukan: response.dibuat_pada ?? new Date().toISOString(),
    berlaku_sampai: response.berlaku_sampai,
  };

  ubah((state) => ({
    state,
    keluar: [baru, ...state.keluar.filter((item) => item.pemilik !== pemilik)],
  }));

  return baru;
}

function petakanPermintaanKeluar(p) {
  return {
    id: p.id,
    pemilik: p.pemilik_id,
    pemilik_id: p.pemilik_id,
    pemilik_nama: p.pemilik_nama,
    peminta_id: p.peminta_id,
    peminta_nama: p.peminta_nama,
    data: p.cakupan_disetujui?.length
      ? p.cakupan_disetujui
      : (p.cakupan_diminta ?? []),
    cakupan_diminta: p.cakupan_diminta ?? [],
    cakupan_disetujui: p.cakupan_disetujui ?? [],
    berkas_diminta: p.berkas_diminta ?? [],
    berkas_disetujui: p.berkas_disetujui ?? [],
    pesan: p.pesan_peminta ?? "",
    pesan_pemilik: p.pesan_pemilik ?? "",
    status: p.aktif ? "aktif" : p.status,
    waktu_diajukan: p.dibuat_pada,
    waktu_diubah: p.diubah_pada,
    berlaku_sampai: p.berlaku_sampai,
    aktif: p.aktif,
  };
}

export async function muatDetailPermintaan(id) {
  const response = await panggil(`/berbagi/${encodeURIComponent(id)}`);

  return petakanPermintaanKeluar(response);
}

export async function ambilBiodataDibagikan(id, tab) {
  return panggil(
    `/berbagi/${encodeURIComponent(id)}/biodata/${encodeURIComponent(tab)}`,
  );
}

export async function muatPermintaanKeluar() {
  const response = await panggil("/berbagi/keluar");

  const daftar = (response?.permintaan ?? []).map(petakanPermintaanKeluar);

  ubah(() => ({
    keluar: daftar,
  }));

  return daftar;
}

function petakanPermintaanMasuk(p) {
  const cakupanDiminta = p.cakupan_diminta ?? [];
  const cakupanDisetujui = p.cakupan_disetujui ?? [];
  const berkasDiminta = p.berkas_diminta ?? [];
  const berkasDisetujui = p.berkas_disetujui ?? [];

  return {
    id: p.id,

    // DTO backend tidak menyediakan username peminta.
    peminta: null,
    peminta_id: p.peminta_id,
    peminta_nama: p.peminta_nama,

    pemilik_id: p.pemilik_id,
    pemilik_nama: p.pemilik_nama,

    status: p.aktif ? "aktif" : p.status,
    aktif: p.aktif,

    data: cakupanDisetujui.length ? cakupanDisetujui : cakupanDiminta,

    cakupan_diminta: cakupanDiminta,
    cakupan_disetujui: cakupanDisetujui,

    berkas_diminta: berkasDiminta,
    berkas_disetujui: berkasDisetujui,

    jumlah_berkas: berkasDisetujui.length || berkasDiminta.length,

    pesan: p.pesan_peminta ?? "",
    pesan_pemilik: p.pesan_pemilik ?? "",

    waktu_diajukan: p.dibuat_pada,
    waktu_diubah: p.diubah_pada,
    berlaku_sampai: p.berlaku_sampai,
  };
}

export async function muatPermintaanMasuk() {
  const response = await panggil("/berbagi/masuk");

  const daftar = (response?.permintaan ?? []).map(petakanPermintaanMasuk);

  ubah(() => ({ masuk: daftar }));

  return daftar;
}

export async function batalkanPermintaan(id) {
  await panggil(`/berbagi/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  // Pertahankan riwayat permintaan, jangan hapus dari daftar.
  ubah((k) => ({
    keluar: k.keluar.map((p) =>
      p.id === id
        ? {
            ...p,
            status: "dibatalkan",
            waktu_diubah: new Date().toISOString(),
          }
        : p,
    ),
  }));
}

const ubahMasuk = (id, perubahan) =>
  ubah((k) => ({
    masuk: k.masuk.map((p) => (p.id === id ? { ...p, ...perubahan } : p)),
  }));

export async function tolakPermintaan(id, pesan = "") {
  await panggil(`/berbagi/${encodeURIComponent(id)}/jawab`, {
    method: "POST",
    body: {
      setuju: false,
      cakupan: [],
      berkas_ids: [],
      durasi_hari: 1,
      pesan,
    },
  });

  ubahMasuk(id, {
    status: "ditolak",
    pesan_pemilik: pesan,
    waktu_ditolak: new Date().toISOString(),
  });
}

// Mencabut akses juga menghapus kunci bersama yang disimpan untuk peminta.
export async function cabutAkses(id) {
  await panggil(`/berbagi/${encodeURIComponent(id)}/cabut`, {
    method: "POST",
  });

  ubahMasuk(id, {
    status: "dicabut",
    aktif: false,
    waktu_dicabut: new Date().toISOString(),
    paket_kunci: undefined,
  });
}

// Pada mode manual, `kunci_bersama` adalah kunci AES-256 (base64url) yang
// dibuat pemilik di peramban ini. Daftar tidak dimuat ulang di sini agar
// halaman persetujuan tetap bisa menampilkan paket kunci; Kotak masuk
// memuat ulang sendiri saat dibuka.
export async function setujuiPermintaan(
  id,
  { data = [], berkas_ids = [], hari, mode, pesan = "", kunci_bersama },
) {
  return panggil(`/berbagi/${encodeURIComponent(id)}/jawab`, {
    method: "POST",
    body: {
      setuju: true,
      cakupan: data,
      berkas_ids,
      durasi_hari: Number(hari),
      pesan,
      mode, // "automatic" | "manual"
      kunci_bersama,
    },
  });
}

// Server meneruskan paket ke email peminta. Paket sudah terenkripsi kunci
// publik peminta, jadi server dan penyedia email hanya melihat ciphertext.
export const kirimPaketLewatEmail = (namaPenggunaPenerima, paket, sidik) =>
  panggil("/berbagi/kirim-kunci", {
    method: "POST",
    body: { nama_pengguna_penerima: namaPenggunaPenerima, paket, sidik },
  });

// `kode` adalah kunci bersama (base64url) hasil membuka paket RSA-OAEP.
// Daftar tidak dimuat ulang di sini; halaman tujuan memuat datanya sendiri.
export const aktifkanBerbagi = (id, kode) =>
  panggil(`/berbagi/${encodeURIComponent(id)}/aktifkan`, {
    method: "POST",
    body: { kode },
  });

const ubahKeluar = (id, perubahan) =>
  ubah((k) => ({
    keluar: k.keluar.map((p) => (p.id === id ? { ...p, ...perubahan } : p)),
  }));

export const pasangKunci = (id) =>
  ubahKeluar(id, {
    status: "aktif",
    waktu_kunci_dipasang: new Date().toISOString(),
    paket_contoh: undefined,
  });

// --- Pasangan kunci pengguna ini -------------------------------------------
// Disimpan di localStorage per akun. Kunci pribadi hanya tersimpan dalam
// bentuk terbungkus kata sandi (lihat kunciBerbagi.js).

const tempatKunci = () => `sipmaba_kunci_berbagi:${ambilNama() ?? "pengguna"}`;

export function muatKunci() {
  let kunci = null;
  try {
    kunci = JSON.parse(localStorage.getItem(tempatKunci()));
  } catch {
    /* penyimpanan tidak tersedia atau isinya rusak: anggap belum ada kunci */
  }
  if (!keadaan.kunciDimuat || kunci?.sidik !== keadaan.kunci?.sidik) {
    ubah(() => ({ kunci, kunciDimuat: true }));
  }
}

export function simpanKunci(kunci) {
  try {
    localStorage.setItem(tempatKunci(), JSON.stringify(kunci));
  } catch (err) {
    console.error("Gagal menyimpan pasangan kunci:", err);
  }
  ubah(() => ({ kunci, kunciDimuat: true }));
}

// --- Kunci publik di server ---------------------------------------------------
// Server hanya menyimpan kunci publik. Pemilik data mengambil kunci publik
// peminta untuk mengenkripsi kunci bersama sebelum dikirim lewat WA/email.

export const unggahKunciPublik = (publik) =>
  panggil("/berbagi/kunci-publik", {
    method: "PUT",
    body: { kunci_publik: publik },
  });

// null bila pengguna ini belum mendaftarkan kunci publik.
export async function ambilKunciPublikSaya() {
  try {
    return await panggil("/berbagi/kunci-publik");
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

// Hanya pemilik data permintaan ini yang boleh mengambilnya. null bila
// peminta belum punya kunci publik.
export async function ambilKunciPeminta(id) {
  try {
    return await panggil(`/berbagi/${encodeURIComponent(id)}/kunci-peminta`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

// --- Simulasi pihak lain ----------------------------------------------------
// Selama server berbagi belum ada, kunci publik pengguna lain dan paket yang
// "dikirim" pemilik data dibuat di peramban ini dengan kriptografi sungguhan.

const kunciContoh = new Map();

export function kunciPenggunaContoh(namaPengguna) {
  if (!kunciContoh.has(namaPengguna)) {
    kunciContoh.set(
      namaPengguna,
      buatPasanganKunci(crypto.randomUUID()).then(({ publik, sidik }) => ({
        publik,
        sidik,
      })),
    );
  }
  return kunciContoh.get(namaPengguna);
}

const paketDisiapkan = new Map();

// Membuat paket kunci dari pemilik untuk permintaan yang sudah disetujui,
// dibungkus dengan kunci publik pengguna ini yang sekarang.
export function siapkanPaketContoh(id) {
  const { keluar, kunci } = keadaan;
  const p = keluar.find((x) => x.id === id);
  if (!p || p.status !== "disetujui" || !kunci) return Promise.resolve();
  if (p.paket_contoh && p.sidik_penerima === kunci.sidik)
    return Promise.resolve();

  const tanda = `${id}:${kunci.sidik}`;
  if (!paketDisiapkan.has(tanda)) {
    paketDisiapkan.set(
      tanda,
      (async () => {
        const bersama = await buatKunciBersama();
        const paket = await bungkusKunci(bersama.mentah, kunci.publik);
        ubahKeluar(id, {
          sidik_kunci: bersama.sidik,
          paket_contoh: paket,
          sidik_penerima: kunci.sidik,
        });
      })().finally(() => paketDisiapkan.delete(tanda)),
    );
  }
  return paketDisiapkan.get(tanda);
}

export const jumlahMenunggu = (masuk) =>
  masuk.filter((p) => p.status === "menunggu").length;

export async function ambilInfoBerkasDibagikan(permintaanId, berkasId) {
  return panggil(
    `/berbagi/${encodeURIComponent(permintaanId)}/berkas/${encodeURIComponent(berkasId)}/info`,
  );
}

function base64KeBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

export async function ambilBerkasDibagikan(permintaanId, berkasId, onProgress) {
  const info = await ambilInfoBerkasDibagikan(permintaanId, berkasId);

  const tipe = info.tipe_mime || "application/octet-stream";

  // Berkas kecil: ambil satu respons.
  if (!info.chunked) {
    const response = await panggil(
      `/berbagi/${encodeURIComponent(permintaanId)}/berkas/${encodeURIComponent(berkasId)}`,
    );

    if (!response?.isi_base64) {
      throw new Error("Isi berkas tidak ditemukan.");
    }

    const bytes = base64KeBytes(response.isi_base64);

    onProgress?.(100);

    return {
      nama: response.nama_asli || info.nama_asli,
      tipe: response.tipe_mime || tipe,
      blob: new Blob([bytes], {
        type: response.tipe_mime || tipe,
      }),
    };
  }

  // Berkas besar: ambil setiap chunk secara berurutan.
  const jumlah = Number(info.chunk_count);

  if (!Number.isInteger(jumlah) || jumlah < 1) {
    throw new Error("Jumlah chunk dokumen tidak valid.");
  }

  const bagian = [];

  for (let index = 0; index < jumlah; index++) {
    const response = await panggil(
      `/berbagi/${encodeURIComponent(permintaanId)}/berkas/${encodeURIComponent(berkasId)}/chunk/${index}`,
    );

    if (!response?.isi_base64 || Number(response.index) !== index) {
      throw new Error(`Chunk ${index} tidak valid.`);
    }

    bagian.push(base64KeBytes(response.isi_base64));

    onProgress?.(Math.round(((index + 1) / jumlah) * 100));
  }

  return {
    nama: info.nama_asli || "dokumen",
    tipe,
    blob: new Blob(bagian, { type: tipe }),
  };
}

export const aksesBerlaku = (permintaan) =>
  permintaan?.status === "aktif" &&
  new Date(permintaan.berlaku_sampai).getTime() > Date.now();

export function unduhTeks(namaBerkas, isi, tipe = "text/plain") {
  const url = URL.createObjectURL(new Blob([isi], { type: tipe }));
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = namaBerkas;
  tautan.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// false bila peramban menolak akses papan klip.
export async function salinTeks(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    return false;
  }
}

export function inisial(nama) {
  return nama
    .split(/\s+/)
    .slice(0, 2)
    .map((kata) => kata[0]?.toUpperCase() ?? "")
    .join("");
}

const formatTanggalId = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export const formatTanggal = (waktu) => formatTanggalId.format(new Date(waktu));

export function waktuRelatif(waktu) {
  const selisih = Date.now() - new Date(waktu).getTime();
  const menit = Math.floor(selisih / 60000);
  if (menit < 1) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari === 1) return "Kemarin";
  if (hari < 7) return `${hari} hari lalu`;
  return formatTanggal(waktu);
}

// "Biodata dan 3 berkas", "Biodata", atau "Berkas" bila jumlahnya belum
// diketahui (pemilik belum memilih berkas yang dibagikan).
export function ringkasData(permintaan) {
  const bagian = [];
  const cakupan = permintaan.data ?? [];

  // Ubah dari cakupan.includes("biodata") menjadi pengecekan cakupan biodata yang valid
  const jumlahCakupan = cakupan.length;
  if (jumlahCakupan > 0) {
    bagian.push(`${jumlahCakupan} bagian biodata`);
  }

  const jumlahBerkas =
    permintaan.berkas_disetujui?.length ||
    permintaan.berkas_diminta?.length ||
    permintaan.jumlah_berkas ||
    0;

  if (jumlahBerkas > 0) {
    bagian.push(`${jumlahBerkas} dokumen`);
  }

  const teks = bagian.join(" dan ");
  return teks ? teks.charAt(0).toUpperCase() + teks.slice(1) : "Data";
}
