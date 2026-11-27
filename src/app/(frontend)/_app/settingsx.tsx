'use client'
import { useState } from 'react'
import { Button, Icon, StatusBadge, useToast } from './ui'
import { useApp } from './store'

export function SettingsExtras() {
  const { data, saveSettings, go } = useApp()
  const toast = useToast()
  const [crit, setCrit] = useState(
    data.settings.criteria.map((c) => ({ name: c.name, weight: String(c.weight) })),
  )
  const [cerr, setCerr] = useState('')
  const total = crit.reduce((a, c) => a + (Number(c.weight) || 0), 0)
  const saveCrit = () => {
    if (crit.some((c) => !c.name.trim())) return setCerr('Nama kriteria wajib diisi.')
    if (crit.some((c) => c.weight === '' || Number(c.weight) < 0))
      return setCerr('Bobot harus berupa angka ≥ 0.')
    if (total !== 100) return setCerr(`Total bobot harus 100% (saat ini ${total}%).`)
    setCerr('')
    saveSettings({
      criteria: crit.map((c) => ({ name: c.name.trim(), weight: Number(c.weight) })),
    })
    toast('Kriteria penilaian disimpan.')
  }
  return (
    <>
      <section className="content-card span-6">
        <div className="card-heading">
          <div>
            <span className="overline">UJIAN</span>
            <h2>Kriteria Penilaian</h2>
          </div>
          <StatusBadge tone={total === 100 ? 'success' : 'warning'}>Total {total}%</StatusBadge>
        </div>
        <p className="muted-p">[KRITERIA & BOBOT DARI SRS] — nilai sementara, ubah sesuai SRS.</p>
        {crit.map((c, i) => (
          <div key={i} className="crit-edit">
            <input
              value={c.name}
              onChange={(e) =>
                setCrit(crit.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
              }
              aria-label={`Nama kriteria ${i + 1}`}
            />
            <div className="input-suffix">
              <input
                inputMode="numeric"
                value={c.weight}
                onChange={(e) =>
                  setCrit(
                    crit.map((x, j) =>
                      j === i ? { ...x, weight: e.target.value.replace(/\D/g, '') } : x,
                    ),
                  )
                }
                aria-label={`Bobot kriteria ${i + 1}`}
              />
              <span>%</span>
            </div>
            <button
              className="icon-btn"
              aria-label="Hapus kriteria"
              disabled={crit.length <= 1}
              onClick={() => setCrit(crit.filter((_, j) => j !== i))}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
        {cerr && (
          <small className="field-error" style={{ display: 'block', marginBottom: 8 }}>
            {cerr}
          </small>
        )}
        <div className="wave-actions">
          <Button
            kind="secondary"
            icon="plus"
            onClick={() =>
              setCrit([...crit, { name: `[KRITERIA ${crit.length + 1}]`, weight: '0' }])
            }
          >
            Tambah Kriteria
          </Button>
          <Button icon="check" onClick={saveCrit}>
            Simpan
          </Button>
        </div>
      </section>
      <section className="content-card span-6">
        <div className="card-heading">
          <div>
            <span className="overline">PENGELOLAAN AKUN</span>
            <h2>Manajemen Akun Terpusat</h2>
          </div>
        </div>
        <p className="muted-p" style={{ marginBottom: 16 }}>
          Pengelolaan akun Staf, Musyrifah, Penguji, dan Mahasantri telah dipindahkan ke menu khusus <strong>Kelola Akun</strong> pada sidebar utama.
        </p>
        <Button kind="secondary" icon="arrow" onClick={() => go('accounts')}>
          Buka Kelola Akun
        </Button>
      </section>
      <section className="content-card span-12">
        <div className="card-heading">
          <div>
            <span className="overline">PENGEMBANGAN</span>
            <h2>Versi 2 & Versi 3</h2>
          </div>
          <Button kind="secondary" icon="arrow" onClick={() => go('versi')}>
            Buka
          </Button>
        </div>
      </section>
    </>
  )
}
