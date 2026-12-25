import { useEffect, useMemo, useState } from 'react';
import { Controls } from '@/components/Controls';
import { Mark } from '@/components/Mark';
import { Scene } from '@/components/Scene';
import { DestinationCard } from '@/components/DestinationCard';
import { Footer } from '@/components/Footer';
import { DestinationList, PanelTabs, type Tab } from '@/components/DestinationList';
import { MapDashboard, type MapMetric } from '@/components/MapDashboard';
import { Methodology } from '@/components/Methodology';
import { RoutePrefs } from '@/components/RoutePrefs';
import { VerdictCard } from '@/components/VerdictCard';
import { WeightSliders } from '@/components/WeightSliders';
import { DEFAULT_LANG, getDict, type Lang } from '@/i18n';
import { DEFAULT_PESOS, DEFAULT_RUTA_PREF } from '@/lib/core/prefs';
import type { ScoredItem } from '@/lib/core/result';
import type { Base, Modo, Pesos, Playa, RutaPref, Ruta, UserPrefs } from '@/lib/core/types';
import { withBase } from '@/lib/data/base-url';
import { loadAppData, type AppData } from '@/lib/data/load';
import type { GeoPlace } from '@/lib/data/geocode';
import { fetchCustomTravel, type TravelPoint } from '@/lib/data/travel';
import { plan } from '@/lib/planner';
import { pickForecast } from '@/lib/ui/format';
import { sceneSky } from '@/lib/ui/scene';
import { effectiveTab } from '@/lib/ui/tab';
import { CUSTOM_BASE_ID, readUrlState, writeUrlState } from '@/lib/ui/url-state';

function idOf(it: ScoredItem): string {
  return it.kind === 'playa' ? it.playa.id : it.ruta.id;
}

// Ancho desde el que la barra de controles va siempre abierta (ver `.controls-fold`).
const WIDE = '(min-width: 861px)';

// Recorte de destinos mostrados en mapa/lista (el veredicto usa el ranking completo).
const TOP = 40;

export default function Dashboard({ lang: initialLang = DEFAULT_LANG }: { lang?: Lang }) {
  const initial = useMemo(
    () => readUrlState(typeof window !== 'undefined' ? window.location.search : '', 'santiago'),
    [],
  );

  const [data, setData] = useState<AppData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // El idioma lo fija la ruta (/ = es, /gl/ = gl); el toggle navega a la otra ruta.
  const lang = initialLang;
  const [baseId, setBaseId] = useState(initial.baseId);
  const [customBase, setCustomBase] = useState<GeoPlace | null>(
    initial.baseId === CUSTOM_BASE_ID &&
      initial.baseLat !== undefined &&
      initial.baseLon !== undefined
      ? { nombre: initial.baseName ?? 'Base libre', lat: initial.baseLat, lon: initial.baseLon }
      : null,
  );

  function pickCustomBase(p: GeoPlace) {
    setCustomBase(p);
    setBaseId(CUSTOM_BASE_ID);
  }
  // Cambiar de idioma navega a la ruta espejo, conservando el estado (va en la query).
  function switchLang(next: Lang) {
    if (next === lang) return;
    window.location.assign(withBase(next === 'gl' ? '/gl/' : '/') + window.location.search);
  }
  const [modo, setModo] = useState<Modo>(initial.modo);
  const [requierePmr, setRequierePmr] = useState(initial.requierePmr);
  const [maxViajeMin, setMaxViajeMin] = useState(initial.maxViajeMin);
  const [pesos, setPesos] = useState<Pesos>(initial.pesos);
  const [rutaPref, setRutaPref] = useState<RutaPref>(initial.rutaPref);
  // Pestaña elegida a mano; sin elección, la lista sigue al veredicto (effectiveTab).
  const [tab, setTab] = useState<Tab | undefined>(initial.tab);
  // Ajustes finos (pesos y ruta ideal) plegados por defecto para que el consejo sea lo
  // primero. Si el enlace ya trae ajustes propios, se abren para que se vean.
  const [settingsOpen, setSettingsOpen] = useState(
    () =>
      (Object.keys(DEFAULT_PESOS) as (keyof Pesos)[]).some(
        (k) => initial.pesos[k] !== DEFAULT_PESOS[k],
      ) ||
      initial.rutaPref.kmObjetivo !== DEFAULT_RUTA_PREF.kmObjetivo ||
      initial.rutaPref.desnivelObjetivo !== DEFAULT_RUTA_PREF.desnivelObjetivo,
  );
  // En el móvil los controles van plegados: el consejo, el dibujo y el mejor destino
  // llenan la primera pantalla. En pantalla ancha la barra va siempre abierta.
  const [controlsOpen, setControlsOpen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(WIDE).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setControlsOpen(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const [mapMetric, setMapMetric] = useState<MapMetric>('score');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [date] = useState(() => new Date());
  const [customTravel, setCustomTravel] = useState<Record<string, number> | null>(null);
  const [travelState, setTravelState] = useState<'idle' | 'loading' | 'real' | 'approx'>('idle');

  const dict = getDict(lang);

  useEffect(() => {
    let alive = true;
    loadAppData()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    writeUrlState({
      baseId,
      ...(baseId === CUSTOM_BASE_ID && customBase
        ? { baseLat: customBase.lat, baseLon: customBase.lon, baseName: customBase.nombre }
        : {}),
      modo,
      requierePmr,
      maxViajeMin,
      pesos,
      rutaPref,
      ...(tab !== undefined ? { tab } : {}),
    });
  }, [baseId, customBase, modo, requierePmr, maxViajeMin, pesos, rutaPref, tab]);

  // Base libre: pide a OSRM los tiempos de coche reales (las bases preset ya los traen
  // precalculados). Progresivo y tolerante a fallos; cae a la estimación si algo falla.
  useEffect(() => {
    if (baseId !== CUSTOM_BASE_ID || !customBase || !data) {
      setCustomTravel(null);
      setTravelState('idle');
      return;
    }
    const ctrl = new AbortController();
    setTravelState('loading');
    setCustomTravel(null);
    const points: TravelPoint[] = [
      ...data.playas.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon })),
      ...data.rutas.map((r) => ({ id: r.id, lat: r.latInicio, lon: r.lonInicio })),
    ];
    fetchCustomTravel({ lat: customBase.lat, lon: customBase.lon }, points, {
      signal: ctrl.signal,
      onProgress: (m) => setCustomTravel({ ...m }),
    })
      .then((res) => {
        setCustomTravel(res.minutes);
        setTravelState(res.partial ? 'approx' : 'real');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setTravelState('approx');
      });
    return () => ctrl.abort();
  }, [baseId, customBase, data]);

  const base: Base | undefined = useMemo(() => {
    if (baseId === CUSTOM_BASE_ID && customBase) {
      return {
        id: CUSTOM_BASE_ID,
        nombre: customBase.nombre,
        lat: customBase.lat,
        lon: customBase.lon,
      };
    }
    return data?.bases.find((b) => b.id === baseId) ?? data?.bases[0];
  }, [baseId, customBase, data]);

  // Inyecta el tiempo real de la base libre (clave 'custom') en el catálogo para que el
  // ranking lo use igual que el de una base preset; sin él cae a roughDriveMinutes.
  const catalogForPlan = useMemo(() => {
    if (!data) return null;
    if (baseId !== CUSTOM_BASE_ID || !customTravel) {
      return { playas: data.playas, rutas: data.rutas };
    }
    const t = customTravel;
    const playas: Playa[] = data.playas.map((p) => {
      const m = t[p.id];
      return m == null ? p : { ...p, travel: { ...p.travel, [CUSTOM_BASE_ID]: { cocheMin: m } } };
    });
    const rutas: Ruta[] = data.rutas.map((r) => {
      const m = t[r.id];
      return m == null ? r : { ...r, travel: { ...r.travel, [CUSTOM_BASE_ID]: { cocheMin: m } } };
    });
    return { playas, rutas };
  }, [data, baseId, customTravel]);

  // Cuando la base es libre, se añade como opción al selector (no está en bases.json).
  const basesForSelect: Base[] =
    base?.id === CUSTOM_BASE_ID ? [...(data?.bases ?? []), base] : (data?.bases ?? []);

  // Previsión del día. La ingesta puede llegar tarde: mientras `latest` no es de hoy
  // (fecha en Europe/Madrid, como la escribe la ingesta), se usa la de «mañana» de la
  // ingesta anterior, que sí es de hoy. Si tampoco, se enseña la antigua con aviso.
  const todayMadrid = useMemo(
    () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(date),
    [date],
  );
  const latestDate = data ? Object.values(data.forecast)[0]?.fecha : undefined;
  const nextDate = data?.forecastNext ? Object.values(data.forecastNext)[0]?.fecha : undefined;
  const forecastPick = pickForecast(todayMadrid, latestDate, nextDate);
  const forecast =
    forecastPick === 'early' && data?.forecastNext ? data.forecastNext : data?.forecast;

  const result = useMemo(() => {
    if (!data || !base || !catalogForPlan || !forecast) return null;
    const prefs: UserPrefs = {
      baseId: base.id,
      modo,
      transporte: 'coche',
      maxViajeMin,
      rutaPref,
      requierePmr,
      pesos,
    };
    return plan({
      catalog: catalogForPlan,
      base,
      date,
      forecast,
      prefs,
    });
  }, [data, base, catalogForPlan, forecast, modo, maxViajeMin, requierePmr, pesos, rutaPref, date]);

  // Recorte a las mejores para no saturar mapa/lista. Memoizado para que la REFERENCIA
  // sea estable entre renders: un .slice() suelto crea un array nuevo en cada render, y
  // como el mapa recrea sus marcadores cuando cambia esta prop, seleccionar un destino
  // (que provoca un render) los recrearía y re-encuadraría el mapa (F8).
  const playasTop = useMemo(() => result?.beaches.ranked.slice(0, TOP) ?? [], [result]);
  const rutasTop = useMemo(() => result?.routes.ranked.slice(0, TOP) ?? [], [result]);

  if (loadError) {
    return (
      <div className="app wrap">
        <p className="card detail">⚠️ {loadError}</p>
      </div>
    );
  }
  if (!data || !base || !result) {
    return (
      <div className="app wrap">
        <p className="muted">{dict.loading}</p>
      </div>
    );
  }

  const effTab: Tab = effectiveTab(modo, tab, result.verdict.veredicto);
  const list: ScoredItem[] = effTab === 'playa' ? playasTop : rutasTop;
  const totalEnRango =
    effTab === 'playa' ? result.beaches.ranked.length : result.routes.ranked.length;
  const selected: ScoredItem | undefined = list.find((it) => idOf(it) === activeId) ?? list[0];

  // El dibujo: el consejo decide dónde cae la luz; la previsión del destino recomendado,
  // el cielo. Es solo presentación: no toca el consejo ni las notas.
  const { verdict } = result;
  const sky = sceneSky(
    verdict.veredicto,
    verdict.beach ? forecast?.[verdict.beach.playa.id] : undefined,
    verdict.route ? forecast?.[verdict.route.ruta.id] : undefined,
  );
  const modeLabel =
    modo === 'auto'
      ? dict.controls.auto
      : modo === 'solo_playa'
        ? dict.controls.soloPlaya
        : dict.controls.soloRuta;
  return (
    <div className="app">
      <div className="lead" data-kind={verdict.veredicto}>
        <div className="wrap">
          <header className="app-header">
            <div className="brand">
              <Mark />
              <div>
                <h1 className="app-title">
                  Praia <span className="sep">ou</span> montaña
                </h1>
                <div className="app-tagline">{dict.tagline}</div>
              </div>
            </div>
            <div className="seg lang-toggle" role="group" aria-label="idioma">
              <button aria-pressed={lang === 'es'} onClick={() => switchLang('es')}>
                ES
              </button>
              <button aria-pressed={lang === 'gl'} onClick={() => switchLang('gl')}>
                GL
              </button>
            </div>
          </header>
        </div>
        <div className="lead-scene">
          <Scene focus={verdict.veredicto} sky={sky} />
        </div>
        <div className="wrap lead-main">
          <VerdictCard
            verdict={verdict}
            dict={dict}
            freshness={forecastPick}
            {...(latestDate !== undefined ? { forecastDate: latestDate } : {})}
          />
        </div>
      </div>

      <div className="wrap">
        <details
          className="controls-fold"
          open={controlsOpen}
          onToggle={(e) => setControlsOpen(e.currentTarget.open)}
        >
          <summary>
            <span className="fold-values">
              <b>{base.nombre}</b>
              <span>
                {modeLabel} · {maxViajeMin} min
              </span>
            </span>
          </summary>
          <Controls
            bases={basesForSelect}
            baseId={baseId}
            onBase={setBaseId}
            onCustomBase={pickCustomBase}
            modo={modo}
            onModo={setModo}
            requierePmr={requierePmr}
            onPmr={setRequierePmr}
            maxViajeMin={maxViajeMin}
            onMax={setMaxViajeMin}
            travelState={baseId === CUSTOM_BASE_ID ? travelState : 'idle'}
            dict={dict}
          />
        </details>

        <details
          className="card settings"
          open={settingsOpen}
          onToggle={(e) => setSettingsOpen(e.currentTarget.open)}
        >
          <summary>
            <h2 className="weights-title">{dict.sliders.title}</h2>
          </summary>
          <div className="settings-body">
            <WeightSliders
              pesos={pesos}
              onChange={setPesos}
              onReset={() => setPesos({ ...DEFAULT_PESOS })}
              dict={dict}
            />

            {modo !== 'solo_playa' && (
              <RoutePrefs rutaPref={rutaPref} onChange={setRutaPref} dict={dict} />
            )}
          </div>
        </details>

        <div className="dashboard">
          <div className="col-map">
            <MapDashboard
              base={base}
              playas={playasTop}
              rutas={rutasTop}
              tab={effTab}
              metric={mapMetric}
              onMetric={setMapMetric}
              activeId={selected ? idOf(selected) : null}
              onSelect={setActiveId}
              lead={modo === 'auto' ? <PanelTabs tab={effTab} onTab={setTab} dict={dict} /> : null}
              dict={dict}
            />
            {selected && <DestinationCard item={selected} base={base} dict={dict} />}
          </div>
          <div className="col-panel">
            <div className="panel-head">
              <h2 className="panel-title">
                {effTab === 'playa' ? dict.panel.beaches : dict.panel.routes}
              </h2>
              {totalEnRango > list.length && (
                <span className="panel-count muted">{`${list.length} / ${totalEnRango}`}</span>
              )}
              <span className="score-legend" aria-hidden="true" hidden={list.length === 0}>
                <span className="muted">{dict.panel.scoreLow}</span>
                <span className="score-legend-bar" />
                <span className="muted">{dict.panel.scoreHigh}</span>
              </span>
            </div>
            <DestinationList
              tab={effTab}
              playas={playasTop}
              rutas={rutasTop}
              activeId={selected ? idOf(selected) : null}
              onSelect={setActiveId}
              dict={dict}
            />
          </div>
        </div>

        <Methodology dict={dict} />

        <Footer dict={dict} />
      </div>
    </div>
  );
}
