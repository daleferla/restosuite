'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function NotificacionBar() {
  const [notifs, setNotifs] = useState([])

  useEffect(() => {
    cargarNoLeidas()

    const canal = supabase
      .channel('notif-mesero')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notificaciones' },
        (payload) => {
          setNotifs(prev => [payload.new, ...prev])
        }
      )
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [])

  async function cargarNoLeidas() {
    const { data } = await supabase
      .from('notificaciones')
      .select('*')
      .eq('leida', false)
      .order('created_at', { ascending: false })
    setNotifs(data || [])
  }

  async function marcarLeida(id) {
    await supabase.from('notificaciones').update({ leida: true }).eq('id', id)
    setNotifs(prev => prev.filter(n => n.id !== id))
  }

  async function marcarTodasLeidas() {
    await supabase.from('notificaciones').update({ leida: true }).eq('leida', false)
    setNotifs([])
  }

  if (notifs.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50 max-w-xs w-full">

      {/* Botón limpiar todo si hay más de 1 */}
      {notifs.length > 1 && (
        <button
          onClick={marcarTodasLeidas}
          className="self-end text-xs text-gray-400 hover:text-gray-600 underline">
          Limpiar todas ({notifs.length})
        </button>
      )}

      {notifs.slice(0, 3).map(n => (
        <div key={n.id}
          className="bg-gray-900 border border-green-700 text-white rounded-xl px-4 py-3 flex items-start gap-3 shadow-xl animate-bounce-once">
          <div className="text-green-400 text-lg mt-0.5">🔔</div>
          <div className="flex-1">
            <div className="text-sm font-medium">{n.mensaje}</div>
            <div className="text-xs text-gray-400 mt-0.5">
              {new Date(n.created_at).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
          <button
            onClick={() => marcarLeida(n.id)}
            className="text-gray-500 hover:text-white text-lg leading-none mt-0.5">
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}