import CorrespondenciaSanta from "@/components/CorrespondenciaSanta";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fdf8f0]">
      <header className="border-b border-[#e6dccb] bg-white/80 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-[#991b1b]">
                Servicio Postal del Polo Norte
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c1917] tracking-tight mt-1">
                La Correspondencia de Santa
              </h1>
            </div>
            <p className="text-sm sm:text-base text-[#57534e] max-w-md">
              Envía tu carta navideña y recibe al instante una postal oficial de
              Santa Claus y sus elfos.
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <CorrespondenciaSanta />
      </main>

      <footer className="border-t border-[#e6dccb] py-5 text-center text-xs sm:text-sm text-[#57534e]">
        <div className="max-w-6xl mx-auto px-4">
          Taller de Cartas del Polo Norte · Listo para volar con Rodolfo y el trineo
        </div>
      </footer>
    </div>
  );
}
