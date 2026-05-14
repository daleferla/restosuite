'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

const ESTADOS = {
  recibida:   { label: 'Recibida',   next: 'preparando', nextLabel: 'Iniciar preparación' },
  preparando: { label: 'Preparando', next: 'lista',      nextLabel: '✓ Marcar lista' },
  lista:      { label: 'Lista',      next: 'entregada',  nextLabel: 'Entregar' },
  entregada:  { label: 'Entregada',  next: null,         nextLabel: null },
}

function minutosDesde(fecha) {
  return Math.floor((Date.now() - new Date(fecha).getTime()) / 60000)
}

function timerColor(mins) {
  if (mins > 20) return 'bg-red-100 text-red-700'
  if (mins > 10) return 'bg-amber-100 text-amber-700'
  return 'bg-green-100 text-green-700'
}

export default function CocinaPage() {
  const [ordenes, setOrdenes] = useState([])
  const [error, setError] = useState(null)
  const [confirmando, setConfirmando] = useState(null) // id de orden a cancelar

  useEffect(() => {
    cargarOrdenes()

    const canal = supabase
      .channel('cocina-realtime')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'ordenes' },
        () => cargarOrdenes()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'orden_items' },
        () => cargarOrdenes()
      )
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [])

  async function cargarOrdenes() {
    const { data: ordenesData, error: errOrdenes } = await supabase
      .from('ordenes')
      .select('*, mesas(numero, nombre)')
      .in('estado', ['recibida', 'preparando', 'lista'])
      .order('created_at', { ascending: true })

    if (errOrdenes) { setError(errOrdenes.message); return }
    if (!ordenesData || ordenesData.length === 0) { setOrdenes([]); return }

    const ids = ordenesData.map(o => o.id)
    const { data: itemsData, error: errItems } = await supabase
      .from('orden_items')
      .select('*, productos(nombre)')
      .in('orden_id', ids)

    if (errItems) { setError(errItems.message); return }

    const ordenesConItems = ordenesData.map(o => ({
      ...o,
      orden_items: (itemsData || []).filter(i => i.orden_id === o.id)
    }))

    setOrdenes(ordenesConItems)
    setError(null)
  }

  async function avanzarEstado(orden) {
    const siguiente = ESTADOS[orden.estado]?.next
    if (!siguiente) return

    const { error: errUpdate } = await supabase
      .from('ordenes')
      .update({ estado: siguiente, updated_at: new Date().toISOString() })
      .eq('id', orden.id)

    if (errUpdate) { alert('Error al actualizar: ' + errUpdate.message); return }

    if (siguiente === 'lista') {
      await supabase.from('mesas').update({ estado: 'lista' }).eq('id', orden.mesa_id)
    
     // Crear notificación para el mesero
    const mesa = orden.mesas?.nombre || `Mesa ${orden.mesas?.numero ?? '?'}`
    await supabase.from('notificaciones').insert({
      orden_id: orden.id,
      mesa_id:  orden.mesa_id,
      mensaje:  `🔔 Orden lista — ${mesa} (${orden.orden_items?.length ?? ''} ítems)`
    })
  }
    
    if (siguiente === 'entregada') {
      await supabase.from('mesas').update({ estado: 'libre' }).eq('id', orden.mesa_id)
    }

    cargarOrdenes()
  }

  async function cancelarOrden(orden) {
    // Elimina ítems primero (por foreign key), luego la orden
    await supabase.from('orden_items').delete().eq('orden_id', orden.id)
    await supabase.from('ordenes').delete().eq('id', orden.id)

    // Libera la mesa
    await supabase.from('mesas').update({ estado: 'libre' }).eq('id', orden.mesa_id)

    setConfirmando(null)
    cargarOrdenes()
  }

  async function toggleItem(itemId, estadoActual) {
    await supabase
      .from('orden_items')
      .update({ listo: !estadoActual })
      .eq('id', itemId)
    cargarOrdenes()
  }

  const stats = {
    recibidas:  ordenes.filter(o => o.estado === 'recibida').length,
    preparando: ordenes.filter(o => o.estado === 'preparando').length,
    listas:     ordenes.filter(o => o.estado === 'lista').length,
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans">

      {/* Modal de confirmación de cancelación */}
      {confirmando && (() => {
        const orden = ordenes.find(o => o.id === confirmando)
        if (!orden) return null
        const mesa = orden.mesas?.nombre || `Mesa ${orden.mesas?.numero ?? '?'}`
        const enPrep = orden.estado === 'preparando'
        return (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
            <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-80 flex flex-col gap-4">
              <div className="text-center">
                <div className="text-3xl mb-2">{enPrep ? '⚠️' : '🗑️'}</div>
                <h3 className="font-semibold text-white text-base">
                  {enPrep ? 'Orden en preparación' : 'Cancelar orden'}
                </h3>
                <p className="text-gray-400 text-sm mt-1">
                  {enPrep
                    ? `La orden de ${mesa} ya está siendo preparada. ¿Confirmas la cancelación?`
                    : `¿Cancelar la orden de ${mesa}? Esta acción no se puede deshacer.`
                  }
                </p>
              </div>

              {/* Resumen de ítems */}
              <div className="bg-gray-800 rounded-lg p-3 flex flex-col gap-1">
                {orden.orden_items?.map(item => (
                  <div key={item.id} className="flex justify-between text-sm text-gray-300">
                    <span>{item.productos?.nombre}</span>
                    <span className="text-gray-500">×{item.cantidad}</span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmando(null)}
                  className="flex-1 py-2.5 rounded-lg border border-gray-600 text-gray-300 text-sm hover:bg-gray-800 transition-colors">
                  Volver
                </button>
                <button
                  onClick={() => cancelarOrden(orden)}
                  className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors">
                  Sí, cancelar
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold">🍳 Vista Cocina</span>
          <span className="text-xs text-green-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block animate-pulse"></span>
            en vivo
          </span>
        </div>
        <div className="flex gap-6">
          <div className="text-center">
            <div className="text-xl font-bold text-blue-400">{stats.recibidas}</div>
            <div className="text-xs text-gray-500">Nuevas</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-amber-400">{stats.preparando}</div>
            <div className="text-xs text-gray-500">Preparando</div>
          </div>
          <div className="text-center">
            <div className="text-xl font-bold text-green-400">{stats.listas}</div>
            <div className="text-xs text-gray-500">Listas</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-2 text-sm">
          ⚠ {error}
        </div>
      )}

      {/* Kanban */}
      <div className="grid grid-cols-3 gap-4 p-4">
        {['recibida', 'preparando', 'lista'].map(col => (
          <div key={col} className="flex flex-col gap-3">

            <div className={`text-center py-2 rounded-lg text-xs font-semibold tracking-wider ${
              col === 'recibida'    ? 'bg-blue-900/40 text-blue-300' :
              col === 'preparando'  ? 'bg-amber-900/40 text-amber-300' :
                                      'bg-green-900/40 text-green-300'
            }`}>
              {ESTADOS[col].label.toUpperCase()} · {ordenes.filter(o => o.estado === col).length}
            </div>

            {ordenes.filter(o => o.estado === col).map(orden => {
              const mins = minutosDesde(orden.created_at)
              const mesa = orden.mesas?.nombre || `Mesa ${orden.mesas?.numero ?? '?'}`
              const items = orden.orden_items || []
              const listos = items.filter(i => i.listo).length

              return (
                <div key={orden.id} className={`bg-gray-900 border rounded-xl p-4 flex flex-col gap-3 ${
                  col === 'recibida'    ? 'border-blue-800' :
                  col === 'preparando'  ? 'border-amber-800' :
                                          'border-green-700'
                }`}>

                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-white text-sm">{mesa}</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        #{orden.id.slice(-4).toUpperCase()} · {items.length} ítem{items.length !== 1 ? 's' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${timerColor(mins)}`}>
                        ⏱ {mins}m
                      </span>
                      {/* Botón cancelar — solo en recibida y preparando */}
                      {col !== 'lista' && (
                        <button
                          onClick={() => setConfirmando(orden.id)}
                          className="w-6 h-6 rounded-full bg-gray-800 hover:bg-red-900 text-gray-500 hover:text-red-400 text-xs flex items-center justify-center transition-colors"
                          title="Cancelar orden">
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <div className="text-xs text-gray-600 italic">Sin ítems</div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {items.map(item => (
                        <div key={item.id}
                          onClick={() => toggleItem(item.id, item.listo)}
                          className={`flex items-center gap-2 text-sm cursor-pointer rounded-lg px-3 py-2 transition-colors select-none ${
                            item.listo
                              ? 'bg-green-900/30 text-green-400'
                              : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                          }`}>
                          <span>{item.listo ? '✓' : '○'}</span>
                          <span className={`flex-1 ${item.listo ? 'line-through opacity-60' : ''}`}>
                            {item.productos?.nombre ?? 'Producto'}
                          </span>
                          <span className="text-xs text-gray-500 shrink-0">×{item.cantidad}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full transition-all duration-300"
                          style={{ width: `${(listos / items.length) * 100}%` }} />
                      </div>
                      <span className="text-xs text-gray-500 shrink-0">{listos}/{items.length}</span>
                    </div>
                  )}

                  {ESTADOS[orden.estado]?.next && (
                    <button
                      onClick={() => avanzarEstado(orden)}
                      className={`w-full py-2.5 rounded-lg text-sm font-medium transition-colors text-white ${
                        col === 'recibida'    ? 'bg-blue-600 hover:bg-blue-500' :
                        col === 'preparando'  ? 'bg-amber-500 hover:bg-amber-400' :
                                                'bg-green-600 hover:bg-green-500'
                      }`}>
                      {ESTADOS[orden.estado].nextLabel}
                    </button>
                  )}

                </div>
              )
            })}

            {ordenes.filter(o => o.estado === col).length === 0 && (
              <div className="text-center text-gray-700 text-sm py-10 border border-dashed border-gray-800 rounded-xl">
                Sin órdenes
              </div>
            )}

          </div>
        ))}
      </div>
    </div>
  )
}