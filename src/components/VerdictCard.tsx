import type { ReactNode } from 'react';
import type { Dict } from '@/i18n';
import type { VerdictResult } from '@/lib/verdict';
import { hhmm, round, scoreColor, scoreInk, type ForecastPick } from '@/lib/ui/format';

/** Un destino recomendado: la nota en su color, el nombre y los datos del día. */
function Pick({ name, total, specs }: { name: string; total: number; specs: ReactNode }) {
  return (
    <span className="why-item">
      <span className="why-score" style={{ background: scoreColor(total), color: scoreInk(total) }}>
        {round(total)}
      </span>
      <span className="why-text">
        <b className="why-name">{name}</b>
        <span className="why-specs">{specs}</span>
      </span>
    </span>
  );
}

function why(v: VerdictResult, dict: Dict): ReactNode {
  const { beach, route } = v;
  if (v.veredicto === 'ninguna') return <p className="why-none">{dict.panel.noResults}</p>;

  const beachBits = beach ? (
    <Pick
      name={beach.playa.nombre}
      total={beach.score.total}
      specs={
        <>
          {beach.effectiveSunsetIso
            ? `${dict.card.sunset} ${hhmm(beach.effectiveSunsetIso)} · `
            : ''}
          {beach.tempAguaC !== undefined
            ? `${dict.verdict.water} ${round(beach.tempAguaC)}° · `
            : ''}
          {`${beach.travelMin} ${dict.verdict.minCar}`}
        </>
      }
    />
  ) : null;

  const routeBits = route ? (
    <Pick
      name={route.ruta.nombre}
      total={route.score.total}
      specs={
        <>
          {route.ruta.km} km · {route.ruta.desnivelPosM} m {dict.card.elevation} · {route.travelMin}{' '}
          {dict.verdict.minCar}
        </>
      }
    />
  ) : null;

  if (v.veredicto === 'playa' && beachBits) return beachBits;
  if (v.veredicto === 'montana' && routeBits) return routeBits;
  return (
    <>
      {beachBits}
      {routeBits}
      <span className="tie-note">{dict.verdict.tie}</span>
    </>
  );
}

/** Fecha corta (dd/m) de un ISO YYYY-MM-DD; el mediodía evita saltos de zona. */
function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'numeric',
  });
}

export function VerdictCard({
  verdict,
  dict,
  freshness = 'today',
  forecastDate,
}: {
  verdict: VerdictResult;
  dict: Dict;
  /** `stale`: la previsión servida no es de hoy, se avisa para no vender una meteo
   *  caducada como "hoy". `early`: es de hoy, pero calculada en la ingesta de ayer. */
  freshness?: ForecastPick;
  forecastDate?: string;
}) {
  const title =
    verdict.veredicto === 'playa'
      ? dict.verdict.playa
      : verdict.veredicto === 'montana'
        ? dict.verdict.montana
        : verdict.veredicto === 'ambas'
          ? dict.verdict.ambas
          : dict.verdict.ninguna;

  const showMargin =
    verdict.beach &&
    verdict.route &&
    (verdict.veredicto === 'playa' || verdict.veredicto === 'montana');
  const showHandicap = verdict.seasonalHandicap > 0 && verdict.beach && verdict.route;

  return (
    <section className="verdict" data-kind={verdict.veredicto}>
      <div className="verdict-head">
        <p className="verdict-eyebrow">{dict.verdict.heading}</p>
        <h2 className="verdict-title">{title}</h2>
        {freshness === 'stale' && forecastDate && (
          <p className="verdict-stale" role="status">
            {shortDate(forecastDate)} · {dict.verdict.staleNote}
          </p>
        )}
        {freshness === 'early' && (
          <p className="verdict-stale" role="status">
            {dict.verdict.earlyNote}
          </p>
        )}
      </div>
      <div className="verdict-body">
        <div className="verdict-why">{why(verdict, dict)}</div>
        {(showMargin || showHandicap) && (
          <div className="verdict-notes">
            {showMargin && (
              <p className="verdict-margin">
                {dict.verdict.winsBy} {round(Math.abs(verdict.margin))}
              </p>
            )}
            {showHandicap && (
              <p className="verdict-handicap">
                −{verdict.seasonalHandicap} {dict.verdict.handicap}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
