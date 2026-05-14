'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import ProductoCard from '../../components/ProductoCard'
import CarritoPanel from '../../components/CarritoPanel'
import NotificacionBar from './NotificacionBar'

export default function CartaPage() {
  const [categorias, setCategorias] = useState([])
  const [productos, setProductos] = useState([])
  const [mesas, setMesas] = useState([])
  const [mesaSeleccionada, setMesaSeleccionada] = useState(null)
  const [catActiva, setCatActiva] = useState('todas')
  const [carrito, setCarrito] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [exito, setExito] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  useEffect(() => {
    async function cargarDatos() {
      const [
        { data: cats },
        { data: prods },
        { data: mesasData }
      ] = await Promise.all([
        supabase.from('categorias').select('*').order('orden'),
        supabase.from('productos').select('*, categorias(nombre, emoji)'),
        supabase.from('mesas').select('*').order('numero')
      ])

      setCategorias(cats || [])
      setProductos(prods || [])
      setMesas(mesasData || [])
    }

    cargarDatos()
  }, [])

  const productosFiltrados =
    catActiva === 'todas'
      ? productos
      : productos.filter(p => p.categoria_id === catActiva)

  function agregarAlCarrito(producto) {
    setCarrito(prev => {
      const existe = prev.find(i => i.id === producto.id)

      if (existe) {
        return prev.map(i =>
          i.id === producto.id
            ? { ...i, cantidad: i.cantidad + 1 }
            : i
        )
      }

      return [...prev, { ...producto, cantidad: 1 }]
    })
  }

  function cambiarCantidad(id, delta) {
    setCarrito(prev =>
      prev
        .map(i =>
          i.id === id
            ? { ...i, cantidad: i.cantidad + delta }
            : i
        )
        .filter(i => i.cantidad > 0)
    )
  }

  async function enviarOrden() {
    if (carrito.length === 0 || enviando) return

    if (!mesaSeleccionada) {
      setErrorMsg('Debes seleccionar una mesa antes de enviar.')
      return
    }

    setEnviando(true)
    setErrorMsg(null)

    try {
      const total = carrito.reduce(
        (s, i) => s + i.precio * i.cantidad,
        0
      )

      const { data: orden, error: errorOrden } = await supabase
        .from('ordenes')
        .insert({
          mesa_id: mesaSeleccionada.id,
          total,
          estado: 'recibida'
        })
        .select()
        .single()

      if (errorOrden || !orden) {
        setErrorMsg(
          'Error al crear orden: ' +
            (errorOrden?.message || 'respuesta vacía')
        )
        setEnviando(false)
        return
      }

      const { error: errorItems } = await supabase
        .from('orden_items')
        .insert(
          carrito.map(i => ({
            orden_id: orden.id,
            producto_id: i.id,
            cantidad: i.cantidad,
            precio_unit: i.precio
          }))
        )

      if (errorItems) {
        setErrorMsg('Error al guardar ítems: ' + errorItems.message)
        setEnviando(false)
        return
      }

      setCarrito([])
      setMesaSeleccionada(null)
      setExito(true)
      setTimeout(() => setExito(false), 3000)
    } catch (e) {
      setErrorMsg('Error inesperado: ' + e.message)
    }

    setEnviando(false)
  }

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      {exito && (
        <div className="fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg text-sm shadow-lg z-50">
          ✓ Orden enviada — {mesaSeleccionada?.nombre || ''}
        </div>
      )}

      {errorMsg && (
        <div
          className="fixed top-4 left-4 right-60 bg-red-100 border border-red-300 text-red-700 px-4 py-3 rounded-lg text-sm z-50 cursor-pointer"
          onClick={() => setErrorMsg(null)}
        >
          ⚠ {errorMsg} &nbsp;
          <span className="underline">cerrar</span>
        </div>
      )}

      {/* Sidebar categorías */}
      <aside className="w-32 bg-white border-r border-gray-100 flex flex-col py-4 shrink-0">
        <div className="px-3 text-xs font-medium text-gray-400 mb-2">
          CATEGORÍAS
        </div>

        <button
          onClick={() => setCatActiva('todas')}
          className={`px-3 py-2 text-left text-sm border-l-2 transition-colors ${
            catActiva === 'todas'
              ? 'border-red-500 text-red-500 bg-red-50 font-medium'
              : 'border-transparent text-gray-500 hover:bg-gray-50'
          }`}
        >
          Todos
        </button>

        {categorias.map(cat => (
          <button
            key={cat.id}
            onClick={() => setCatActiva(cat.id)}
            className={`px-3 py-2 text-left text-sm border-l-2 transition-colors ${
              catActiva === cat.id
                ? 'border-red-500 text-red-500 bg-red-50 font-medium'
                : 'border-transparent text-gray-500 hover:bg-gray-50'
            }`}
          >
            {cat.emoji} {cat.nombre}
          </button>
        ))}
      </aside>

      {/* Grid productos */}
      <main className="flex-1 overflow-y-auto p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-800">
              Carta digital
            </h1>

            <p className="text-sm text-gray-400">
              {productosFiltrados.length} productos
            </p>
          </div>

          {/* Selector mesa */}
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">
              Mesa:
            </span>

            <select
              value={mesaSeleccionada?.id || ''}
              onChange={e => {
                const mesa = mesas.find(
                  m => m.id === e.target.value
                )

                setMesaSeleccionada(mesa || null)
              }}
              className={`border rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-300 ${
                !mesaSeleccionada
                  ? 'border-red-300 text-gray-400'
                  : 'border-gray-200 text-gray-800'
              }`}
            >
              <option value="">
                — Seleccionar mesa —
              </option>

              {mesas.map(m => (
                <option key={m.id} value={m.id}>
                  {m.nombre || `Mesa ${m.numero}`} · {m.capacidad} pers.
                </option>
              ))}
            </select>

            <a
              href="/qr"
              target="_blank"
              className="text-xs text-gray-400 hover:text-gray-600 underline"
            >
              Ver QR mesas
            </a>
          </div>
        </div>

        {productos.length === 0 ? (
          <div className="text-center text-gray-400 mt-16">
            Cargando carta...
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {productosFiltrados.map(p => (
              <ProductoCard
                key={p.id}
                producto={p}
                onAgregar={agregarAlCarrito}
              />
            ))}
          </div>
        )}
      </main>

      {/* Panel carrito */}
      <aside className="w-60 bg-white border-l border-gray-100 shrink-0">
        <CarritoPanel
          items={carrito}
          onCambiarCantidad={cambiarCantidad}
          onEnviar={enviando ? () => {} : enviarOrden}
          mesa={
            mesaSeleccionada
              ? (
                  mesaSeleccionada.nombre ||
                  `Mesa ${mesaSeleccionada.numero}`
                )
              : '— Sin mesa —'
          }
        />
      </aside>

      <NotificacionBar />
    </div>
  )
}