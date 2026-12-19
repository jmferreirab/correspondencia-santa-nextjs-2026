"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Carta, CartaReciente } from "@/lib/types";

const SUGERENCIAS_RAPIDAS = [
  "Quiero pedir un libro de aventuras y un rompecabezas para compartir en familia.",
  "Gracias por la magia del año pasado; este año deseo mucha salud y alegría para todos en casa.",
  "Me he esforzado mucho este año y me encantaría recibir una sorpresa hecha en tu taller.",
  "Te dejaré galletas recién horneadas y un vaso de leche junto al árbol en Nochebuena.",
];

const MAX_CARTA = 500;

type TabId = "postal" | "recientes";

interface ErroresFormulario {
  nombre?: string;
  ciudad?: string;
  carta?: string;
  general?: string;
}

function formatearFecha(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

async function cargarCartasRecientes(): Promise<CartaReciente[] | null> {
  try {
    const res = await fetch("/api/cartas", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { cartas?: CartaReciente[] };
    return Array.isArray(data.cartas) ? data.cartas : null;
  } catch {
    return null;
  }
}

export default function CorrespondenciaSanta() {
  const baseId = useId();
  const nombreId = `${baseId}-nombre`;
  const ciudadId = `${baseId}-ciudad`;
  const cartaId = `${baseId}-carta`;
  const postalTabId = `${baseId}-tab-postal`;
  const recientesTabId = `${baseId}-tab-recientes`;
  const postalPanelId = `${baseId}-panel-postal`;
  const recientesPanelId = `${baseId}-panel-recientes`;

  const nombreRef = useRef<HTMLInputElement>(null);
  const ciudadRef = useRef<HTMLInputElement>(null);
  const cartaRef = useRef<HTMLTextAreaElement>(null);
  const postalTabRef = useRef<HTMLButtonElement>(null);
  const recientesTabRef = useRef<HTMLButtonElement>(null);

  const [nombre, setNombre] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [carta, setCarta] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("postal");
  const [postalActual, setPostalActual] = useState<Carta | null>(null);
  const [cartasRecientes, setCartasRecientes] = useState<CartaReciente[]>([]);
  const [cargandoRecientes, setCargandoRecientes] = useState(true);

  useEffect(() => {
    let activo = true;

    async function cargarRecientes() {
      const cartas = await cargarCartasRecientes();
      if (activo && cartas) {
        setCartasRecientes(cartas);
      }
      if (activo) setCargandoRecientes(false);
    }

    cargarRecientes();
    return () => {
      activo = false;
    };
  }, []);

  function aplicarSugerencia(texto: string) {
    setCarta(texto.slice(0, MAX_CARTA));
    setErrores((prev) => ({ ...prev, carta: undefined, general: undefined }));
    cartaRef.current?.focus();
  }

  function validarFormulario(): boolean {
    const nuevosErrores: ErroresFormulario = {};
    const nombreTrim = nombre.trim();
    const ciudadTrim = ciudad.trim();
    const cartaTrim = carta.trim();

    if (!nombreTrim) {
      nuevosErrores.nombre = "Escribe tu nombre para que Santa sepa quién le escribe.";
    }
    if (!ciudadTrim) {
      nuevosErrores.ciudad = "Indica tu ciudad para guiar al trineo.";
    }
    if (!cartaTrim) {
      nuevosErrores.carta = "Tu carta no puede estar vacía.";
    } else if (cartaTrim.length > MAX_CARTA) {
      nuevosErrores.carta = `Tu carta supera el límite de ${MAX_CARTA} caracteres.`;
    }

    setErrores(nuevosErrores);

    if (nuevosErrores.nombre) {
      nombreRef.current?.focus();
      return false;
    }
    if (nuevosErrores.ciudad) {
      ciudadRef.current?.focus();
      return false;
    }
    if (nuevosErrores.carta) {
      cartaRef.current?.focus();
      return false;
    }

    return true;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    if (!validarFormulario()) {
      return;
    }

    setIsSubmitting(true);
    setErrores({});
    setActiveTab("postal");

    try {
      const res = await fetch("/api/carta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          ciudad: ciudad.trim(),
          carta: carta.trim(),
        }),
      });

      const data = (await res.json()) as {
        carta?: Carta;
        error?: string;
      };

      if (!res.ok || !data.carta) {
        setErrores({
          general:
            data.error ||
            "No pudimos entregar tu carta en este momento. Inténtalo de nuevo.",
        });
        return;
      }

      setPostalActual(data.carta);
      setCarta("");
      void cargarCartasRecientes().then((cartas) => {
        if (cartas) setCartasRecientes(cartas);
      });
    } catch {
      setErrores({
        general:
          "Hubo un problema de conexión con el Polo Norte. Inténtalo nuevamente.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextTab: TabId = activeTab === "postal" ? "recientes" : "postal";
      setActiveTab(nextTab);
      if (nextTab === "postal") {
        postalTabRef.current?.focus();
      } else {
        recientesTabRef.current?.focus();
      }
    }
  }

  const caracteresUsados = carta.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Panel Izquierdo: Formulario */}
      <section
        aria-labelledby={`${baseId}-form-heading`}
        className="lg:col-span-5 bg-white border border-[#e6dccb] rounded-2xl shadow-sm p-5 sm:p-7"
      >
        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-[#f0e8da]">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#991b1b]/10 text-[#991b1b] text-xl shrink-0"
          >
            ✉️
          </span>
          <div>
            <h2
              id={`${baseId}-form-heading`}
              className="font-serif text-xl sm:text-2xl font-bold text-[#1c1917]"
            >
              Escribe tu carta
            </h2>
            <p className="text-sm text-[#57534e]">
              Envío directo al taller del Polo Norte
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {errores.general && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {errores.general}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={nombreId}
              className="text-sm font-semibold text-[#1c1917]"
            >
              Tu nombre <span className="text-[#991b1b]" aria-hidden="true">*</span>
            </label>
            <input
              ref={nombreRef}
              id={nombreId}
              name="nombre"
              type="text"
              required
              maxLength={100}
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Ej. Sofía"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                if (errores.nombre) {
                  setErrores((prev) => ({ ...prev, nombre: undefined }));
                }
              }}
              aria-invalid={errores.nombre ? "true" : undefined}
              aria-describedby={errores.nombre ? `${nombreId}-err` : undefined}
              className="w-full min-h-[48px] rounded-xl border border-[#cfc3af] bg-[#fffdf9] px-3.5 py-2.5 text-base text-[#1c1917] placeholder:text-[#78716c] transition-colors focus:border-[#991b1b]"
            />
            {errores.nombre && (
              <p id={`${nombreId}-err`} className="text-sm text-[#991b1b] font-medium">
                {errores.nombre}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={ciudadId}
              className="text-sm font-semibold text-[#1c1917]"
            >
              Tu ciudad <span className="text-[#991b1b]" aria-hidden="true">*</span>
            </label>
            <input
              ref={ciudadRef}
              id={ciudadId}
              name="ciudad"
              type="text"
              required
              maxLength={100}
              autoComplete="address-level2"
              enterKeyHint="next"
              placeholder="Ej. Bogotá, Madrid, Ciudad de México..."
              value={ciudad}
              onChange={(e) => {
                setCiudad(e.target.value);
                if (errores.ciudad) {
                  setErrores((prev) => ({ ...prev, ciudad: undefined }));
                }
              }}
              aria-invalid={errores.ciudad ? "true" : undefined}
              aria-describedby={errores.ciudad ? `${ciudadId}-err` : undefined}
              className="w-full min-h-[48px] rounded-xl border border-[#cfc3af] bg-[#fffdf9] px-3.5 py-2.5 text-base text-[#1c1917] placeholder:text-[#78716c] transition-colors focus:border-[#991b1b]"
            />
            {errores.ciudad && (
              <p id={`${ciudadId}-err`} className="text-sm text-[#991b1b] font-medium">
                {errores.ciudad}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor={cartaId}
                className="text-sm font-semibold text-[#1c1917]"
              >
                Tu carta para Santa{" "}
                <span className="text-[#991b1b]" aria-hidden="true">*</span>
              </label>
              <span
                aria-live="polite"
                className={`text-xs font-medium tabular-nums ${
                  caracteresUsados >= MAX_CARTA
                    ? "text-[#991b1b]"
                    : "text-[#57534e]"
                }`}
              >
                {caracteresUsados}/{MAX_CARTA}
              </span>
            </div>

            <textarea
              ref={cartaRef}
              id={cartaId}
              name="carta"
              required
              rows={5}
              maxLength={MAX_CARTA}
              placeholder="Cuéntale a Santa cómo ha sido tu año y qué deseos tienes para esta Navidad..."
              value={carta}
              onChange={(e) => {
                setCarta(e.target.value);
                if (errores.carta) {
                  setErrores((prev) => ({ ...prev, carta: undefined }));
                }
              }}
              aria-invalid={errores.carta ? "true" : undefined}
              aria-describedby={errores.carta ? `${cartaId}-err` : undefined}
              className="w-full min-h-[132px] rounded-xl border border-[#cfc3af] bg-[#fffdf9] px-3.5 py-3 text-base leading-relaxed text-[#1c1917] placeholder:text-[#78716c] transition-colors focus:border-[#991b1b]"
            />
            {errores.carta && (
              <p id={`${cartaId}-err`} className="text-sm text-[#991b1b] font-medium">
                {errores.carta}
              </p>
            )}
          </div>

          {/* Chips de sugerencias rápidas */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#57534e] mb-2">
              Sugerencias rápidas
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGERENCIAS_RAPIDAS.map((sugerencia, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => aplicarSugerencia(sugerencia)}
                  className="min-h-[38px] rounded-full border border-[#d6c9b4] bg-[#fdf8f0] px-3.5 py-1.5 text-left text-xs sm:text-sm font-medium text-[#1c1917] hover:border-[#991b1b] hover:bg-[#991b1b]/5 active:bg-[#991b1b]/10 transition-colors cursor-pointer"
                >
                  {sugerencia.length > 46
                    ? `${sugerencia.slice(0, 44)}...`
                    : sugerencia}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[50px] rounded-xl bg-[#991b1b] px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-[#7f1d1d] active:bg-[#691616] disabled:opacity-65 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <span aria-hidden="true" className="inline-block animate-spin">
                  ❄️
                </span>
                <span>Enviando al Polo Norte...</span>
              </>
            ) : (
              <>
                <span aria-hidden="true">🛷</span>
                <span>Enviar carta al Polo Norte</span>
              </>
            )}
          </button>
        </form>
      </section>

      {/* Panel Derecho: Buzón Postal Navideño */}
      <section
        aria-label="Buzón postal navideño"
        className="lg:col-span-7 bg-white border border-[#e6dccb] rounded-2xl shadow-sm overflow-hidden"
      >
        <div className="bg-[#14532d] px-5 sm:px-6 pt-4 pb-0 text-white">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="text-xl">
                📮
              </span>
              <h2 className="font-serif text-lg sm:text-xl font-bold">
                Buzón Postal del Polo Norte
              </h2>
            </div>
            <span className="hidden sm:inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              Correo Navideño
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Vistas del buzón"
            className="flex gap-2 overflow-x-auto"
          >
            <button
              ref={postalTabRef}
              id={postalTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "postal"}
              tabIndex={activeTab === "postal" ? 0 : -1}
              onClick={() => setActiveTab("postal")}
              onKeyDown={handleTabKeyDown}
              className={`relative min-h-[44px] px-4 py-2.5 text-sm sm:text-base font-semibold whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                activeTab === "postal"
                  ? "bg-[#fffdf9] text-[#14532d]"
                  : "text-white/85 hover:text-white hover:bg-white/10"
              }`}
            >
              Postal de Santa
              {activeTab === "postal" && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-[#991b1b]"
                />
              )}
            </button>

            <button
              ref={recientesTabRef}
              id={recientesTabId}
              type="button"
              role="tab"
              aria-selected={activeTab === "recientes"}
              tabIndex={activeTab === "recientes" ? 0 : -1}
              onClick={() => setActiveTab("recientes")}
              onKeyDown={handleTabKeyDown}
              className={`relative min-h-[44px] px-4 py-2.5 text-sm sm:text-base font-semibold whitespace-nowrap rounded-t-lg transition-colors cursor-pointer flex items-center gap-2 ${
                activeTab === "recientes"
                  ? "bg-[#fffdf9] text-[#14532d]"
                  : "text-white/85 hover:text-white hover:bg-white/10"
              }`}
            >
              <span>Cartas recientes</span>
              {cartasRecientes.length > 0 && (
                <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full text-xs font-bold bg-[#991b1b] text-white">
                  {cartasRecientes.length}
                </span>
              )}
              {activeTab === "recientes" && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-[#991b1b]"
                />
              )}
            </button>
          </div>
        </div>

        <div className="bg-[#fffdf9] p-5 sm:p-7 min-h-[380px]">
          {/* Tab Panel 1: Postal de Santa */}
          <div
            id={postalPanelId}
            role="tabpanel"
            aria-labelledby={postalTabId}
            hidden={activeTab !== "postal"}
          >
            {isSubmitting ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center text-center py-14 px-4"
              >
                <div
                  aria-hidden="true"
                  className="w-16 h-16 rounded-full bg-[#991b1b]/10 flex items-center justify-center text-3xl mb-4 animate-bounce motion-reduce:animate-none"
                >
                  🧝
                </div>
                <p className="font-serif text-xl font-bold text-[#1c1917] mb-2">
                  Los elfos están entregando tu carta...
                </p>
                <p className="text-sm text-[#57534e] max-w-md">
                  Rodolfo prepara el correo expreso y Santa ya abrió el buzón
                  junto a la chimenea.
                </p>
              </div>
            ) : postalActual ? (
              <article
                aria-live="polite"
                className="rounded-xl border border-[#dfd3be] bg-white shadow-sm overflow-hidden"
              >
                <div className="h-2.5 w-full airmail-border" aria-hidden="true" />

                <div className="p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-5 border-b border-dashed border-[#d6c9b4]">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#991b1b]">
                        Correo Aéreo · Polo Norte
                      </p>
                      <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#1c1917] mt-1">
                        Para: {postalActual.nombre}
                      </h3>
                      <p className="text-sm font-medium text-[#57534e]">
                        Destino: {postalActual.ciudad}
                      </p>
                    </div>

                    <div
                      aria-hidden="true"
                      className="flex flex-col items-center justify-center w-20 h-20 rounded-lg border-2 border-[#991b1b]/70 bg-[#fdf8f0] rotate-3 shrink-0 text-center p-1.5"
                    >
                      <span className="text-2xl leading-none">🎄</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#991b1b] mt-1">
                        Polo Norte
                      </span>
                      <span className="text-[9px] font-semibold text-[#14532d]">
                        OFICIAL
                      </span>
                    </div>
                  </div>

                  <p className="font-serif text-base sm:text-lg leading-relaxed text-[#1c1917] whitespace-pre-line">
                    {postalActual.respuesta}
                  </p>

                  <div className="mt-6 pt-4 border-t border-[#f0e8da] flex flex-wrap items-center justify-between gap-2">
                    <p className="font-serif italic text-base font-semibold text-[#14532d]">
                      Con cariño, Santa Claus 🎅
                    </p>
                    {postalActual.createdAt && (
                      <span className="text-xs text-[#57534e]">
                        {formatearFecha(postalActual.createdAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="h-2.5 w-full airmail-border" aria-hidden="true" />
              </article>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-14 px-4 border-2 border-dashed border-[#e6dccb] rounded-xl bg-[#fdf8f0]/60">
                <span aria-hidden="true" className="text-4xl mb-3">
                  🎅
                </span>
                <h3 className="font-serif text-xl font-bold text-[#1c1917] mb-2">
                  Tu postal de Santa aparecerá aquí
                </h3>
                <p className="text-sm sm:text-base text-[#57534e] max-w-md">
                  Completa el formulario con tu nombre, tu ciudad y tus deseos
                  navideños para recibir una respuesta desde el Polo Norte.
                </p>
              </div>
            )}
          </div>

          {/* Tab Panel 2: Cartas recientes */}
          <div
            id={recientesPanelId}
            role="tabpanel"
            aria-labelledby={recientesTabId}
            hidden={activeTab !== "recientes"}
          >
            {cargandoRecientes ? (
              <p className="text-center py-10 text-sm text-[#57534e]">
                Cargando cartas recientes del buzón...
              </p>
            ) : cartasRecientes.length === 0 ? (
              <div className="text-center py-12 px-4 border-2 border-dashed border-[#e6dccb] rounded-xl bg-[#fdf8f0]/60">
                <p className="font-serif text-lg font-bold text-[#1c1917] mb-1">
                  El buzón aún está esperando la primera carta
                </p>
                <p className="text-sm text-[#57534e]">
                  Envía tu carta desde el formulario para inaugurar la
                  correspondencia de hoy.
                </p>
              </div>
            ) : (
              <ul className="space-y-4">
                {cartasRecientes.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#e6dccb] bg-white p-4 sm:p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-serif font-bold text-base text-[#1c1917]">
                          {item.nombre}
                        </span>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#14532d]/10 text-[#14532d]">
                          {item.ciudad}
                        </span>
                      </div>
                      {item.createdAt && (
                        <span className="text-xs text-[#57534e]">
                          {formatearFecha(item.createdAt)}
                        </span>
                      )}
                    </div>

                    <div className="rounded-lg bg-[#fdf8f0] border-l-4 border-[#991b1b] p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#991b1b] mb-1">
                        Respuesta de Santa
                      </p>
                      <p className="text-sm text-[#1c1917] leading-relaxed">
                        {item.respuesta}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
