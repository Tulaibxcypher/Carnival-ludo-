import { useState, useEffect, useCallback } from 'react'
import './App.css'

const SHEET_ID = '1woQTc2GFs1R1rjPOPvB1iLN9fOPlAfEjCkkHVI7RRNQ'
const PRIZE = 'Faster Valor Airbuds'

const AVATARS = ['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#8b5cf6','#06b6d4','#84cc16','#f97316']

function getInitials(name) {
  if (!name) return '?'
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

function getAvatar(roll) {
  let hash = 0
  for (let c of (roll || '')) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff
  return AVATARS[Math.abs(hash) % AVATARS.length]
}

function WinBar({ wins, max }) {
  const pct = max > 0 ? Math.round((wins / max) * 100) : 0
  return (
    <div className="win-bar-wrap">
      <div className="win-bar" style={{ width: pct + '%' }} />
    </div>
  )
}

function Avatar({ name, roll }) {
  return (
    <div className="avatar" style={{ background: getAvatar(roll) }}>
      {getInitials(name)}
    </div>
  )
}

function RankBadge({ rank }) {
  if (rank === 1) return <span className="medal gold">🥇</span>
  if (rank === 2) return <span className="medal silver">🥈</span>
  if (rank === 3) return <span className="medal bronze">🥉</span>
  return <span className="rank-num">{rank}</span>
}

function WinRate({ wins, plays }) {
  if (!plays) return <span className="badge neutral">—</span>
  const wr = Math.round((wins / plays) * 100)
  const cls = wr >= 60 ? 'good' : wr >= 40 ? 'mid' : 'low'
  return <span className={`badge ${cls}`}>{wr}%</span>
}

function PlayerRow({ player, rank, maxWins, isTop }) {
  return (
    <div className={`player-row ${isTop ? 'top-' + rank : ''}`}>
      <div className="col-rank"><RankBadge rank={rank} /></div>
      <div className="col-player">
        <Avatar name={player.name} roll={player.roll} />
        <div className="player-info">
          <span className="player-name">{player.name}</span>
          <span className="player-roll">{player.roll}</span>
        </div>
      </div>
      <div className="col-wins">
        <span className="wins-num">{player.wins}</span>
        <WinBar wins={player.wins} max={maxWins} />
      </div>
      <div className="col-played">{player.plays || '—'}</div>
      <div className="col-wr"><WinRate wins={player.wins} plays={player.plays} /></div>
    </div>
  )
}

export default function App() {
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [countdown, setCountdown] = useState(60)

  const fetchData = useCallback(async () => {
    try {
      setError(null)
      const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&t=${Date.now()}`
      const res = await fetch(url)
      const text = await res.text()
      const json = JSON.parse(text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\)/)[1])
      const { cols, rows } = json.table

      const headers = cols.map(c => c.label.toLowerCase().trim())
      const idx = {
        name:  headers.findIndex(h => h.includes('name')),
        roll:  headers.findIndex(h => h.includes('roll')),
        wl:    headers.findIndex(h => h.includes('win') || h === 'w/l' || h === 'wl' || h.includes('lose')),
        plays: headers.findIndex(h => h.includes('play')),
      }

      const map = {}
      rows.forEach(row => {
        const c = row.c
        const roll = c[idx.roll]?.v?.toString().trim()
        if (!roll) return
        const name = idx.name >= 0 ? (c[idx.name]?.v?.toString().trim() || roll) : roll
        const wl = idx.wl >= 0 ? c[idx.wl]?.v?.toString().trim().toUpperCase() : ''
        const plays = idx.plays >= 0 ? (parseInt(c[idx.plays]?.v) || 0) : 0

        if (!map[roll]) map[roll] = { name, roll, wins: 0, plays: 0 }
        if (wl === 'W') map[roll].wins++
        if (plays > map[roll].plays) map[roll].plays = plays
      })

      const sorted = Object.values(map).sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name))
      setPlayers(sorted.slice(0, 10))
      setLastUpdated(new Date())
      setCountdown(60)
    } catch (e) {
      setError('Could not load sheet. Make sure it is set to public.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 60000)
    return () => clearInterval(interval)
  }, [fetchData])

  useEffect(() => {
    const t = setInterval(() => setCountdown(c => c > 0 ? c - 1 : 60), 1000)
    return () => clearInterval(t)
  }, [lastUpdated])

  const maxWins = players[0]?.wins || 1
  const totalMatches = players.reduce((s, p) => s + p.plays, 0)

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="header-left">
            <span className="dice">🎲</span>
            <div>
              <h1>Ludo Championship</h1>
              <p className="subtitle">Live leaderboard — top 10 players</p>
            </div>
          </div>
          <div className="header-right">
            <div className="prize-pill">
              <span className="prize-icon">🎧</span>
              <span>{PRIZE}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="stats-row">
          <div className="stat">
            <span className="stat-val">{players.length}</span>
            <span className="stat-lbl">Players</span>
          </div>
          <div className="stat">
            <span className="stat-val">{totalMatches || '—'}</span>
            <span className="stat-lbl">Matches</span>
          </div>
          <div className="stat">
            <span className="stat-val" style={{ color: '#16a34a' }}>{players[0]?.wins ?? '—'}</span>
            <span className="stat-lbl">Top wins</span>
          </div>
          <div className="stat">
            <span className="stat-val" style={{ fontSize: '16px' }}>{players[0]?.name?.split(' ')[0] ?? '—'}</span>
            <span className="stat-lbl" style={{ marginTop: '2px', fontWeight: '600', color: '#3b82f6' }}>{players[0]?.roll ?? ''}</span>
            <span className="stat-lbl">Leader</span>
          </div>
        </div>

        {loading && (
          <div className="loading-wrap">
            <div className="spinner" />
            <span>Loading leaderboard...</span>
          </div>
        )}

        {error && (
          <div className="error-card">
            <span>⚠️</span> {error}
          </div>
        )}

        {!loading && !error && (
          <div className="board-card">
            <div className="board-head">
              <span className="bh-rank">Rank</span>
              <span className="bh-player">Player</span>
              <span className="bh-wins">Wins</span>
              <span className="bh-played">Played</span>
              <span className="bh-wr">Win rate</span>
            </div>
            {players.length === 0 ? (
              <div className="empty">No data yet — add results to the sheet!</div>
            ) : (
              players.map((p, i) => (
                <PlayerRow key={p.roll} player={p} rank={i + 1} maxWins={maxWins} isTop={i < 3} />
              ))
            )}
          </div>
        )}

        <div className="footer-row">
          <span className="live-dot" />
          <span className="footer-text">
            {lastUpdated
              ? `Updated ${lastUpdated.toLocaleTimeString()} · refreshing in ${countdown}s`
              : 'Connecting...'}
          </span>
          <button className="refresh-btn" onClick={fetchData}>Refresh now</button>
        </div>
      </main>
    </div>
  )
}