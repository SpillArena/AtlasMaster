import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { childRegions, getRegion, regions } from "../../game/regions";
import { bestForRegion } from "../../game/progress";
import { playSfx } from "../../game/sfx";
import { loadLanding, loadPreview } from "../../maps";
import { LANDING_REGIONS, LANDING_W as W, WORLD_ANCHOR } from "../../maps/landingRegions";
import type { LandingMap } from "../../maps/types";
import { Icon } from "../Icon";
import { REGION_COLOR } from "./skins";

interface Props {
  onPick: (regionId: string) => void;
}

/** «49.0° N · 18.0° E» — HUD-avlesningen nederst i kartpanelet. */
function formatCoord([lon, lat]: [number, number]): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `LAT ${Math.abs(lat).toFixed(1)}° ${ns} · LON ${Math.abs(lon).toFixed(1)}° ${ew}`;
}

const anchorOf = (id: string): [number, number] =>
  LANDING_REGIONS.find((s) => s.id === id)?.anchor ?? WORLD_ANCHOR;

/**
 * Landingssiden: hele kloden som ett kart, og kartet er selve menyen.
 *
 * Første trykk på en region velger den og åpner et kort med hva regionen
 * har; «Spill» i kortet, eller et nytt trykk på samme region, går inn. To
 * steg i stedet for ett er med vilje: på en telefon er Norge et par
 * millimeter bredt, og et bomtrykk skal vise feil region, ikke sende deg inn
 * i den. Lista under kartet går rett inn — der er det ingenting å bomme på.
 */
export function WorldMapPicker({ onPick }: Props) {
  const { t } = useTranslation();
  const [built, setBuilt] = useState<LandingMap | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const playRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    loadLanding().then((map) => {
      if (alive) setBuilt(map);
    });
    return () => {
      alive = false;
    };
  }, []);

  /*
   * Escape lukker kortet. App-ens egen Escape-lytter («tilbake») står over
   * enhver `role="dialog"` i DOM-en, så den gjør ingenting mens kortet er
   * åpent — på forsiden er det uansett ingenting å gå tilbake til.
   */
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  /*
   * Fokus til «Spill» når kortet åpner, så Enter fullfører valget. På en
   * telefon ligger kortet under kartet og kan havne under kanten av skjermen —
   * da rulles det fram, så trykket på kartet faktisk viser noe.
   */
  useEffect(() => {
    if (!selected) return;
    const play = playRef.current;
    play?.focus({ preventScroll: true });
    play?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  /** Peker noen på en region, er omrisset på neste skjerm verdt å hente alt nå. */
  const pointAt = (regionId: string) => {
    setHover(regionId);
    loadPreview(regionId).catch(() => {});
  };

  const go = (regionId: string) => {
    playSfx("ui");
    onPick(regionId);
  };

  /** Første trykk velger, andre trykk på samme region går inn. */
  const choose = (regionId: string) => {
    if (selected === regionId) {
      go(regionId);
      return;
    }
    playSfx("ui");
    setSelected(regionId);
  };

  const focus = hover ?? selected;
  const pct = (id: string) => {
    const p = built?.labels[id];
    return p && built ? { x: (p[0] / W) * 100, y: (p[1] / built.height) * 100 } : null;
  };
  const selectedAt = selected ? pct(selected) : null;
  const selectedRegion = selected ? getRegion(selected) : undefined;
  const selectedChildren = selected ? childRegions(selected) : [];
  const selectedBest = selected ? bestForRegion(selected) : 0;

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4">
      <motion.section
        aria-label={t("region.title")}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-[32px] border border-[var(--border)] bg-[var(--color-surface-elevated)] px-3 pb-6 pt-12 sm:px-7 md:pb-14"
      >
        {/* HUD-hjørnene */}
        <span className="hud-label absolute left-5 top-5 sm:left-6">{t("region.select")}</span>
        <span className="hud-label absolute right-5 top-5 flex items-center gap-2 sm:right-6">
          <span
            aria-hidden
            className="h-2 w-2 rounded-full bg-[var(--color-primary)] shadow-[var(--glow)]"
          />
          {t("region.online", { count: regions.length })}
        </span>
        <span aria-hidden className="hud-label absolute bottom-5 left-5 hidden normal-case tracking-normal sm:left-6 md:block">
          {focus ? formatCoord(anchorOf(focus)) : " "}
        </span>
        <button
          type="button"
          onClick={() => go("world")}
          className="absolute bottom-3 right-3 hidden min-h-11 items-center gap-2 rounded-full bg-[var(--text)] px-4 text-sm font-bold text-[var(--bg)] transition-transform hover:-translate-y-px sm:right-5 md:inline-flex"
        >
          <Icon name="globe" className="h-4 w-4" />
          {t("region.wholeWorld")}
        </button>

        {/*
          Kartet og kortet deler én ramme. Fra `md` ligger kortet oppå kartet,
          ved siden av regionen; på en telefon er kartet for lite til det, og
          kortet legger seg under i stedet.
        */}
        <div className="relative">
          <div
            className="relative w-full"
            style={{ aspectRatio: built ? `${W} / ${built.height}` : "960 / 500" }}
          >
            {built && (
              <svg
                viewBox={`0 0 ${W} ${built.height}`}
                preserveAspectRatio="xMidYMid meet"
                className="absolute inset-0 h-full w-full"
                role="group"
                aria-label={t("region.title")}
              >
                {/* havet — trykk utenfor en region lukker kortet */}
                <rect
                  x={0}
                  y={0}
                  width={W}
                  height={built.height}
                  fill="var(--color-water)"
                  fillOpacity={0.35}
                  onClick={() => setSelected(null)}
                />

                {/* alt land som ikke tilhører en egen region — Verden */}
                <g
                  className="cursor-pointer"
                  onClick={() => choose("world")}
                  onMouseEnter={() => pointAt("world")}
                  onMouseLeave={() => setHover((h) => (h === "world" ? null : h))}
                >
                  <path
                    d={built.shapes.world}
                    fill="var(--color-land)"
                    fillOpacity={focus === "world" ? 1 : 0.85}
                    stroke="var(--color-surface-elevated)"
                    strokeWidth={0.6}
                  />
                </g>

                {/* de fargelagte regionene, minste øverst så små land tar imot klikk */}
                {LANDING_REGIONS.map((skin) => {
                  const active = focus === skin.id;
                  const dim = Boolean(selected) && selected !== skin.id;
                  return (
                    <g
                      key={skin.id}
                      role="button"
                      tabIndex={0}
                      aria-label={t(skin.labelKey)}
                      aria-pressed={selected === skin.id}
                      className="cursor-pointer outline-none"
                      onClick={() => choose(skin.id)}
                      onMouseEnter={() => pointAt(skin.id)}
                      onMouseLeave={() => setHover((h) => (h === skin.id ? null : h))}
                      onFocus={() => pointAt(skin.id)}
                      onBlur={() => setHover((h) => (h === skin.id ? null : h))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          choose(skin.id);
                        }
                      }}
                    >
                      <path
                        d={built.shapes[skin.id]}
                        fill={REGION_COLOR[skin.id]}
                        fillOpacity={active ? 1 : dim ? 0.45 : 0.82}
                        stroke="var(--color-surface-elevated)"
                        strokeWidth={active ? 0.9 : 0.6}
                        className="transition-[fill-opacity] duration-200"
                      />
                      {/*
                        Tynnere enn landegrensene: en delstat er ikke et land, og
                        kartet skal fortsatt lese regionen som én flate.
                      */}
                      {built.borders[skin.id] && (
                        <path
                          d={built.borders[skin.id]}
                          fill="none"
                          stroke="var(--color-surface-elevated)"
                          strokeOpacity={0.5}
                          strokeWidth={0.35}
                          strokeLinejoin="round"
                          pointerEvents="none"
                        />
                      )}
                    </g>
                  );
                })}

                {/* ringen rundt valgt region */}
                {selected && selected !== "world" && built.labels[selected] && (
                  <motion.circle
                    key={selected}
                    cx={built.labels[selected][0]}
                    cy={built.labels[selected][1]}
                    r={30}
                    fill="none"
                    stroke="var(--color-primary)"
                    strokeWidth={2}
                    pointerEvents="none"
                    initial={{ opacity: 0, scale: 1.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                )}
              </svg>
            )}

            {/*
              Etikettene er HTML, ikke SVG-tekst: de er knapper man kan tabbe
              til, de holder lesbar størrelse uansett hvor stort kartet er, og
              de skjules under `md`, der de ville dekket halve kloden. Lista
              under kartet tar over der.
            */}
            {built &&
              LANDING_REGIONS.map((skin) => {
                const at = pct(skin.id);
                if (!at) return null;
                const on = selected === skin.id;
                return (
                  <motion.button
                    key={skin.id}
                    type="button"
                    tabIndex={-1}
                    onClick={() => choose(skin.id)}
                    onMouseEnter={() => pointAt(skin.id)}
                    onMouseLeave={() => setHover((h) => (h === skin.id ? null : h))}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: focus === skin.id ? 1.06 : 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 22 }}
                    className={`absolute z-10 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full py-1.5 pl-1.5 pr-3 text-sm font-bold shadow-[0_6px_18px_rgba(0,0,0,0.35)] md:inline-flex ${
                      on ? "bg-[var(--color-primary)] text-[var(--on-accent)]" : "bg-white text-[#0b1424]"
                    }`}
                    style={{ left: `${at.x}%`, top: `${at.y}%` }}
                  >
                    <span
                      className="numeric rounded-full px-1.5 py-0.5 text-[0.6875rem] text-white"
                      style={{ background: REGION_COLOR[skin.id] }}
                    >
                      {getRegion(skin.id)?.code}
                    </span>
                    {t(skin.labelKey)}
                  </motion.button>
                );
              })}

          </div>

            {/* kortet for valgt region */}
            <AnimatePresence>
              {selected && selectedRegion && selectedAt && (
                <motion.div
                  key={selected}
                  role="dialog"
                  aria-label={t(selectedRegion.labelKey)}
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="relative z-20 mt-3 flex w-full flex-col gap-3.5 rounded-[26px] bg-white p-5 text-[#0b1424] shadow-[0_24px_60px_rgba(0,0,0,0.5)] md:absolute md:mt-0 md:w-[300px] md:[bottom:var(--pop-bottom)] md:[left:var(--pop-left)] md:[right:var(--pop-right)] md:[top:var(--pop-top)]"
                  style={
                    {
                      "--pop-left": selectedAt.x > 62 ? "auto" : `${Math.min(selectedAt.x + 4, 98)}%`,
                      "--pop-right": selectedAt.x > 62 ? `${Math.max(1, 100 - selectedAt.x + 4)}%` : "auto",
                      "--pop-top": selectedAt.y > 55 ? "auto" : `${selectedAt.y + 6}%`,
                      "--pop-bottom": selectedAt.y > 55 ? `${Math.max(1, 100 - selectedAt.y + 6)}%` : "auto",
                    } as CSSProperties
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="numeric text-[0.6875rem] font-bold text-[#4a5672]">
                        {selectedRegion.code}
                      </span>
                      <span className="text-[1.625rem] font-bold leading-none tracking-[-0.02em]">
                        {t(selectedRegion.labelKey)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      aria-label={t("region.close")}
                      className="-mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-[#4a5672] hover:bg-[#eef2f8]"
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  </div>
                  <ul className="flex flex-wrap gap-1.5">
                    {selectedRegion.categories.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold"
                        style={{
                          background: `color-mix(in srgb, ${REGION_COLOR[selected]} 14%, white)`,
                          color: "#1d2740",
                        }}
                      >
                        {t(c.labelKey)}
                      </li>
                    ))}
                    {selectedChildren.map((child) => (
                      <li
                        key={child.id}
                        className="rounded-full bg-[#eef2f8] px-2.5 py-1 text-[0.8125rem] font-semibold text-[#1d2740]"
                      >
                        {t(child.labelKey)} →
                      </li>
                    ))}
                  </ul>
                  <div className="numeric flex justify-between text-xs text-[#4a5672]">
                    <span>{t("region.best").toUpperCase()}</span>
                    <span className="font-bold text-[#0b1424]">
                      {selectedBest > 0 ? selectedBest : t("region.none")}
                    </span>
                  </div>
                  <button
                    ref={playRef}
                    type="button"
                    onClick={() => go(selected)}
                    className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#0b1424] px-5 font-bold text-[#c8ff3c] transition-transform active:scale-[0.98]"
                  >
                    {t("region.play", { name: t(selectedRegion.labelKey) })}
                    <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
        </div>
      </motion.section>

      {/* lista: tilgjengelig inngang, og den eneste på en telefon */}
      <nav aria-label={t("region.list")} className="mt-4 flex flex-wrap items-center gap-2">
        <span className="hud-label mr-1">{t("region.list")}</span>
        {[
          { id: "world", labelKey: "region.world", color: REGION_COLOR.world },
          ...LANDING_REGIONS.map((skin) => ({ ...skin, color: REGION_COLOR[skin.id] })),
        ].map((skin) => {
          const best = bestForRegion(skin.id);
          return (
            <button
              key={skin.id}
              type="button"
              onClick={() => go(skin.id)}
              onMouseEnter={() => pointAt(skin.id)}
              onMouseLeave={() => setHover((h) => (h === skin.id ? null : h))}
              className="tag min-h-11 gap-2 py-1.5 pl-2.5 pr-4 text-[0.9375rem] font-semibold transition-colors hover:border-[var(--border-hover)]"
            >
              <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: skin.color }} />
              {t(skin.labelKey)}
              {best > 0 && <span className="numeric text-[var(--gold)]">{best}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
