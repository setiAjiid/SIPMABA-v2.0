import { useEffect, useState } from "react";
import Button from "../../components/Button";
import { JudulSeksi } from "../../components/berbagi/DaftarPengguna";
import Dialog from "../../components/berbagi/Dialog";
import FormBuatKunci from "../../components/berbagi/FormBuatKunci";
import FormPulihkanKunci from "../../components/berbagi/FormPulihkanKunci";
import KerangkaBerbagi from "../../components/berbagi/KerangkaBerbagi";
import Lencana from "../../components/berbagi/Lencana";
import {
  BarisRincian,
  ChipAlgoritma,
  KartuRincian,
  Kode,
} from "../../components/berbagi/Rincian";
import { ambilNama } from "../../lib/api";
import {
  ambilKunciPublikSaya,
  formatTanggal,
  salinTeks,
  unduhTeks,
  unggahKunciPublik,
  useBerbagi,
} from "../../lib/berbagi";
import { ALGORITMA } from "../../lib/berkas";
import { pemPublik } from "../../lib/kunciBerbagi";

// Kunci publik yang dipakai pemilik data adalah yang tersimpan di server.
// Bila berbeda dengan kunci di peramban ini (misalnya kunci dibuat di
// perangkat lain), paket yang dikirim kepada Anda tidak bisa dibuka di sini.
function StatusServer({ kunci }) {
  const [server, setServer] = useState(undefined);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    let aktif = true;
    ambilKunciPublikSaya()
      .then((hasil) => aktif && setServer(hasil))
      .catch((err) => aktif && setGalat(err.message));
    return () => {
      aktif = false;
    };
  }, [kunci.sidik]);

  async function daftarkan() {
    setSibuk(true);
    setGalat("");
    try {
      setServer(await unggahKunciPublik(kunci.publik));
    } catch (err) {
      setGalat(err.message || "Kunci publik gagal didaftarkan.");
    } finally {
      setSibuk(false);
    }
  }

  if (galat) {
    return <span className="text-sm text-error">{galat}</span>;
  }
  if (server === undefined) {
    return <span className="text-sm text-muted">Memeriksa...</span>;
  }
  if (server?.sidik === kunci.sidik) {
    return <Lencana varian="sukses">Terdaftar</Lencana>;
  }
  return (
    <span className="flex flex-wrap items-center gap-3">
      <Lencana varian="tindakan">
        {server ? "Berbeda dengan kunci di server" : "Belum terdaftar"}
      </Lencana>
      <Button
        type="button"
        variant="secondary"
        onClick={daftarkan}
        disabled={sibuk}
      >
        {sibuk ? "Mendaftarkan..." : "Daftarkan kunci ini"}
      </Button>
    </span>
  );
}

function PasanganKunci({ kunci, menungguKunci }) {
  const [info, setInfo] = useState("");
  const [buatUlang, setBuatUlang] = useState(false);
  const [pulihkan, setPulihkan] = useState(false);

  async function salin() {
    setInfo(
      (await salinTeks(pemPublik(kunci.publik)))
        ? "Kunci publik disalin."
        : "Tidak dapat menyalin otomatis. Izinkan akses papan klip lalu coba lagi.",
    );
  }

  function unduhCadangan() {
    unduhTeks(
      `cadangan-kunci-sipmaba-${ambilNama() ?? "pengguna"}.json`,
      `${JSON.stringify(kunci, null, 2)}\n`,
      "application/json",
    );
    setInfo(
      "Cadangan diunduh. Kunci pribadi di dalamnya tetap terbungkus kata sandi Anda.",
    );
  }

  return (
    <>
      <KartuRincian
        tambahan={
          <div className="flex flex-col gap-3 px-6 py-4">
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={salin}>
                Salin kunci publik
              </Button>
              <Button type="button" variant="secondary" onClick={unduhCadangan}>
                Unduh cadangan kunci pribadi
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBuatUlang(true)}
              >
                Buat ulang kunci
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPulihkan(true)}
              >
                Pulihkan dari cadangan
              </Button>
            </div>
            {info && (
              <p role="status" className="text-xs text-muted">
                {info}
              </p>
            )}
          </div>
        }
      >
        <BarisRincian label="Algoritma" tebal>
          RSA 2048 bit
        </BarisRincian>
        <BarisRincian label="Sidik kunci publik">
          <Kode>{kunci.sidik}</Kode>
        </BarisRincian>
        <BarisRincian label="Dibuat pada">
          {formatTanggal(kunci.dibuat)}
        </BarisRincian>
        <BarisRincian label="Kunci pribadi">
          <Lencana varian="sukses">Tersimpan terenkripsi</Lencana>
        </BarisRincian>
        <BarisRincian label="Kunci publik di server">
          <StatusServer kunci={kunci} />
        </BarisRincian>
      </KartuRincian>

      {buatUlang && (
        <Dialog
          judul="Buat ulang pasangan kunci?"
          keterangan={`Kunci lama langsung tidak berlaku, dan paket kunci yang dibuat untuknya tidak dapat dibuka lagi.${
            menungguKunci > 0
              ? ` ${menungguKunci} permintaan yang menunggu kunci dari Anda perlu dikirimi paket baru oleh pemiliknya.`
              : ""
          }`}
          onTutup={() => setBuatUlang(false)}
        >
          <FormBuatKunci
            labelTombol="Buat ulang kunci"
            onBatal={() => setBuatUlang(false)}
            onSelesai={() => {
              setBuatUlang(false);
              setInfo("Pasangan kunci baru dibuat.");
            }}
          />
        </Dialog>
      )}

      {pulihkan && (
        <Dialog
          judul="Pulihkan pasangan kunci?"
          keterangan="Kunci di peramban ini diganti dengan kunci dari cadangan. Bila sidiknya berbeda dengan kunci di server, daftarkan ulang agar pemilik data memakai kunci yang benar."
          onTutup={() => setPulihkan(false)}
        >
          <FormPulihkanKunci
            onBatal={() => setPulihkan(false)}
            onSelesai={() => {
              setPulihkan(false);
              setInfo("Pasangan kunci dipulihkan dari cadangan.");
            }}
          />
        </Dialog>
      )}
    </>
  );
}

export default function KunciSaya() {
  const { kunci, kunciDimuat, keluar, masuk } = useBerbagi();
  const kunciBersama = masuk.filter((p) => p.status === "aktif").length;
  const menungguKunci = keluar.filter(
    (p) => p.status === "menunggu_aktivasi",
  ).length;

  return (
    <KerangkaBerbagi
      judul="Kunci saya"
      keterangan="Pasangan kunci asimetris Anda dipakai untuk menerima kunci bersama dari pengguna lain. Kunci pribadi tidak pernah meninggalkan perangkat Anda dalam bentuk terbuka."
    >
      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Pasangan kunci"
          keterangan={
            kunci || !kunciDimuat
              ? "Kunci publik boleh dibagikan. Kunci pribadi hanya Anda yang memegang."
              : "Anda belum punya pasangan kunci. Buat sekarang supaya pemilik data dapat mengirim kunci kepada Anda."
          }
        />
        {kunci && <PasanganKunci kunci={kunci} menungguKunci={menungguKunci} />}
        {kunciDimuat && !kunci && (
          <div className="rounded-xl border border-border bg-surface p-6 shadow-card">
            <FormBuatKunci />
          </div>
        )}
      </section>

      {kunciDimuat && !kunci && (
        <section className="flex flex-col gap-4">
          <JudulSeksi
            judul="Punya cadangan kunci?"
            keterangan="Bila sebelumnya Anda sudah membuat kunci di perangkat lain, pulihkan dari berkas cadangannya agar paket yang sudah dikirim kepada Anda tetap bisa dibuka."
          />
          <div className="rounded-xl border border-border bg-surface p-6 shadow-card">
            <FormPulihkanKunci />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <JudulSeksi
          judul="Penyimpanan kunci di server"
          keterangan="Kunci disimpan berlapis agar tidak ada kunci yang tersimpan dalam bentuk terbuka."
        />
        <KartuRincian catatan="Isi database tidak dapat dibaca tanpa kunci utama server. Mencabut akses menghapus kunci bersama terkait.">
          <BarisRincian label="Kunci utama server">
            Disimpan terpisah dari database dan membungkus kunci pengguna.
          </BarisRincian>
          <BarisRincian label="Kunci pengguna">
            Satu per pengguna, tersimpan terbungkus kunci utama.
          </BarisRincian>
          <BarisRincian label="Kunci data">
            {ALGORITMA.map((a) => (
              <ChipAlgoritma key={a} algoritma={a} />
            ))}
            Satu set per berkas, terbungkus kunci pengguna.
          </BarisRincian>
          <BarisRincian label="Kunci bersama">
            Dibuat pemilik data di perambannya dan dikirim kepada peminta
            terenkripsi kunci publik peminta. Server hanya menyimpan hash-nya
            sampai akses diaktifkan. {kunciBersama} akses keluar aktif.
          </BarisRincian>
        </KartuRincian>
      </section>
    </KerangkaBerbagi>
  );
}
