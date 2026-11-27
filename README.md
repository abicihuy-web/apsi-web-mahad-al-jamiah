# Sistem Informasi Pendaftaran dan Penilaian Ma'had Al-Jami'ah UINSA
**Digitalisasi Proses Pendaftaran dan Penilaian Mahasantri**

Proyek Analisis & Perancangan Sistem Informasi (APSI) – Kelompok 3  
Universitas Islam Negeri Sunan Ampel Surabaya (UINSA)

---

## 👥 Tim Pengembang (Kelompok 3)

| No | NIM | Nama Lengkap | Peran |
|:---:|:---:|:---|:---:|
| 1 | 09020625040 | **Ervido Suminarhadi** | Ketua |
| 2 | 09020625061 | Nabilah Azaria Khoirotun Amalia | Anggota |
| 3 | 09040625080 | Abi Salam Anshorulloh | Anggota |
| 4 | 09020625076 | Seva Anggry Pradana | Anggota |
| 5 | 09020625056 | M Brillyan Arzaq Al-Habsyi | Anggota |
| 6 | 09010625014 | M Rendra Firdaus | Anggota |

---

## 📖 Deskripsi Sistem

Sistem ini dibangun untuk menggantikan proses manual yang terpisah (tiga Google Form berbeda, pengecekan pembayaran Virtual Account manual, dan buku monitoring fisik Muraqabah Yaumiyah) menjadi satu platform web terpadu yang mencakup:
1. **Pendaftaran Online Mahasantri** (Baru, Lama, dan Jalur Kerja Sama MUI Jatim).
2. **Pemantauan Kuota Real-Time** per kategori (Putra/Putri Baru dan Putra/Putri Lama).
3. **Pembayaran Biaya Tinggal & Virtual Account** dengan skema lunas atau cicil 2× (Rp5.000.000 dan Rp3.000.000).
4. **Verifikasi Pembayaran & Digital Check-In** sebagai bukti sah mahasantri aktif.
5. **Presensi Kegiatan Pembinaan** (Kajian Kitab Kuning, Tahsin Ba'da Shubuh, Muhadharah).
6. **Pencatatan Setoran Hafalan Juz 30** oleh Musyrif/Musyrifah pembimbing.
7. **Pelaksanaan Ujian Terbuka Tahfidz & Penerbitan Syahadah Digital** (pengujian berurutan Surah An-Naba' s.d. An-Nas).
8. **Rekap Penilaian & Track Record Mahasantri** selama satu tahun untuk pertimbangan seleksi Musyrif/Musyrifah generasi berikutnya.

---

## 🔑 Akun Demo Pengujian (Login)

Untuk kemudahan pengujian dan demonstrasi sistem, tersedia akun demo untuk keempat peran (roles):

| Peran (Role) | Email / Identitas Login | Kata Sandi | Keterangan Akses |
|:---|:---|:---:|:---|
| **Administrator** | `admin@uinsa.ac.id` | *(bebas / admin123)* | Panel Admin: Kelola Gelombang, Kuota, Jalur MUI, Verifikasi Bayar, Jadwal Ujian |
| **Musyrifah** | `musyrifah@uinsa.ac.id` | *(bebas / musyrifah123)* | Panel Musyrifah: Presensi Kegiatan Binaan, Input Setoran Hafalan, Rekap |
| **Penguji Ujian** | `penguji@uinsa.ac.id` | *(bebas / penguji123)* | Panel Penguji: Penilaian Ujian Terbuka Tahfidz, Antrean Peserta, Input Nilai Kriteria |
| **Mahasantri** | `mahasantri@uinsa.ac.id` *(atau NIK: `3500000000000001`)* | *(bebas / santri123)* | Portal Mahasantri: Progres Hafalan Juz 30, Jadwal Ujian, Unduh Syahadah, Jadwal Kegiatan |

> **Catatan Pengujian Publik:**  
> Untuk mencari status pendaftaran publik di menu **Pembayaran & Status**, gunakan:  
> - **Nomor Pendaftaran:** `REG-2026-0001`  
> - **NIK:** `3500000000000001`

---

## 🛠️ Arsitektur & Teknologi

- **Frontend:** Next.js 16 (React 19, Server Components & Client Hydration)
- **Styling:** Tailwind CSS v4 + Custom Tokens (`styles.css` & `app.css`)
- **Backend & CMS:** Payload CMS 4
- **Database:** Local fallback & Figma Cloud Payload adapter
- **Fonts:** Fraunces (Serif branding) & Plus Jakarta Sans (UI typography)

---

## 🚀 Panduan Menjalankan Sistem Secara Lokal

### Prasyarat:
- Node.js versi 20+ atau 24+
- Package manager: `npm` atau `pnpm`

### Langkah-langkah:
1. Buka terminal di folder proyek:
   ```bash
   cd "APSI Web MAHAD AL JAMIAH"
   ```
2. Jalankan server pengembangan Next.js:
   ```bash
   npm run dev
   # atau: npx next dev
   ```
3. Buka browser dan akses:
   ```
   http://localhost:3000
   ```
4. Sistem siap diakses dan didemonstrasikan baik di desktop maupun layar mobile.
