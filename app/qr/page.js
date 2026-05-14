'use client'

import { useEffect, useState, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../../lib/supabase'

export default function QRPage() {
  const [mesas, setMesas] = useState([])
  const [seleccionada, setSeleccionada] = useState(null)
  const [baseUrl, setBaseUrl] = useState('')
  const printRef = useRef(null)

  useEffect(() => {
    setBaseUrl(window.location.origin)
    cargarMesas()
  }, [])

  async function cargarMesas() {
    const { data } = await supabase
      .from('mesas')
      .select('*')
      .order('numero')
    setMesas(data || [])
  }

  function nombreMesa(m) {
    return m.nombre || `Mesa ${m.numero}`
  }

  function urlMesa(m) {
    return `${baseUrl}/mesa/${m.numero}`
  }

  function imprimirMesa(mesa) {
    setSeleccionada(mesa)
    setTimeout(() => window.print(), 300)
  }

  function imprimirTodas() {
    setSeleccionada(null)
    setTimeout(() => window.print(), 300)
  }

  return (
    <>
      {/* ===== VISTA NORMAL (pantalla) ===== */}
      <div className="print:hidden min-h-screen bg-gray-50 font-sans">

        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Códigos QR por mesa</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Genera e imprime el QR de cada mesa — los clientes lo escanean para ver su orden
            </p>
          </div>
          <button
            onClick={imprimirTodas}
            className="flex items-center gap-2 bg-gray-900 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            🖨️ Imprimir todas
          </button>
        </div>

        {/* Grid de mesas */}
        <div className="p-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {mesas.map(mesa => (
            <div key={mesa.id}
              className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col items-center gap-3 hover:border-gray-400 hover:shadow-sm transition-all">

              {/* QR */}
              <div className="p-2 bg-white rounded-xl border border-gray-100">
                <QRCodeSVG
                  value={urlMesa(mesa)}
                  size={120}
                  level="M"
                  includeMargin={false}
                />
              </div>

              {/* Info mesa */}
              <div className="text-center">
                <div className="font-semibold text-gray-900 text-sm">{nombreMesa(mesa)}</div>
                <div className="text-xs text-gray-400 mt-0.5">{mesa.capacidad} personas</div>
                <div className="text-xs text-gray-300 mt-1 font-mono break-all">
                  /mesa/{mesa.numero}
                </div>
              </div>

              {/* Estado */}
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                mesa.estado === 'ocupada' ? 'bg-red-50 text-red-600' :
                mesa.estado === 'lista'   ? 'bg-green-50 text-green-600' :
                mesa.estado === 'reserva' ? 'bg-blue-50 text-blue-600' :
                                            'bg-gray-100 text-gray-500'
              }`}>
                {mesa.estado === 'ocupada' ? '● Ocupada' :
                 mesa.estado === 'lista'   ? '● Lista' :
                 mesa.estado === 'reserva' ? '● Reservada' : '○ Libre'}
              </span>

              {/* Acciones */}
              <div className="flex gap-2 w-full">
                <button
                  onClick={() => imprimirMesa(mesa)}
                  className="flex-1 text-xs py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
                  🖨️ Imprimir
                </button>
                <button
                  onClick={() => window.open(urlMesa(mesa), '_blank')}
                  className="flex-1 text-xs py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
                  👁️ Ver
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Instrucciones */}
        <div className="px-6 pb-8">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700 flex flex-col gap-1.5">
            <div className="font-medium">¿Cómo usar los QR?</div>
            <div>① Imprime esta página o cada QR individualmente</div>
            <div>② Coloca el QR en cada mesa (enmarcado, en un porta-menú o pegado en la mesa)</div>
            <div>③ El cliente escanea con su teléfono y ve el estado de su orden en tiempo real</div>
            <div>④ El mesero escanea desde la app para abrir directamente la carta con esa mesa pre-seleccionada</div>
          </div>
        </div>
      </div>

      {/* ===== VISTA DE IMPRESIÓN ===== */}
      <div className="hidden print:block" ref={printRef}>
        <style>{`
          @media print {
            @page { size: A4; margin: 1cm; }
            body { margin: 0; }
          }
        `}</style>

        {/* Impresión de una sola mesa */}
        {seleccionada && (
          <div className="flex flex-col items-center justify-center min-h-screen gap-6">
            <PrintQR mesa={seleccionada} url={urlMesa(seleccionada)} nombre={nombreMesa(seleccionada)} />
          </div>
        )}

        {/* Impresión de todas las mesas — 4 por fila */}
        {!seleccionada && (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:'1cm' }}>
            {mesas.map(m => (
              <PrintQR key={m.id} mesa={m} url={urlMesa(m)} nombre={nombreMesa(m)} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

// Componente para la versión impresa de cada QR
function PrintQR({ mesa, url, nombre }) {
  return (
    <div style={{
      border: '1px solid #ddd',
      borderRadius: '12px',
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '10px',
      breakInside: 'avoid',
      backgroundColor: '#fff'
    }}>
      {/* Logo / nombre del local */}
      <div style={{ fontSize: '11px', fontWeight: '600', color: '#111', letterSpacing: '0.5px' }}>
        RESTOSUITE
      </div>

      {/* QR grande para impresión */}
      <QRCodeSVG
        value={url}
        size={160}
        level="H"
        includeMargin={true}
      />

      {/* Nombre de la mesa */}
      <div style={{ fontSize: '16px', fontWeight: '700', color: '#111', textAlign: 'center' }}>
        {nombre}
      </div>

      {/* Instrucción */}
      <div style={{ fontSize: '9px', color: '#888', textAlign: 'center', lineHeight: '1.4' }}>
        Escanea para ver el estado de tu orden
      </div>

      {/* URL pequeña */}
      <div style={{ fontSize: '8px', color: '#bbb', fontFamily: 'monospace' }}>
        {url.replace('https://', '').replace('http://', '')}
      </div>
    </div>
  )
}