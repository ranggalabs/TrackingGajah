import React, { useEffect, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import { ElephantGps, HistoryPoint } from '../types';

// Pin Posisi Aktif / Akhir (🐘 Electric Blue Gradient)
const elephantIcon = L.divIcon({
  html: `<div style="background: linear-gradient(135deg, #1ea7fd 0%, #2b2eff 100%); border: 3px solid #FFFFFF; border-radius: 50%; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 18px rgba(37, 99, 235, 0.55); font-size: 20px;">🐘</div>`,
  className: 'custom-elephant-pin',
  iconSize: [42, 42],
  iconAnchor: [21, 21],
  popupAnchor: [0, -21],
});

// Pin Titik Keberangkatan Awal (Start - Hijau)
const startIcon = L.divIcon({
  html: `<div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: 2.5px solid #FFFFFF; border-radius: 50%; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.5); color: #fff; font-weight: 700; font-size: 12px;">S</div>`,
  className: 'custom-start-pin',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -15],
});

// Pin Animasi Playback (Ketika memutar ulang rute perjalanan)
const playbackIcon = L.divIcon({
  html: `<div style="background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%); border: 3px solid #FFFFFF; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 18px rgba(234, 88, 12, 0.65); font-size: 19px;">🐘</div>`,
  className: 'custom-playback-pin',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  popupAnchor: [0, -20],
});

interface ElephantMapProps {
  elephant: ElephantGps | null;
  history: HistoryPoint[];
  focusCoord?: [number, number] | null;
  playbackPoint?: HistoryPoint | null;
  selectedDate?: string;
}

const MapController: React.FC<{
  focusCoord: [number, number] | null;
  playbackPoint: HistoryPoint | null;
  history: HistoryPoint[];
  selectedDate?: string;
}> = ({ focusCoord, playbackPoint, history, selectedDate }) => {
  const map = useMap();

  useEffect(() => {
    if (focusCoord && focusCoord[0] !== 0 && focusCoord[1] !== 0) {
      map.setView(focusCoord, Math.max(map.getZoom(), 16));
    }
  }, [focusCoord, map]);

  useEffect(() => {
    if (playbackPoint && playbackPoint.latitude !== 0 && playbackPoint.longitude !== 0) {
      map.panTo([playbackPoint.latitude, playbackPoint.longitude]);
    }
  }, [playbackPoint, map]);

  useEffect(() => {
    const validPts = history.filter((p) => p.latitude !== 0 && p.longitude !== 0);
    if (validPts.length > 1) {
      const bounds = L.latLngBounds(validPts.map((p) => [p.latitude, p.longitude]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    } else if (validPts.length === 1) {
      map.setView([validPts[0].latitude, validPts[0].longitude], 15);
    }
  }, [selectedDate, history.length, map]);

  return null;
};

// Warna garis rute per hari; berulang kalau harinya lebih banyak daripada warnanya
const DAY_COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#9333ea', '#ea580c',
  '#0891b2', '#db2777', '#854d0e', '#4f46e5', '#111827',
];

// Tanggal lokal YYYY-MM-DD, sama seperti pengelompokan harian di backend
const toDateKey = (value: string | Date): string => {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Pilihan tampilan peta dasar. Atribusi wajib ditampilkan sesuai syarat penyedia peta
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const esriTile = (service: string) => `${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}`;
// nativeZoom: perbesaran tertinggi yang disediakan penyedia; di atas itu gambarnya diperbesar saja
const BASEMAPS = {
  standar: {
    label: 'Standar',
    urls: ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    nativeZoom: 19,
  },
  polos: {
    label: 'Polos',
    urls: [esriTile('Canvas/World_Light_Gray_Base'), esriTile('Canvas/World_Light_Gray_Reference')],
    attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors',
    nativeZoom: 16,
  },
  seimbang: {
    label: 'Seimbang',
    urls: [esriTile('World_Topo_Map')],
    attribution: 'Tiles &copy; Esri, HERE, Garmin, FAO, NOAA, USGS, OpenStreetMap contributors',
    nativeZoom: 19,
  },
  satelit: {
    label: 'Satelit',
    urls: [esriTile('World_Imagery')],
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics, GIS User Community',
    nativeZoom: 18,
  },
};
type BasemapKey = keyof typeof BASEMAPS;
const BASEMAP_STORAGE_KEY = 'elephant_tracker_basemap';

export const ElephantMap: React.FC<ElephantMapProps> = ({
  elephant,
  history,
  focusCoord = null,
  playbackPoint = null,
  selectedDate = 'all',
}) => {
  const [basemap, setBasemap] = useState<BasemapKey>(() => {
    const saved = localStorage.getItem(BASEMAP_STORAGE_KEY);
    return saved && saved in BASEMAPS ? (saved as BasemapKey) : 'polos';
  });
  const [showLegend, setShowLegend] = useState<boolean>(false); // keterangan di layar kecil
  const chooseBasemap = (key: BasemapKey) => {
    localStorage.setItem(BASEMAP_STORAGE_KEY, key);
    setBasemap(key);
  };

  const validHistory = history.filter((pt) => pt.latitude !== 0 && pt.longitude !== 0);
  const hasValidElephantCoord =
    elephant && elephant.latitude !== 0 && elephant.longitude !== 0;

  const defaultCenter: [number, number] = hasValidElephantCoord
    ? [elephant!.latitude, elephant!.longitude]
    : validHistory.length > 0
      ? [
          validHistory[validHistory.length - 1].latitude,
          validHistory[validHistory.length - 1].longitude,
        ]
      : [-6.946412, 107.654245];

  // Satu garis per hari, supaya antar hari tidak tersambung dan warnanya bisa dibedakan
  const dayCoords = new Map<string, [number, number][]>();
  validHistory.forEach((pt) => {
    const key = toDateKey(pt.fixTime);
    const coords = dayCoords.get(key) ?? [];
    coords.push([pt.latitude, pt.longitude]);
    dayCoords.set(key, coords);
  });
  const dayRoutes = Array.from(dayCoords, ([date, coords], i) => ({
    date,
    coords,
    color: DAY_COLORS[i % DAY_COLORS.length],
  }));
  const colorByDate = new Map(dayRoutes.map((r) => [r.date, r.color]));

  const startPoint = validHistory.length > 0 ? validHistory[0] : null;
  const endPoint =
    validHistory.length > 0 ? validHistory[validHistory.length - 1] : null;

  // Sampling waypoints sepanjang rute agar peta tetap ringan namun informatif
  const stepStride = Math.max(1, Math.floor(validHistory.length / 40));
  const sampledWaypoints = validHistory.filter((_, idx) => idx % stepStride === 0);

  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={defaultCenter}
        zoom={14}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        {BASEMAPS[basemap].urls.map((url) => (
          <TileLayer
            key={url}
            url={url}
            attribution={BASEMAPS[basemap].attribution}
            maxNativeZoom={BASEMAPS[basemap].nativeZoom}
            maxZoom={19}
          />
        ))}

        {/* Garis Jejak Perjalanan, satu warna per hari */}
        {dayRoutes
          .filter((route) => route.coords.length > 1)
          .map((route) => (
            <Polyline
              key={route.date}
              positions={route.coords}
              pathOptions={{ color: route.color, weight: 4, opacity: 0.9 }}
            />
          ))}

        {/* Titik sepanjang rute: warna mengikuti hari, titik lebih besar = kecepatan tinggi */}
        {sampledWaypoints.map((pt, idx) => (
          <CircleMarker
            key={pt._id || idx}
            center={[pt.latitude, pt.longitude]}
            radius={pt.speed > 25 ? 5 : 3.5}
            pathOptions={{
              color: '#ffffff',
              weight: 1.5,
              fillColor: colorByDate.get(toDateKey(pt.fixTime)),
              fillOpacity: 0.9,
            }}
          >
            <Popup className="text-slate-800 font-sans">
              <div className="text-xs space-y-1">
                <div className="font-bold text-blue-600">
                  Titik Rute #{idx * stepStride + 1}
                </div>
                <div>
                  <strong>Waktu:</strong> {new Date(pt.fixTime).toLocaleString('id-ID')}
                </div>
                <div>
                  <strong>Kecepatan:</strong> {pt.speed} km/jam ({pt.course}°)
                </div>
                <div>
                  <strong>Sinyal:</strong>{' '}
                  {pt.dataType === 2 ? 'Seluler' : 'Satelit'}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {pt.latitude.toFixed(6)}, {pt.longitude.toFixed(6)}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Marker Titik Awal Keberangkatan (Start Pin - S) */}
        {startPoint && (
          <Marker
            position={[startPoint.latitude, startPoint.longitude]}
            icon={startIcon}
          >
            <Popup className="text-slate-800 font-sans">
              <div className="text-xs space-y-1">
                <div className="font-bold text-emerald-600">
                  Awal Perjalanan
                </div>
                <div>
                  <strong>Waktu Mulai:</strong>{' '}
                  {new Date(startPoint.fixTime).toLocaleString('id-ID')}
                </div>
                <div>
                  <strong>Kecepatan Awal:</strong> {startPoint.speed} km/jam
                </div>
                <div className="font-mono text-[11px]">
                  {startPoint.latitude.toFixed(6)}, {startPoint.longitude.toFixed(6)}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Marker Posisi Akhir / Posisi Alat Saat Ini */}
        {(endPoint || hasValidElephantCoord) && (
          <Marker
            position={
              endPoint
                ? [endPoint.latitude, endPoint.longitude]
                : [elephant!.latitude, elephant!.longitude]
            }
            icon={elephantIcon}
          >
            <Popup className="text-slate-800 font-sans">
              <div className="p-1 text-xs space-y-1">
                <h3 className="font-bold text-sm text-blue-600">
                  🐘 {elephant?.name || 'Gajah'}
                </h3>
                <div className="font-semibold">Lokasi terakhir yang tercatat</div>
                <div>
                  <strong>Waktu:</strong>{' '}
                  {endPoint
                    ? new Date(endPoint.fixTime).toLocaleString('id-ID')
                    : elephant?.lastFixTime
                      ? new Date(elephant.lastFixTime).toLocaleString('id-ID')
                      : '-'}
                </div>
                <div>
                  <strong>Kecepatan:</strong>{' '}
                  {endPoint ? endPoint.speed : elephant?.speed ?? 0} km/jam
                </div>
                <div className="font-mono text-[11px]">
                  {endPoint
                    ? `${endPoint.latitude.toFixed(6)}, ${endPoint.longitude.toFixed(6)}`
                    : `${elephant!.latitude.toFixed(6)}, ${elephant!.longitude.toFixed(6)}`}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Marker Animasi Playback Saat Pengguna Memutar Ulang Perjalanan */}
        {playbackPoint && (
          <Marker
            position={[playbackPoint.latitude, playbackPoint.longitude]}
            icon={playbackIcon}
          >
            <Popup className="text-slate-800 font-sans">
              <div className="text-xs space-y-1">
                <div className="font-bold text-orange-600">Sedang Diputar Ulang</div>
                <div>
                  <strong>Waktu:</strong>{' '}
                  {new Date(playbackPoint.fixTime).toLocaleString('id-ID')}
                </div>
                <div>
                  <strong>Kecepatan:</strong> {playbackPoint.speed} km/jam
                </div>
                <div>
                  <strong>Arah:</strong> {playbackPoint.course}°
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        <MapController
          focusCoord={focusCoord}
          playbackPoint={playbackPoint}
          history={validHistory}
          selectedDate={selectedDate}
        />
      </MapContainer>

      {/* Tombol pilihan tampilan peta */}
      <div className="absolute top-3 left-12 sm:left-14 z-[400] flex gap-0.5 sm:gap-1 rounded-xl bg-white/95 p-1 shadow-md">
        {(Object.keys(BASEMAPS) as BasemapKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => chooseBasemap(key)}
            aria-pressed={basemap === key}
            className={`px-1.5 sm:px-2.5 py-1.5 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-medium cursor-pointer ${
              basemap === key ? 'blue-grad text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {BASEMAPS[key].label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setShowLegend(!showLegend)}
        aria-pressed={showLegend}
        className="md:hidden absolute bottom-3 left-3 z-[400] rounded-lg bg-white/95 px-3 py-1.5 shadow-md text-[11px] font-medium text-slate-600 cursor-pointer"
      >
        {showLegend ? 'Tutup keterangan' : 'Keterangan'}
      </button>

      {/* Arti ikon di peta */}
      <div className={`${showLegend ? 'block' : 'hidden'} md:block absolute bottom-12 md:bottom-7 right-3 z-[400] max-w-[60%] md:max-w-none rounded-xl bg-white/95 px-3 py-2 shadow-md text-[11px] text-slate-600 space-y-1`}>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-blue-600" />
          <span>Gajah biru: lokasi terakhir</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-orange-500" />
          <span>Gajah oranye: putar ulang perjalanan</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500" />
          <span>Huruf S: awal perjalanan</span>
        </div>
      </div>

      {/* Keterangan warna, muncul saat lebih dari satu hari ditampilkan */}
      {dayRoutes.length > 1 && (
        <div className={`${showLegend ? 'block' : 'hidden'} md:block absolute bottom-12 md:bottom-3 left-3 z-[400] max-h-[45%] md:max-h-[60%] overflow-y-auto rounded-xl bg-white/95 px-3 py-2 shadow-md text-[11px] text-slate-600 space-y-1`}>
          {dayRoutes.map((route) => (
            <div key={route.date} className="flex items-center gap-2">
              <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: route.color }} />
              <span className="font-mono">{route.date}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
