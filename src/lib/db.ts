// Konfigurasi koneksi PostgreSQL lokal / cloud
// Bila Anda menginstal PostgreSQL lokal atau menggunakan layanan cloud (Supabase/Neon/Railway),
// Anda dapat memasukkan string koneksi ke variabel DATABASE_URL di file .env.local

export const pgConfig = {
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/mahad_uinsa',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
}
