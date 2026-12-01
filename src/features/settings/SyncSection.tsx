import { useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, ConfirmDialog, Input } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { useSyncStatus } from '../../hooks/useSync'
import { storage } from '../../services/storageFactory'
import { connect, disconnect, syncNow } from '../../services/sync/sync'
import { loadConfig } from '../../services/sync/syncStore'
import { MIN_PASSPHRASE_LENGTH } from '../../services/sync/crypto'
import { formatDate } from '../../utils/format'

export function SyncSection() {
  const { refresh } = useAppData()
  const sync = useSyncStatus()
  const configured = sync.status !== 'off'
  const [serverUrl, setServerUrl] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [confirmResolve, setConfirmResolve] = useState<'local' | 'remote' | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const err = await connect(storage, serverUrl, passphrase, refresh)
    setBusy(false)
    if (err) setError(err)
    else setPassphrase('')
  }

  async function resolve() {
    const choice = confirmResolve
    setConfirmResolve(null)
    if (!choice) return
    setBusy(true)
    await syncNow(storage, refresh, choice)
    setBusy(false)
  }

  const label = { off: 'Non connectée', idle: 'À jour', syncing: 'Synchronisation…', error: 'Erreur', conflict: 'Conflit' }[sync.status]
  const variant = sync.status === 'idle' ? 'success' : sync.status === 'error' ? 'error' : sync.status === 'conflict' ? 'warning' : 'default'

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Synchronisation entre appareils</h2>
        <Badge variant={variant}>{label}</Badge>
      </div>
      <p className="mt-1 text-sm text-text-secondary">
        Retrouvez les mêmes données sur téléphone et ordinateur, sans compte. Elles sont chiffrées dans votre navigateur avant l’envoi : le serveur ne voit que du texte illisible. La mise en place du serveur est expliquée dans <code>sync-worker/README.md</code>.
      </p>

      {!configured ? (
        <form onSubmit={submit} noValidate className="mt-4 space-y-4">
          <Input label="Adresse du serveur" value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} placeholder="https://studytrack-sync.nom.workers.dev" autoComplete="off" />
          <Input
            label="Phrase secrète"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            autoComplete="off"
            hint={`${MIN_PASSPHRASE_LENGTH} caractères minimum. Identique sur chaque appareil. Impossible à récupérer si vous la perdez, et une faute de frappe crée un espace vide séparé.`}
          />
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" disabled={busy || serverUrl.trim() === '' || passphrase === ''}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        </form>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-text-secondary">
            Serveur : {loadConfig()?.serverUrl ?? '—'}
            {sync.lastSyncAt ? ` · dernière synchronisation le ${formatDate(sync.lastSyncAt)}` : ''}
          </p>
          {sync.status === 'error' && sync.message && <Alert tone="error">{sync.message}</Alert>}
          {sync.status === 'conflict' && (
            <Alert tone="warning">
              <p>{sync.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirmResolve('local')}>Garder les données de cet appareil</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirmResolve('remote')}>Garder les données du serveur</Button>
              </div>
            </Alert>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void syncNow(storage, refresh)} disabled={busy || sync.status === 'syncing' || sync.status === 'conflict'}>Synchroniser maintenant</Button>
            <Button variant="danger" onClick={() => setConfirmDisconnect(true)}>Se déconnecter</Button>
          </div>
          <p className="text-xs text-text-secondary">La synchronisation est automatique à l’ouverture de l’application et quelques secondes après chaque modification.</p>
        </div>
      )}

      <ConfirmDialog
        open={confirmDisconnect}
        title="Se déconnecter de la synchronisation ?"
        message="Les données restent sur cet appareil et sur le serveur. Cet appareil ne sera simplement plus synchronisé."
        confirmLabel="Se déconnecter"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false)
          disconnect()
        }}
      />
      <ConfirmDialog
        open={confirmResolve !== null}
        title={confirmResolve === 'local' ? 'Remplacer les données du serveur ?' : 'Remplacer les données de cet appareil ?'}
        message={
          confirmResolve === 'local'
            ? 'Les données du serveur seront remplacées par celles de cet appareil. Les modifications faites ailleurs seront perdues. Pensez à exporter une sauvegarde avant si vous hésitez.'
            : 'Les données de cet appareil seront remplacées par celles du serveur. Vos modifications locales non synchronisées seront perdues. Pensez à exporter une sauvegarde avant si vous hésitez.'
        }
        confirmLabel="Remplacer"
        cancelLabel="Annuler"
        onCancel={() => setConfirmResolve(null)}
        onConfirm={() => void resolve()}
      />
    </Card>
  )
}
