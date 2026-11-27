import { useState } from 'react'
import { storage } from '../../services/storageFactory'
import { exportBackup, importBackup } from '../../services/backup/backup'
import { Button, Card } from '../../components/ui'

export function SettingsPage() {
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<any>(null)

  async function doExport() {
    const data = await exportBackup(storage)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'studytrack-backup.json'; a.click(); URL.revokeObjectURL(url)
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return
    const r = new FileReader()
    r.onload = () => setPending(JSON.parse(String(r.result)))
    r.readAsText(f)
  }

  async function doImport() {
    try { await importBackup(storage, pending); setMsg('Import réussi'); setPending(null) }
    catch (err) { setMsg((err as Error).message) }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Paramètres</h1>
      <Card>
        <h2 className="font-medium mb-3">Sauvegarde</h2>
        <div className="flex gap-2">
          <Button onClick={doExport}>Exporter</Button>
          <input type="file" accept="application/json" onChange={onFile} />
          {pending && <Button onClick={doImport}>Confirmer l'import</Button>}
        </div>
        {msg && <p className="mt-3 text-sm text-text-secondary">{msg}</p>}
      </Card>
      <Card>
        <h2 className="font-medium mb-3">Avertissement</h2>
        <p className="text-sm text-text-secondary">Les données sont stockées dans le navigateur et peuvent être perdues lors de l'effacement des données du site ou d'un changement d'appareil.</p>
      </Card>
    </div>
  )
}
EOF
# update App import
python - <<'PY'
p='src/App.tsx'
s=open(p).read()
s=s.replace("import { SettingsPage } from './app/routes/SettingsPage'","import { SettingsPage } from './features/settings/SettingsPage'")
open(p,'w').write(s)
print('done')
PY
npm run build 2>&1 | tail -2