-- ==============================================================================
-- SKEMA BASIS DATA POSTGRESQL: SISTEM INFORMASI MA'HAD AL-JAMI'AH UINSA
-- Berdasarkan file CDM_mahad & PDM_mahad PowerDesigner + Penyesuaian Revisi Dosen
-- Revisi Terbaru:
-- 1. Pemisahan Lokasi Kampus (Ahmad Yani & Gunung Anyar) pada Gelombang & Gedung
-- 2. Dukungan Form Pendaftaran Lengkap: NIM, Data Orang Tua, Kemampuan Santri, Beasiswa
-- 3. Manajemen Akun Multi-Role mandiri (Admin, Musyrifah, Penguji, Mahasantri)
-- ==============================================================================

-- 1. TABEL PENGGUNA & AUTENTIKASI (USER / AKUN)
CREATE TABLE IF NOT EXISTS "user" (
    id_user VARCHAR(36) PRIMARY KEY,
    id_mahasantri VARCHAR(20),
    nama VARCHAR(150) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL, -- 'Admin', 'Musyrifah', 'Penguji', 'Mahasantri'
    no_hp VARCHAR(20),
    status_aktif BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABEL DATA MAHASANTRI (DILENGKAPI DATA FORMULIR BARU)
CREATE TABLE IF NOT EXISTS mahasantri (
    id_mahasantri VARCHAR(20) PRIMARY KEY,
    id_user VARCHAR(36) REFERENCES "user"(id_user) ON DELETE SET NULL,
    nim VARCHAR(20) UNIQUE,                          -- Nomor Induk Mahasiswa UINSA
    nm_mahasantri VARCHAR(150) NOT NULL,
    jenis_kelamin VARCHAR(15) NOT NULL,              -- 'Putra', 'Putri'
    tempat_lahir VARCHAR(50),
    tgl_lahir DATE,
    no_hp VARCHAR(20),
    email VARCHAR(100),
    alamat TEXT,
    fakultas VARCHAR(50),
    prodi VARCHAR(50),
    angkatan INTEGER,
    kampus VARCHAR(50) DEFAULT 'Ahmad Yani',         -- [DITAMBAHKAN] 'Ahmad Yani' / 'Gunung Anyar'
    gedung VARCHAR(50),                              -- [DITAMBAHKAN] Kategori Gedung / Asrama
    kamar VARCHAR(20),
    
    -- DATA ORANG TUA (Point 2 Form Pendaftaran)
    nama_ortu VARCHAR(150),                          -- [DITAMBAHKAN]
    pekerjaan_ortu VARCHAR(100),                     -- [DITAMBAHKAN]
    no_hp_ortu VARCHAR(20),                          -- [DITAMBAHKAN]
    alamat_ortu TEXT,                                -- [DITAMBAHKAN]
    
    -- KEMAMPUAN SANTRI (Point 3 Form Pendaftaran)
    kemampuan_baca_quran VARCHAR(50),                -- [DITAMBAHKAN] 'Lancar', 'Terbata-bata', dll
    hafalan_sebelumnya VARCHAR(100),                 -- [DITAMBAHKAN] Misal: 'Juz 30', '1-5 Juz'
    
    -- KELENGKAPAN DATA & BEASISWA (Point 4 Form Pendaftaran)
    penerima_beasiswa BOOLEAN DEFAULT FALSE,         -- [DITAMBAHKAN]
    nama_beasiswa VARCHAR(100),                      -- [DITAMBAHKAN] Misal: KIP Kuliah / MUI Jatim / Tahfidz
    
    jalur VARCHAR(30) DEFAULT 'Reguler',             -- 'Reguler', 'MUI Jatim'
    status VARCHAR(20) DEFAULT 'Aktif',
    jenis_mhs VARCHAR(15) DEFAULT 'Baru'             -- 'Baru', 'Lama'
);

-- 3. TABEL GELOMBANG PENDAFTARAN (DIPISAH BERDASARKAN KAMPUS)
CREATE TABLE IF NOT EXISTS gelombang_pendaftaran (
    id_gelombang SERIAL PRIMARY KEY,
    nama_gelombang VARCHAR(50) NOT NULL,
    kampus VARCHAR(50) NOT NULL DEFAULT 'Ahmad Yani', -- [DITAMBAHKAN] 'Ahmad Yani' / 'Gunung Anyar'
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,
    biaya INTEGER DEFAULT 8000000,
    status VARCHAR(20) DEFAULT 'Terjadwal'            -- 'Aktif', 'Terjadwal', 'Berakhir'
);

-- 4. TABEL KATEGORI PENDAFTARAN & KUOTA
CREATE TABLE IF NOT EXISTS katagori_pendaftaran (
    id_katagori SERIAL PRIMARY KEY,
    id_gelombang INTEGER REFERENCES gelombang_pendaftaran(id_gelombang) ON DELETE CASCADE,
    nama_katagori VARCHAR(50) NOT NULL,               -- 'Putra Baru', 'Putra Lama', 'Putri Baru', 'Putri Lama'
    kuota INTEGER DEFAULT 60,
    kuota_terisi_l INTEGER DEFAULT 0,
    kuota_terisi_p INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'Tersedia'
);

-- 5. TABEL PENDAFTARAN
CREATE TABLE IF NOT EXISTS pendaftaran (
    id_pendaftaran VARCHAR(50) PRIMARY KEY,
    id_gelombang INTEGER REFERENCES gelombang_pendaftaran(id_gelombang),
    id_katagori INTEGER REFERENCES katagori_pendaftaran(id_katagori),
    id_mahasantri VARCHAR(20) REFERENCES mahasantri(id_mahasantri) ON DELETE SET NULL,
    tanggal_daftar TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    nomor_pendaftaran VARCHAR(50) UNIQUE NOT NULL,    -- REG-2026-0001
    nik VARCHAR(16) NOT NULL,                         -- 16 digit NIK KTP/KK
    nim VARCHAR(20),                                  -- [DITAMBAHKAN] Inputan NIM
    kampus_tujuan VARCHAR(50) DEFAULT 'Ahmad Yani',   -- [DITAMBAHKAN] Pilihan Kampus
    jalur VARCHAR(30) DEFAULT 'Reguler',              -- 'Reguler', 'MUI Jatim'
    asal_rekomendasi VARCHAR(100),                    -- Khusus kerja sama MUI Jatim
    surat_rekomendasi VARCHAR(255),                   -- Berkas rekomendasi MUI
    status_pendaftaran VARCHAR(30) DEFAULT 'Menunggu Pembayaran',
    skema_biaya_tinggal VARCHAR(20) DEFAULT 'Lunas',   -- [DITAMBAHKAN] 'Lunas' atau 'Cicil 2x' (Skema Pembayaran Biaya Tinggal)
    bukti_pendaftaran VARCHAR(255)
);

-- 6. TABEL PEMBAYARAN VIRTUAL ACCOUNT
CREATE TABLE IF NOT EXISTS pembayaran (
    id_pembayaran VARCHAR(50) PRIMARY KEY,
    id_pendaftaran VARCHAR(50) REFERENCES pendaftaran(id_pendaftaran) ON DELETE CASCADE,
    nomor_va VARCHAR(30) NOT NULL,                     -- Nomor Virtual Account 16 digit
    skema_biaya_tinggal VARCHAR(20) DEFAULT 'Lunas',   -- [DITAMBAHKAN] 'Lunas' atau 'Cicil 2x' (Skema Pembayaran Biaya Tinggal)
    cicilan INTEGER DEFAULT 1,                         -- Tahap 1 atau Tahap 2
    nominal INTEGER NOT NULL,
    batas_waktu_bayar TIMESTAMP,                      -- Batas waktu bayar VA
    tanggal_bayar TIMESTAMP,
    status_pembayaran VARCHAR(30) DEFAULT 'Belum Bayar', -- 'Belum Bayar', 'Menunggu Verifikasi', 'Lunas'
    metode_verifikasi VARCHAR(30) DEFAULT 'Otomatis VA',
    bukti_pembayaran VARCHAR(255),
    tanggal_verifikasi TIMESTAMP,
    catatan_verifikasi TEXT
);

-- 7. TABEL KELOMPOK MENTORING & ANGGOTA (DENGAN KELAS / MUSYRIFAH)
CREATE TABLE IF NOT EXISTS kelompok_mentoring (
    id_kelompok SERIAL PRIMARY KEY,
    nama_kelompok VARCHAR(50) NOT NULL,
    periode VARCHAR(20),
    kelas VARCHAR(50),                                 -- [DITAMBAHKAN] Musyrifah terjadwal di kelas apa
    id_musyrifah VARCHAR(36) REFERENCES "user"(id_user),
    musyrif_pembina VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS anggota_kelompok (
    id_anggota SERIAL PRIMARY KEY,
    id_mahasantri VARCHAR(20) REFERENCES mahasantri(id_mahasantri) ON DELETE CASCADE,
    id_kelompok INTEGER REFERENCES kelompok_mentoring(id_kelompok) ON DELETE CASCADE,
    tanggal_mulai DATE,
    tanggal_selesai DATE
);

-- 8. TABEL KEGIATAN PEMBINAAN & PRESENSI
CREATE TABLE IF NOT EXISTS kegiatan_pembinaan (
    id_kegiatan SERIAL PRIMARY KEY,
    nama_kegiatan VARCHAR(100) NOT NULL,
    jenis_kegiatan VARCHAR(50) NOT NULL,               -- 'Sholat Berjamaah', 'Kajian Kitab', 'Mentoring'
    tanggal DATE NOT NULL,
    waktu TIME NOT NULL,
    lokasi VARCHAR(100),
    keterangan TEXT
);

CREATE TABLE IF NOT EXISTS presensi (
    id_presensi SERIAL PRIMARY KEY,
    id_kegiatan INTEGER REFERENCES kegiatan_pembinaan(id_kegiatan) ON DELETE CASCADE,
    id_mahasantri VARCHAR(20) REFERENCES mahasantri(id_mahasantri) ON DELETE CASCADE,
    nim VARCHAR(20),                                   -- [DITAMBAHKAN] Kolom NIM untuk rekap presensi
    tanggal DATE DEFAULT CURRENT_DATE,
    waktu_scan TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status_kehadiran VARCHAR(20) DEFAULT 'Hadir'       -- 'Hadir', 'Izin', 'Sakit', 'Alpa' (Kolom keterangan dihilangkan sesuai revisi)
);

-- 9. TABEL SETORAN HAFALAN (TAHFIDZ JUZ 30)
CREATE TABLE IF NOT EXISTS setoran_havalan (
    id_setoran SERIAL PRIMARY KEY,
    id_mahasantri VARCHAR(20) REFERENCES mahasantri(id_mahasantri) ON DELETE CASCADE,
    id_user VARCHAR(36) REFERENCES "user"(id_user),    -- Musyrifah penyimak
    surah VARCHAR(50) NOT NULL,
    juz INTEGER DEFAULT 30,
    ayat_mulai INTEGER,
    ayat_selesai INTEGER,
    tanggal_setoran DATE DEFAULT CURRENT_DATE,
    status_setoran VARCHAR(30) DEFAULT 'Lancar',        -- 'Lancar', 'Perlu Murajaah'
    catatan TEXT
);

-- 10. TABEL UJIAN TAHFIDZ & PESERTA
CREATE TABLE IF NOT EXISTS ujia_tahfidz (
    id_ujian SERIAL PRIMARY KEY,
    nama_ujian VARCHAR(100) NOT NULL,
    tanggal_ujian DATE NOT NULL,
    waktu TIME NOT NULL,
    lokasi VARCHAR(100) NOT NULL,
    id_penguji VARCHAR(36) REFERENCES "user"(id_user),
    status VARCHAR(20) DEFAULT 'Terjadwal'
);

CREATE TABLE IF NOT EXISTS peserta_ujian (
    id_peserta_ujian SERIAL PRIMARY KEY,
    id_ujian INTEGER REFERENCES ujia_tahfidz(id_ujian) ON DELETE CASCADE,
    id_mahasantri VARCHAR(20) REFERENCES mahasantri(id_mahasantri) ON DELETE CASCADE,
    tanggal_daftar DATE DEFAULT CURRENT_DATE,
    status_ujian VARCHAR(30) DEFAULT 'Terdaftar',
    nilai_kelancaran DECIMAL(5,2),
    nilai_tajwid DECIMAL(5,2),
    nilai_makhraj DECIMAL(5,2),
    nilai_adab DECIMAL(5,2),
    nilai INTEGER,
    hasil VARCHAR(20),                                 -- 'Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Mengulang'
    catatan_penguji TEXT
);

-- 11. TABEL SYAHADAH DIGITAL
CREATE TABLE IF NOT EXISTS syahadah (
    id_syahadah SERIAL PRIMARY KEY,
    id_peserta_ujian INTEGER REFERENCES peserta_ujian(id_peserta_ujian) ON DELETE CASCADE,
    nomor_syahadah VARCHAR(50) UNIQUE NOT NULL,
    tanggal_terbit DATE DEFAULT CURRENT_DATE,
    file_syahadah VARCHAR(255),
    status VARCHAR(20) DEFAULT 'Diterbitkan'
);

-- 12. TABEL PENGATURAN GLOBAL & LOG AUDIT
CREATE TABLE IF NOT EXISTS settings (
    id SERIAL PRIMARY KEY,
    biaya_tinggal_tahunan INTEGER DEFAULT 8000000,
    durasi_va_jam INTEGER DEFAULT 48,
    pengingat_va_jam INTEGER DEFAULT 12,
    kuota_mui_jatim INTEGER DEFAULT 40,
    syarat_pendaftaran TEXT
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    id_user VARCHAR(36) REFERENCES "user"(id_user),
    aktivitas VARCHAR(100) NOT NULL,
    rincian TEXT,
    waktu TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
