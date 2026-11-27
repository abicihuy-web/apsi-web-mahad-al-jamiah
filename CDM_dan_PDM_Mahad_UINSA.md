# PERANCANGAN BASIS DATA: CDM & PDM
## Sistem Informasi Pendaftaran dan Penilaian Ma'had Al-Jami'ah UINSA

---

## 1. Conceptual Data Model (CDM)

CDM menggambarkan entitas bisnis, atribut konseptual, dan kardinalitas relasi antar entitas tanpa memandang detail teknis tipe data spesifik DBMS.

```mermaid
erDiagram
    GELOMBANG ||--o{ PENDAFTAR : "memiliki"
    PENDAFTAR ||--o| PEMBAYARAN_VA : "menerbitkan"
    PENDAFTAR ||--o| AKUN_MAHASANTRI : "menghasilkan"
    
    AKUN_MAHASANTRI ||--o{ PRESENSI_KEGIATAN : "mengikuti"
    KEGIATAN_PEMBINAAN ||--o{ PRESENSI_KEGIATAN : "mencatat"
    
    AKUN_MAHASANTRI ||--o{ SETORAN_HAFALAN : "menyetor"
    STAF_MUSYRIFAH ||--o{ SETORAN_HAFALAN : "menyimak"
    
    AKUN_MAHASANTRI ||--o{ PESERTA_UJIAN : "mendaftar"
    JADWAL_UJIAN ||--o{ PESERTA_UJIAN : "menguji"
    STAF_PENGUJI ||--o{ JADWAL_UJIAN : "menilai"
    
    PESERTA_UJIAN ||--o| SYAHADAH : "menerbitkan"
```

### Entitas dan Relasi Utama CDM:
1. **GELOMBANG (Wave)**: Periode pendaftaran, status (Aktif/Terjadwal/Berakhir), dan alokasi kuota per kategori (Putra/Putri Baru/Lama).
2. **PENDAFTAR (Registrant)**: Calon mahasantri yang mendaftar (Identitas, NIK, Kategori, Jalur Reguler/MUI Jatim).
3. **PEMBAYARAN_VA (Payment/VA)**: Nomor Virtual Account Bank BSI, skema bayar (Lunas/Cicil 2x), batas waktu, nominal tagihan, dan bukti transfer.
4. **AKUN_MAHASANTRI (Student Account)**: Mahasantri yang sudah diverifikasi pembayarannya dan mendapatkan kamar/gedung.
5. **KEGIATAN_PEMBINAAN & PRESENSI**: Kegiatan wajib ma'had (sholat berjamaah, taklim, dsb) dan status kehadiran (Hadir/Izin/Sakit/Alpa).
6. **SETORAN_HAFALAN (Tahfidz Juz 30)**: Pencatatan progres setoran surat/ayat, status kelancaran, dan musyrif/musyrifah penyimak.
7. **JADWAL_UJIAN & PENILAIAN**: Ujian terbuka tahfidz, penguji, nilai per kriteria (Kelancaran, Makhorijul Huruf, Tajwid, Adab), dan status kelulusan.
8. **SYAHADAH**: Sertifikat digital kelulusan tahfidz lengkap dengan nomor syahadah dan predikat.

---

## 2. Physical Data Model (PDM)

PDM mendefinisikan struktur tabel fisik, tipe data spesifik SQL, Primary Key (PK), Foreign Key (FK), dan batasan integritas data (*constraints*).

```mermaid
erDiagram
    waves {
        VARCHAR(36) id PK
        VARCHAR(100) name
        DATE open_date
        DATE close_date
        VARCHAR(20) status
        INT quota_putra_baru
        INT quota_putra_lama
        INT quota_putri_baru
        INT quota_putri_lama
    }

    registrants {
        VARCHAR(36) id PK
        VARCHAR(30) reg_no UK
        VARCHAR(16) nik UK
        VARCHAR(150) name
        VARCHAR(150) email
        VARCHAR(20) gender
        VARCHAR(20) kind
        VARCHAR(25) contact
        VARCHAR(36) wave_id FK
        VARCHAR(30) track
        VARCHAR(100) origin
        VARCHAR(255) letter_file
        VARCHAR(30) pay_plan
        VARCHAR(20) status
        VARCHAR(30) va_number UK
        DATETIME deadline
        VARCHAR(255) proof_file
        DATETIME verified_at
        VARCHAR(255) reject_note
    }

    users {
        VARCHAR(36) id PK
        VARCHAR(150) email UK
        VARCHAR(255) password_hash
        VARCHAR(20) role
        VARCHAR(150) name
        VARCHAR(36) registrant_id FK
        VARCHAR(30) nim
        VARCHAR(50) room
        VARCHAR(50) building
        VARCHAR(50) group_name
    }

    activities {
        VARCHAR(36) id PK
        VARCHAR(150) title
        DATETIME event_time
        VARCHAR(100) location
        VARCHAR(50) target_group
        VARCHAR(50) activity_type
    }

    attendances {
        VARCHAR(36) id PK
        VARCHAR(36) activity_id FK
        VARCHAR(36) user_id FK
        VARCHAR(20) status
        DATETIME scanned_at
        VARCHAR(255) note
    }

    setoran_hafalan {
        VARCHAR(36) id PK
        VARCHAR(36) user_id FK
        VARCHAR(100) surah_name
        VARCHAR(50) ayat_range
        INT ayat_count
        VARCHAR(36) musyrif_id FK
        DATETIME recorded_at
        VARCHAR(20) fluency_status
        TEXT notes
    }

    exams {
        VARCHAR(36) id PK
        VARCHAR(150) title
        DATETIME exam_date
        VARCHAR(100) location
        VARCHAR(36) examiner_id FK
        VARCHAR(50) category
        VARCHAR(20) status
    }

    exam_results {
        VARCHAR(36) id PK
        VARCHAR(36) exam_id FK
        VARCHAR(36) user_id FK
        DECIMAL score_kelancaran
        DECIMAL score_tajwid
        DECIMAL score_fashohah
        DECIMAL score_adab
        DECIMAL final_score
        VARCHAR(20) grade
        VARCHAR(20) result_status
        VARCHAR(50) syahadah_number UK
        DATE issue_date
    }

    waves ||--o{ registrants : "wave_id"
    registrants ||--o| users : "registrant_id"
    users ||--o{ attendances : "user_id"
    activities ||--o{ attendances : "activity_id"
    users ||--o{ setoran_hafalan : "user_id"
    users ||--o{ setoran_hafalan : "musyrif_id"
    users ||--o{ exams : "examiner_id"
    exams ||--o{ exam_results : "exam_id"
    users ||--o{ exam_results : "user_id"
```

---

## 3. Kamus Data / Tabel Relasional Fisik

| Nama Tabel | Deskripsi | Primary Key | Foreign Key |
|---|---|---|---|
| `waves` | Data gelombang pendaftaran & kuota | `id` | - |
| `registrants` | Data pendaftar, VA, dan bukti bayar | `id` | `wave_id` ➔ `waves(id)` |
| `users` | Akun staf, musyrifah, penguji, mahasantri | `id` | `registrant_id` ➔ `registrants(id)` |
| `activities` | Jadwal kegiatan taklim, mentoring, presensi | `id` | - |
| `attendances` | Rekap kehadiran mahasantri | `id` | `activity_id`, `user_id` |
| `setoran_hafalan` | Progres tahfidz Juz 30 santri | `id` | `user_id`, `musyrif_id` |
| `exams` | Jadwal ujian terbuka tahfidz | `id` | `examiner_id` ➔ `users(id)` |
| `exam_results` | Nilai 4 kriteria, kelulusan, & nomor syahadah | `id` | `exam_id`, `user_id` |
