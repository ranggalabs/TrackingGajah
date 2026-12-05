import React, { useState, useEffect } from 'react';
import axios from 'axios';
import logoWayKambas from './assets/login/Logo_Taman_Nasional_Waykambas.png';
import { ElephantMap } from './components/ElephantMap';
import { UserManagement } from './components/UserManagement';
import { LoginPage, LoggedInUser } from './components/LoginPage';
import {
  ElephantGps,
  HistoryPoint,
  AnalyticsResponse,
  DailyAnalyticsSummary,
} from './types';
import {
  Home,
  Calendar,
  Bell,
  Settings,
  RefreshCw,
  Share2,
  Download,
  LogOut,
  MapPin,
  Radio,
  ShieldCheck,
  Clock,
  Activity,
  Navigation,
  Database,
  Server,
  Plus,
  Trash2,
  AlertTriangle,
  Compass,
  Play,
  Pause,
  RotateCcw,
  BarChart3,
  Route,
  Gauge,
  FileSpreadsheet,
  Users,
  Menu,
} from 'lucide-react';

function formatDurationMinutes(totalMinutes?: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '0 menit';
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}h`);
  if (hours > 0) parts.push(`${hours}j`);
  if (mins > 0) parts.push(`${mins}m`);
  return parts.join(' ');
}

function getCardinalDirection(deg?: number): string {
  if (deg === undefined || deg === null) return 'Utara';
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
  return dirs[Math.round(((deg %= 360) < 0 ? deg + 360 : deg) / 45) % 8];
}

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<LoggedInUser | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(true);

  // Sesi disimpan di cookie httpOnly, jadi tanyakan ke server siapa yang sedang login
  useEffect(() => {
    localStorage.removeItem('elephant_tracker_token'); // sisa versi lama
    localStorage.removeItem('elephant_tracker_user');
    axios
      .get('/v1/users/profile')
      .then((res) => setCurrentUser(res.data?.data ?? null))
      .catch(() => setCurrentUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  const [activeNav, setActiveNav] = useState<'home' | 'analytics' | 'history' | 'device' | 'users' | 'setting'>('home');
  const [elephants, setElephants] = useState<ElephantGps[]>([]);
  const [selectedElephant, setSelectedElephant] = useState<ElephantGps | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('2026-11-23');
  const [autoRefresh] = useState<boolean>(true); // data diperbarui otomatis tiap 10 detik
  const [menuOpen, setMenuOpen] = useState<boolean>(false); // sidebar di HP/tablet
  const [focusCoord, setFocusCoord] = useState<[number, number] | null>(null);

  // Route Playback Player State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackIdx, setPlaybackIdx] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2); // 1x, 2x, 5x, 10x

  // Status koneksi nyata
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Form tambah perangkat baru
  const [newName, setNewName] = useState<string>('');
  const [newPlatNo, setNewPlatNo] = useState<string>('');
  const [newImei, setNewImei] = useState<string>('');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const handleLoginSuccess = (user: LoggedInUser) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    void axios.post('/v1/users/logout').catch(() => undefined);
    setActiveNav('home');
    setCurrentUser(null);
    setElephants([]);
    setSelectedElephant(null);
    setHistory([]);
    setAnalytics(null);
    setBackendConnected(false);
  };

  const fetchData = async (selectedGuid?: string, dateFilter?: string) => {
    if (!currentUser) return;
    const activeDate = dateFilter !== undefined ? dateFilter : selectedDate;
    try {
      const res = await axios.get('/v1/gps/all/paginate?page=1&limit=20');
      const items: ElephantGps[] = res.data?.data?.items || [];

      setBackendConnected(true);
      setErrorBanner(null);
      setElephants(items);

      if (items.length > 0) {
        const targetGuid = selectedGuid || selectedElephant?.deviceGuid;
        const current =
          items.find((i) => i.deviceGuid === targetGuid) ||
          items.find((i) => i.gpsNumber === '355228044909404') ||
          items[0];
        setSelectedElephant(current);

        const [histRes, analyticsRes] = await Promise.all([
          axios.get(
            `/v1/histories/raw/${current.deviceGuid}?limit=20000&date=${activeDate}`
          ),
          axios.get(`/v1/histories/analytics/${current.deviceGuid}`),
        ]);

        const pts: HistoryPoint[] = Array.isArray(histRes.data?.data)
          ? histRes.data.data
          : [];
        setHistory(pts);

        const anData: AnalyticsResponse | null = analyticsRes.data?.data || null;
        setAnalytics(anData);

        // Jika tanggal yang dipilih tidak ada di daftar, pilih tanggal terbaru yang tersedia
        if (
          anData &&
          anData.availableDates.length > 0 &&
          activeDate !== 'all' &&
          !anData.availableDates.includes(activeDate)
        ) {
          const latestAvailable =
            anData.availableDates[anData.availableDates.length - 1];
          setSelectedDate(latestAvailable);
        }
      } else {
        setSelectedElephant(null);
        setHistory([]);
        setAnalytics(null);
      }
    } catch (err: any) {
      if (err.response?.status === 401) {
        handleLogout();
        return;
      }
      setBackendConnected(false);
      setErrorBanner('Koneksi ke server terputus.');
    }
  };

  // Jalankan Route Playback Animation
  useEffect(() => {
    if (!isPlaying || history.length <= 1) return;
    const intervalMs = Math.max(60, Math.round(500 / playbackSpeed));
    const timer = setInterval(() => {
      setPlaybackIdx((prev) => {
        if (prev + 1 >= history.length) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed, history.length]);

  const handleDateChange = (newDate: string) => {
    setIsPlaying(false);
    setPlaybackIdx(0);
    setSelectedDate(newDate);
    void fetchData(undefined, newDate);
  };

  const handleManualSync = async () => {
    if (!currentUser || syncing) return;
    setSyncing(true);
    try {
      await axios.post('/v1/gps/sync');
      await fetchData();
    } catch (err: any) {
      setBackendConnected(false);
      setErrorBanner(err.response?.data?.message || 'Gagal menyinkronkan data dari perangkat.');
    } finally {
      setSyncing(false);
    }
  };

  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState<boolean>(false);

  const handleBackup = async () => {
    setBackingUp(true);
    setBackupMsg(null);
    try {
      const res = await axios.post('/v1/gps/backup');
      setBackupMsg(`Cadangan tersimpan: ${res.data?.data?.total ?? 0} titik lokasi.`);
    } catch (err) {
      setBackupMsg((axios.isAxiosError(err) && err.response?.data?.message) || 'Gagal mencadangkan data.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setFormMsg(null);
    try {
      await axios.post(
        '/v1/gps',
        {
          name: newName.trim(),
          platNo: newPlatNo.trim(),
          gpsNumber: newImei.trim(),
          gpsType: 'hewan',
        }
      );
      setNewName('');
      setNewPlatNo('');
      setNewImei('');
      setFormMsg('Perangkat berhasil ditambahkan.');
      await fetchData();
    } catch (err: any) {
      setFormMsg(err.response?.data?.message || 'Gagal menambahkan perangkat.');
    }
  };

  const handleDeleteDevice = async (guid: string) => {
    if (!currentUser) return;
    try {
      await axios.delete(`/v1/gps/${guid}`);
      await fetchData();
    } catch (err: any) {
      setErrorBanner(err.response?.data?.message || 'Gagal menghapus perangkat.');
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    void fetchData();
    let interval: any;
    if (autoRefresh && !isPlaying) {
      interval = setInterval(() => void fetchData(), 10000);
    }
    return () => clearInterval(interval);
  }, [currentUser, autoRefresh, selectedDate, isPlaying]);

  if (checkingSession) {
    return <div className="h-full flex items-center justify-center text-sm text-slate-500">Memuat...</div>;
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Ringkasan analitik pada tanggal yang sedang dipilih (atau keseluruhan)
  const currentDaySummary: DailyAnalyticsSummary | null =
    analytics?.dailySummaries.find((d) => d.date === selectedDate) || null;

  const activeDistanceKm =
    selectedDate === 'all'
      ? analytics?.totalDistanceAllDaysKm ?? 0
      : currentDaySummary?.distanceKm ?? 0;

  const activeMaxSpeed =
    selectedDate === 'all'
      ? analytics?.maxSpeedAllDaysKmh ?? 0
      : currentDaySummary?.maxSpeedKmh ?? 0;

  const activeAvgSpeed =
    selectedDate === 'all'
      ? analytics && analytics.dailySummaries.length > 0
        ? Math.round(
            (analytics.dailySummaries.reduce((acc, s) => acc + s.avgMovingSpeedKmh, 0) /
              analytics.dailySummaries.length) *
              10,
          ) / 10
        : 0
      : currentDaySummary?.avgMovingSpeedKmh ?? 0;

  const activeGpsPercent =
    selectedDate === 'all'
      ? analytics?.gpsRatioPercent ?? 100
      : currentDaySummary && currentDaySummary.totalPoints > 0
        ? Math.round((currentDaySummary.gpsPoints / currentDaySummary.totalPoints) * 100)
        : 100;

  const activePlaybackPoint: HistoryPoint | null =
    history.length > 0 && playbackIdx < history.length ? history[playbackIdx] : null;

  const rawDeviceStatus = selectedElephant?.terminalInfo?.deviceStatus || 'Offline';
  const isDeviceOnline =
    backendConnected &&
    selectedElephant !== null &&
    (rawDeviceStatus === 'Move' ||
      rawDeviceStatus === 'Stop' ||
      selectedElephant.terminalInfo?.status === true);

  // Bangun grafik profil kecepatan (Speed vs Time) dari array history tanggal terpilih
  const buildSpeedProfilePath = (): { line: string; area: string } => {
    if (history.length < 2) {
      return { line: 'M 5 65 L 195 65', area: 'M 5 72 L 195 72 Z' };
    }
    const maxPts = 60;
    const stride = Math.max(1, Math.floor(history.length / maxPts));
    const sampled = history.filter((_, i) => i % stride === 0);
    const maxSpd = Math.max(10, ...sampled.map((p) => p.speed || 0));

    const coords = sampled.map((pt, idx) => {
      const x = 5 + (idx / Math.max(1, sampled.length - 1)) * 190;
      const y = 68 - ((pt.speed || 0) / maxSpd) * 56;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const line = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
      .join(' ');
    const area = `${line} L ${coords[coords.length - 1].x} 72 L ${coords[0].x} 72 Z`;
    return { line, area };
  };

  const speedChart = buildSpeedProfilePath();

  // Ekspor CSV Rekap Harian (Untuk Tabel Bab 4 Skripsi)
  const handleExportDailyCsv = () => {
    if (!analytics || analytics.dailySummaries.length === 0) return;
    const headers = [
      'Tanggal',
      'Jumlah Titik',
      'Jarak Tempuh (km)',
      'Kecepatan Rata-rata (km/jam)',
      'Kecepatan Maksimum (km/jam)',
      'Durasi Bergerak (menit)',
      'Durasi Diam (menit)',
      'Titik Sinyal Satelit',
      'Titik Sinyal Seluler',
      'Luas Area Jelajah (Hektar)',
      'Koordinat Awal',
      'Koordinat Akhir',
    ];
    const rows = analytics.dailySummaries.map((s) => [
      s.date,
      s.totalPoints,
      s.distanceKm,
      s.avgMovingSpeedKmh,
      s.maxSpeedKmh,
      s.movingDurationMinutes,
      s.idleDurationMinutes,
      s.gpsPoints,
      s.lbsPoints,
      s.areaHectares,
      `"${s.startCoord[0]}, ${s.startCoord[1]}"`,
      `"${s.endCoord[0]}, ${s.endCoord[1]}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rekap-analitik-harian-${selectedElephant?.platNo || 'gt02a'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Ekspor CSV Titik Koordinat pada Tanggal Terpilih
  const handleExportTrackCsv = () => {
    if (history.length === 0) return;
    const headers = [
      'No',
      'Waktu Fix GPS',
      'Latitude',
      'Longitude',
      'Kecepatan (km/jam)',
      'Arah Kompas (Derajat)',
      'Jarak Segmen Haversine (meter)',
      'Sumber Sinyal',
      'Status Berhenti',
    ];
    const rows = history.map((pt, idx) => [
      idx + 1,
      `"${new Date(pt.fixTime).toLocaleString('id-ID')}"`,
      pt.latitude,
      pt.longitude,
      pt.speed,
      pt.course,
      pt.distanceMeters ?? 0,
      pt.dataType === 2 ? 'Seluler' : 'Satelit',
      pt.isStop ? 'Diam' : 'Bergerak',
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rute-koordinat-${selectedDate}-${selectedElephant?.platNo || 'gt02a'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const navItems = [
    {
      id: 'home' as const,
      label: 'Peta Perjalanan',
      sub: `${history.length} Titik (${selectedDate === 'all' ? 'Semua Hari' : selectedDate})`,
      icon: Home,
    },
    {
      id: 'analytics' as const,
      label: 'Ringkasan Harian',
      sub: `${analytics?.totalDaysRecorded || 0} Hari • ${analytics?.totalDistanceAllDaysKm || 0} km`,
      icon: BarChart3,
    },
    {
      id: 'history' as const,
      label: 'Riwayat Lokasi',
      sub: 'Daftar & unduh data',
      icon: Calendar,
    },
    {
      id: 'device' as const,
      label: 'Kelola Perangkat',
      sub: `${elephants.length} Perangkat Terdaftar`,
      icon: Bell,
    },
    ...(currentUser.role === 'admin'
      ? [{ id: 'users' as const, label: 'Kelola Pengguna', sub: 'Akun & riwayat login', icon: Users }]
      : []),
    {
      id: 'setting' as const,
      label: 'Pengaturan',
      sub: 'Pembaruan data',
      icon: Settings,
    },
  ];

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden p-2 sm:p-4 lg:p-5 gap-5 select-none">
      {/* Latar gelap saat menu terbuka di HP/tablet */}
      {menuOpen && <div className="fixed inset-0 z-[1000] bg-slate-900/40 lg:hidden" onClick={() => setMenuOpen(false)} />}

      {/* =====================================================================
          BAGIAN KIRI: SIDEBAR DASHBOARD NEUMORPHIC
      ===================================================================== */}
      <aside className={`fixed inset-y-2 left-2 z-[1001] w-[85vw] max-w-80 transition-transform lg:static lg:z-auto lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-[110%]'} lg:w-72 xl:w-80 shrink-0 neu-card rounded-[34px] p-5 flex flex-col justify-between overflow-y-auto`}>
        <div className="space-y-3">
          {/* Brand Logo & Title */}
          <div className="flex items-center gap-3.5 px-2 pt-1">
            <img
              src={logoWayKambas}
              alt="Logo Taman Nasional Way Kambas"
              className="w-16 h-auto shrink-0"
            />
            <div className="overflow-hidden">
              <h1 className="text-base font-bold text-slate-700 tracking-tight leading-tight">
                Kawal Tanggap Gajah
              </h1>
            </div>
          </div>

          {/* Filter Pilih Tanggal Perjalanan (Langsung Memperbarui Peta & Grafik) */}
          <div className="neu-inset-circle rounded-[24px] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-blue-600">
              <span className="flex items-center gap-1.5">
                <Route className="w-3.5 h-3.5" />
                Pilih Tanggal
              </span>
              <span>{history.length} Titik Lokasi</span>
            </div>
            <select
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full neu-card rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all" className="text-slate-800">
                Semua Tanggal ({analytics?.totalPointsAllDays || 0} Titik)
              </option>
              {(analytics?.dailySummaries || [])
                .slice()
                .reverse()
                .map((d) => (
                  <option key={d.date} value={d.date} className="text-slate-800">
                    {d.date} ({d.totalPoints} Titik • {d.distanceKm} km)
                  </option>
                ))}
            </select>
          </div>

          {/* Navigation Menu List */}
          <div className="space-y-1">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Menu Utama
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveNav(item.id);
                    setMenuOpen(false);
                  }}
                  className={`w-full rounded-[22px] p-1.5 flex items-center gap-3 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'neu-glow-card scale-[1.02]'
                      : 'hover:bg-white/50 text-slate-500'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-all ${
                      isActive
                        ? 'blue-grad blue-grad-shadow text-white'
                        : 'border border-slate-300/80 text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="overflow-hidden">
                    <div
                      className={`text-xs font-medium truncate ${
                        isActive
                          ? 'text-blue-600 font-semibold'
                          : 'text-slate-600'
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="text-[10px] text-slate-400 font-light truncate">
                      {item.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Unit Collar Card in Sidebar */}
          <div className="neu-inset-circle rounded-[24px] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">
                Perangkat Pelacak
              </span>
              {!backendConnected ? (
                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-red-500">
                  <span className="w-2 h-2 rounded-full bg-red-500"></span>
                  Server Tidak Aktif
                </span>
              ) : isDeviceOnline ? (
                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  {rawDeviceStatus === 'Move' ? 'Bergerak' : 'Diam (Online)'}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-500">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  Offline
                </span>
              )}
            </div>

            {selectedElephant && (
              <div className="text-[11px] space-y-0.5">
                <div className="font-semibold text-slate-700 truncate">
                  {selectedElephant.name}
                </div>
                <div className="text-slate-400 font-mono">
                  ID: {selectedElephant.platNo} • IMEI: {selectedElephant.gpsNumber}
                </div>
                <div className="text-slate-400">
                  Total Jarak Tempuh:{' '}
                  <strong className="text-blue-600">
                    {analytics?.totalDistanceAllDaysKm ?? selectedElephant.odoMeter ?? 0} km
                  </strong>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={handleManualSync}
                disabled={syncing || !backendConnected}
                className="neu-card rounded-xl py-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-600 hover:text-blue-600 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Memperbarui...' : 'Perbarui Data'}</span>
              </button>
              <button
                onClick={handleExportDailyCsv}
                disabled={!analytics}
                className="neu-card rounded-xl py-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-600 hover:text-blue-600 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                <span>Unduh Rekap</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Sidebar: Logged-in User & Logout Button */}
        <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl blue-grad flex items-center justify-center text-white font-semibold text-xs shrink-0">
              {currentUser?.name?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-semibold text-slate-700 truncate">
                {currentUser?.name}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {currentUser?.email}
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Keluar dari Dashboard"
            className="w-10 h-10 rounded-xl neu-card flex items-center justify-center text-slate-500 hover:text-red-500 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* =====================================================================
          BAGIAN TENGAH / UTAMA: KONTEN DASHBOARD, PETA RUTE, & ANALITIK
      ===================================================================== */}
      <main className="flex-1 min-w-0 flex flex-col gap-4 overflow-y-auto overflow-x-hidden pr-1">
        {errorBanner && (
          <div className="neu-card rounded-2xl px-5 py-3 border border-red-300 bg-red-50/80 text-red-600 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <button
              onClick={() => void fetchData()}
              className="px-3 py-1 rounded-lg bg-red-600 text-white font-medium cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* 1. TOP HEADER BAR */}
        <header className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Buka menu"
            className="lg:hidden neu-card rounded-xl w-11 h-11 flex items-center justify-center text-slate-600 shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-xs text-slate-400 font-light">
              Pemantauan Perjalanan Gajah •{' '}
              {selectedDate === 'all' ? `Seluruh Riwayat (${analytics?.totalDaysRecorded || 0} Hari)` : `Tanggal ${selectedDate}`}
            </div>
            <h2 className="text-xl font-semibold text-slate-700">
              {navItems.find((n) => n.id === activeNav)?.label}
            </h2>
          </div>
        </header>

        {/* 2. TOP ANALYTICS WIDGETS ROW (100% Data Olahan Haversine, Kecepatan, & Kualitas Sinyal) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-4 shrink-0">
          {/* Card A: Jarak Tempuh Haversine & Area Jelajah (4 cols) */}
          <div className="xl:col-span-4 neu-card rounded-[28px] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  JARAK TEMPUH
                </div>
                <div className="text-2xl font-bold text-slate-800 mt-0.5">
                  {activeDistanceKm}{' '}
                  <span className="text-xs font-normal text-slate-400">km</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400">Luas Wilayah Jelajah</div>
                <div className="text-sm font-semibold text-blue-600">
                  {currentDaySummary ? `${currentDaySummary.areaHectares} Ha` : `${analytics?.totalDaysRecorded || 0} Hari`}
                </div>
              </div>
            </div>

            {/* Progress Bar Rasio Titik Bergerak vs Berhenti */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-slate-400">
                  Waktu Bergerak: {currentDaySummary?.movingDurationMinutes ?? 0} menit •{' '}
                  {history.length} Titik
                </span>
                <span className="font-semibold text-slate-700">
                  Tertinggi {activeMaxSpeed} km/jam
                </span>
              </div>
              <div className="h-2.5 bg-slate-200/80 rounded-full relative flex items-center">
                <div
                  className="h-full rounded-full blue-grad transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(12, Math.round((activeDistanceKm / 35) * 100)))}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>

          {/* Card B: Concentric Circular Gauge (Rasio Sinyal Satelit GPS vs LBS BTS) (4 cols) */}
          <div className="xl:col-span-4 neu-card rounded-[28px] px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                KECEPATAN &amp; SINYAL
              </div>
              <div className="text-lg font-bold text-slate-800">
                Rata-rata: {activeAvgSpeed}{' '}
                <span className="text-xs font-normal text-slate-400">km/jam</span>
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                <span>Sinyal satelit: {currentDaySummary?.gpsPoints ?? history.length} titik</span>
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Sinyal seluler: {currentDaySummary?.lbsPoints ?? 0} titik</span>
              </div>
            </div>

            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <defs>
                  <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#1ea7fd" />
                    <stop offset="100%" stopColor="#321fdb" />
                  </linearGradient>
                </defs>
                <circle
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="8"
                  strokeDasharray="190 280"
                  strokeLinecap="round"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#lineGrad)"
                  strokeWidth="8"
                  strokeDasharray={`${(activeGpsPercent / 100) * 240} 330`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="w-14 h-14 rounded-full neu-inset-circle flex flex-col items-center justify-center">
                <span className="text-xs font-semibold text-slate-700">
                  {activeGpsPercent}%
                </span>
                <span className="text-[8px] text-slate-400">Satelit</span>
              </div>
            </div>
          </div>

          {/* Card C: Grafik Profil Kecepatan (Speed vs Time Area Chart) (4 cols) */}
          <div className="sm:col-span-2 xl:col-span-4 neu-card rounded-[28px] px-5 py-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-700">
                  Grafik Kecepatan ({selectedDate === 'all' ? 'Semua' : selectedDate})
                </div>
                <div className="text-[10px] text-slate-400">
                  Tertinggi: {activeMaxSpeed} km/jam
                </div>
              </div>
              <button
                onClick={handleExportTrackCsv}
                className="px-2.5 py-1 rounded-lg blue-grad text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Unduh Rute</span>
              </button>
            </div>

            <svg viewBox="0 0 200 74" className="w-full h-14 overflow-visible mt-1">
              <defs>
                <linearGradient id="mountGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1ea7fd" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#2b2eff" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              <path d={speedChart.area} fill="url(#mountGrad)" />
              <path
                d={speedChart.line}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* 3. CENTER MAIN WORKSPACE: PETA RUTE + ROUTE PLAYBACK PLAYER + PANEL ANALITIK */}
        <div className="shrink-0 xl:shrink xl:flex-1 xl:min-h-[380px] flex flex-col xl:flex-row gap-4 xl:gap-5">
          {/* Peta Live Tracking & Riwayat Rute */}
          <div
            className={`neu-glow-card rounded-[34px] p-2 sm:p-3 flex flex-col gap-2.5 relative transition-all h-[75dvh] min-h-[440px] shrink-0 xl:shrink xl:h-auto xl:min-h-0 ${
              activeNav === 'home' ? 'w-full' : 'w-full xl:w-7/12'
            }`}
          >
            {/* Floating Overlay Info on Top-Right of Map */}
            <div className={`absolute ${activeNav === 'home' ? 'top-[68px] md:top-6' : 'top-[68px]'} right-4 sm:right-6 max-w-[calc(100%-5rem)] z-[400] neu-card rounded-2xl px-4 py-2 flex items-center gap-3 pointer-events-auto`}>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isPlaying
                    ? 'bg-amber-500 animate-ping'
                    : isDeviceOnline
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-blue-500'
                }`}
              ></span>
              <div className="text-xs">
                <span className="font-semibold text-slate-700">
                  {activePlaybackPoint
                    ? `Putar ulang: pukul ${new Date(activePlaybackPoint.fixTime).toLocaleTimeString('id-ID')} • ${activePlaybackPoint.speed} km/jam`
                    : `${selectedDate === 'all' ? 'Semua tanggal' : selectedDate}: ${history.length} titik (${activeDistanceKm} km)`}
                </span>
              </div>
            </div>

            {/* Map Canvas */}
            <div className="flex-1 w-full rounded-[24px] overflow-hidden">
              <ElephantMap
                elephant={selectedElephant}
                history={history}
                focusCoord={focusCoord}
                playbackPoint={activePlaybackPoint}
                selectedDate={selectedDate}
              />
            </div>

            {/* Interactive Route Playback Control Bar (Di Bawah Peta) */}
            {history.length > 1 && (
              <div className="neu-card rounded-[20px] px-4 py-2.5 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="px-3.5 py-1.5 rounded-xl blue-grad text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Jeda' : 'Putar Perjalanan'}</span>
                </button>

                <button
                  onClick={() => {
                    setIsPlaying(false);
                    setPlaybackIdx(0);
                  }}
                  title="Ulang dari Titik Awal"
                  className="p-1.5 rounded-xl neu-inset-circle text-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                {/* Scrubber Slider Waktu Perjalanan */}
                <div className="flex-1 flex items-center gap-3 min-w-[180px]">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, history.length - 1)}
                    value={playbackIdx}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setPlaybackIdx(Number(e.target.value));
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono text-slate-600 whitespace-nowrap">
                    Titik {playbackIdx + 1}/{history.length}
                  </span>
                </div>

                {/* Pilihan Kecepatan Putar */}
                <div className="flex items-center gap-1">
                  {[1, 2, 5, 10].map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setPlaybackSpeed(spd)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                        playbackSpeed === spd
                          ? 'blue-grad text-white'
                          : 'neu-inset-circle text-slate-500'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Panel Samping Kontekstual: Analitik Olahan Harian / Tabel Log / Perangkat / Setting */}
          {activeNav !== 'home' && (
            <div className="w-full xl:w-5/12 shrink-0 xl:shrink neu-card rounded-[34px] p-4 sm:p-5 flex flex-col xl:overflow-y-auto">
              {/* TAB ANALITIK OLAHAN HARIAN (Perbandingan 8 Hari Perjalanan) */}
              {activeNav === 'analytics' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-slate-700">
                        Ringkasan Perjalanan Harian
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Klik tanggal untuk melihat rutenya di peta
                      </p>
                    </div>
                    <button
                      onClick={handleExportDailyCsv}
                      className="px-3 py-1.5 rounded-xl blue-grad text-white text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Unduh Data Perjalanan</span>
                    </button>
                  </div>

                  {/* Grafik Batang Perbandingan Jarak Tempuh Harian */}
                  <div className="neu-inset-circle rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Perbandingan Jarak Tempuh per Hari
                    </div>
                    <div className="space-y-2">
                      {(analytics?.dailySummaries || []).map((day) => {
                        const maxDist = Math.max(
                          1,
                          ...(analytics?.dailySummaries.map((d) => d.distanceKm) || [1]),
                        );
                        const barWidth = Math.max(8, Math.round((day.distanceKm / maxDist) * 100));
                        const isSelected = selectedDate === day.date;
                        return (
                          <div
                            key={day.date}
                            onClick={() => handleDateChange(day.date)}
                            className={`p-2 rounded-xl cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-blue-500/10 border border-blue-500/40'
                                : 'hover:bg-white/40'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="font-mono font-semibold text-slate-700">
                                {day.date} ({day.totalPoints} titik)
                              </span>
                              <span className="font-mono text-blue-600 font-semibold">
                                {day.distanceKm} km • Tertinggi {day.maxSpeedKmh} km/jam
                              </span>
                            </div>
                            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full blue-grad"
                                style={{ width: `${barWidth}%` }}
                              ></div>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                              <span>
                                Bergerak: {day.movingDurationMinutes} menit • Luas: {day.areaHectares} Ha
                              </span>
                              <span>
                                Satelit: {day.gpsPoints} | Seluler: {day.lbsPoints}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB TABEL LOG KOORDINAT */}
              {activeNav === 'history' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-slate-700">
                        Riwayat Lokasi ({selectedDate === 'all' ? 'Semua' : selectedDate}: {history.length} Titik)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Klik baris untuk melihat posisinya di peta
                      </p>
                    </div>
                    <button
                      onClick={handleExportTrackCsv}
                      disabled={history.length === 0}
                      className="px-3 py-1.5 rounded-xl blue-grad text-white text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Data Lokasi</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {history.map((pt, i) => (
                      <button
                        key={pt._id || i}
                        onClick={() => {
                          setPlaybackIdx(i);
                          setFocusCoord([pt.latitude, pt.longitude]);
                        }}
                        className="w-full text-left neu-inset-circle rounded-2xl p-2.5 flex items-center justify-between text-xs hover:border hover:border-blue-500 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg blue-grad text-white font-mono text-[10px] flex items-center justify-center shrink-0">
                            {i + 1}
                          </span>
                          <div>
                            <div className="font-mono font-semibold text-slate-700">
                              {pt.latitude.toFixed(6)}, {pt.longitude.toFixed(6)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(pt.fixTime).toLocaleString('id-ID')} • +
                              {pt.distanceMeters ?? 0}m
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-lg blue-grad text-white font-mono text-[10px]">
                            {pt.speed} km/jam
                          </span>
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            {pt.dataType === 2 ? 'Sinyal seluler' : 'Sinyal satelit'} • {pt.course}°
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB MANAJEMEN PERANGKAT */}
              {activeNav === 'device' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-700">
                      Daftar Perangkat ({elephants.length})
                    </h3>
                    <div className="mt-2.5 space-y-2">
                      {elephants.map((el) => (
                        <div
                          key={el.deviceGuid}
                          className="neu-inset-circle rounded-2xl p-3 flex items-center justify-between text-xs"
                        >
                          <div
                            onClick={() => void fetchData(el.deviceGuid)}
                            className="cursor-pointer flex-1"
                          >
                            <div className="font-semibold text-slate-700">
                              {el.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              ID: {el.platNo} • IMEI: {el.gpsNumber}
                            </div>
                          </div>
                          {elephants.length > 1 && (
                            <button
                              onClick={() => void handleDeleteDevice(el.deviceGuid)}
                              title="Hapus Perangkat"
                              className="p-2 text-red-500 hover:bg-red-500/10 rounded-xl cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddDevice}
                    className="space-y-3 pt-3 border-t border-slate-200"
                  >
                    <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span>Tambah Perangkat GT02A</span>
                    </div>
                    {formMsg && (
                      <div className="text-[11px] text-blue-600">{formMsg}</div>
                    )}
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Nama Gajah (misal: Gajah Sumatera - Bona)"
                      className="w-full neu-inset-circle rounded-xl px-3.5 py-2 text-xs text-slate-700 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newPlatNo}
                        onChange={(e) => setNewPlatNo(e.target.value)}
                        placeholder="Nomor Kalung"
                        className="w-full neu-inset-circle rounded-xl px-3.5 py-2 text-xs text-slate-700 focus:outline-none font-mono"
                      />
                      <input
                        type="text"
                        required
                        value={newImei}
                        onChange={(e) => setNewImei(e.target.value)}
                        placeholder="Nomor IMEI (15 digit)"
                        className="w-full neu-inset-circle rounded-xl px-3.5 py-2 text-xs text-slate-700 focus:outline-none font-mono"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl blue-grad text-white text-xs font-medium cursor-pointer"
                    >
                      Simpan Perangkat
                    </button>
                  </form>
                </div>
              )}

              {/* TAB PENGATURAN SISTEM */}
              {activeNav === 'users' && <UserManagement currentUserGuid={currentUser.guid} />}

              {activeNav === 'setting' && (
                <div className="space-y-4">
                  <h3 className="text-base font-semibold text-slate-700">
                    Pembaruan Data
                  </h3>
                  <div className="space-y-3 text-xs">
                    {currentUser.role === 'admin' && (
                      <div className="neu-inset-circle rounded-2xl p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-700">Cadangkan Riwayat Lokasi</div>
                          <div className="text-[11px] text-slate-400">
                            {backupMsg ?? 'Otomatis setiap pukul 23.00 WIB. Bisa juga dicadangkan sekarang.'}
                          </div>
                        </div>
                        <button
                          onClick={() => void handleBackup()}
                          disabled={backingUp}
                          className="px-4 py-2 rounded-xl blue-grad text-white font-medium cursor-pointer disabled:opacity-50"
                        >
                          {backingUp ? 'Menyimpan...' : 'Cadangkan'}
                        </button>
                      </div>
                    )}

                    <div className="neu-inset-circle rounded-2xl p-4 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-700">
                          Muat Ulang Riwayat Perjalanan
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Riwayat tersimpan akan diganti dengan data dari server perangkat
                        </div>
                      </div>
                      <button
                        onClick={handleManualSync}
                        disabled={syncing || !backendConnected}
                        className="px-4 py-2 rounded-xl blue-grad text-white font-medium cursor-pointer disabled:opacity-50"
                      >
                        {syncing ? 'Memuat...' : 'Muat Ulang'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
