'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '../../../lib/supabase'

const PASOS = [
  { estado: 'recibida',   icon: '📋', label: 'Pedido recibido',      sub: 'Tu orden fue registrada' },
  { estado: 'preparando', icon: '👨‍🍳', label: 'En preparación',       sub: 'Cocina está trabajando' },
  { estado: 'lista',      icon: '✅', label: '¡Listo para entregar!', sub: 'El mesero lo llevará' },
  { estado: 'entregada',  icon: '🎉', label: 'Entregado',             sub: '¡Buen provecho!' },
]

function fmt(n) { return n?.toLocaleString('es-CL') }

export default function MesaClientePage() {
  const { id } = useParams()
  const [orden, setOrden]   = useState(null)
  const [mesa, setMesa]     = useState(null)
  const [items, setItems]   = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    cargarDatos()

    // Realtime — cuando la orden cambia de estado, el cliente lo ve al instante
    const canal = supabase
      .channel(`mesa-${id}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'ordenes' },
        () => cargarDatos()
      )
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [id])

  async function cargarDatos() {
    // Buscar la mesa por número
    const { data: mesaData } = await supabase
      .from('mesas')
      .select('*')
      .eq('numero', id)
      .single()

    if (!mesaData) { setLoading(false); return }
    setMesa(mesaData)

    // Buscar la orden activa de esa mesa
    const { data: ordenData } = await supabase
      .from('ordenes')
      .select('*')
      .eq('mesa_id', mesaData.id)
      .in('estado', ['recibida', 'preparando', 'lista'])
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!ordenData) { setOrden(null); setLoading(false); return }
    setOrden(ordenData)

    // Traer ítems de la orden
    const { data: itemsData } = await supabase
      .from('orden_items')
      .select('*, productos(nombre, precio)')
      .eq('orden_id', ordenData.id)

    setItems(itemsData || [])
    setLoading(false)
  }

  const pasoActual = PASOS.findIndex(p => p.estado === orden?.estado)
  const totalBruto = items.reduce((s, i) => s + i.precio_unit * i.cantidad, 0)
  const neto       = Math.round(totalBruto / 1.19)
  const iva        = totalBruto - neto

  if (loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-gray-400 text-sm">Cargando...</div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-8 px-4">
      <div className="w-full max-w-sm flex flex-col gap-4">

        {/* Header restaurante */}
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">RestoSuite</div>
          <div className="text-sm text-gray-500 mt-1">
            {mesa ? (mesa.nombre || `Mesa ${mesa.numero}`) : `Mesa ${id}`}
          </div>
        </div>

        {/* Sin orden activa */}
        {!orden && (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center flex flex-col gap-3">
            <div className="text-5xl">🍽️</div>
            <div className="font-medium text-gray-700">Sin orden activa</div>
            <div className="text-sm text-gray-400">
              Tu mesero registrará tu pedido en breve. Esta página se actualizará automáticamente.
            </div>
          </div>
        )}

        {/* Orden activa */}
        {orden && (
          <>
            {/* Chip de estado principal */}
            <div className={`rounded-2xl p-5 text-center flex flex-col gap-2 ${
              orden.estado === 'lista'
                ? 'bg-green-500 text-white'
                : orden.estado === 'preparando'
                ? 'bg-amber-50 border border-amber-200'
                : 'bg-blue-50 border border-blue-200'
            }`}>
              <div className="text-4xl">{PASOS[pasoActual]?.icon}</div>
              <div className={`font-semibold text-lg ${orden.estado === 'lista' ? 'text-white' : 'text-gray-800'}`}>
                {PASOS[pasoActual]?.label}
              </div>
              <div className={`text-sm ${orden.estado === 'lista' ? 'text-green-100' : 'text-gray-500'}`}>
                {PASOS[pasoActual]?.sub}
              </div>
            </div>

            {/* Timeline de pasos */}
            <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col gap-0">
              {PASOS.filter(p => p.estado !== 'entregada').map((paso, idx) => {
                const hecho   = idx < pasoActual
                const activo  = idx === pasoActual
                const pending = idx > pasoActual
                return (
                  <div key={paso.estado} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0 ${
                        hecho  ? 'bg-green-500 text-white' :
                        activo ? 'bg-blue-500 text-white animate-pulse' :
                                 'bg-gray-100 text-gray-400'
                      }`}>
                        {hecho ? '✓' : idx + 1}
                      </div>
                      {idx < 2 && (
                        <div className={`w-0.5 h-6 my-1 ${hecho ? 'bg-green-300' : 'bg-gray-200'}`} />
                      )}
                    </div>
                    <div className="pt-1.5 pb-4">
                      <div className={`text-sm font-medium ${pending ? 'text-gray-400' : 'text-gray-800'}`}>
                        {paso.label}
                      </div>
                      {activo && (
                        <div className="text-xs text-gray-500 mt-0.5">{paso.sub}</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Detalle del pedido */}
            <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col gap-3">
              <div className="text-sm font-semibold text-gray-700">Tu pedido</div>
              <div className="flex flex-col gap-2">
                {items.map(item => (
                  <div key={item.id} className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                        item.listo ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {item.listo ? '✓' : '○'}
                      </span>
                      <span className="text-sm text-gray-700">{item.productos?.nombre}</span>
                      <span className="text-xs text-gray-400">×{item.cantidad}</span>
                    </div>
                    <span className="text-sm text-gray-600">${fmt(item.precio_unit * item.cantidad)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 pt-2 flex flex-col gap-1">
                <div className="flex justify-between text-xs text-gray-400">
                  <span>Neto</span><span>${fmt(neto)}</span>
                </div>
                <div className="flex justify-between text-xs text-gray-400">
                  <span>IVA 19% (incluido)</span><span>${fmt(iva)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-gray-800 pt-1">
                  <span>Total</span><span>${fmt(totalBruto)}</span>
                </div>
              </div>
            </div>

            {/* Nota actualización */}
            <div className="text-center text-xs text-gray-400">
              Esta página se actualiza automáticamente
            </div>
          </>
        )}

      </div>
    </div>
  )
}