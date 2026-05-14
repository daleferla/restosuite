'use client'

export default function CarritoPanel({ items, onCambiarCantidad, onEnviar, mesa }) {
  // El precio ya incluye IVA — se desglosa hacia atrás
  const totalBruto = items.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const neto       = Math.round(totalBruto / 1.19)
  const iva        = totalBruto - neto
  const fmt        = (n) => n.toLocaleString('es-CL')

  return (
    <div className="flex flex-col h-full">

      <div className="p-4 border-b border-gray-100 flex items-center justify-between">
        <h2 className="font-semibold text-gray-800">Pedido</h2>
        <span className={`text-xs px-2 py-1 rounded-full ${mesa === '— Sin mesa —' ? 'bg-red-50 text-red-400' : 'bg-blue-50 text-blue-700'}`}>
          {mesa}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {items.length === 0 ? (
          <div className="text-center text-gray-400 text-sm mt-8">
            <div className="text-4xl mb-2">🛒</div>
            Agrega productos<br/>desde la carta
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} className="flex items-center gap-2 py-2 border-b border-gray-50">
              <span className="flex-1 text-xs text-gray-700">{item.nombre}</span>
              <div className="flex items-center gap-1">
                <button onClick={() => onCambiarCantidad(item.id, -1)}
                  className="w-5 h-5 rounded border border-gray-200 text-xs flex items-center justify-center hover:bg-gray-100">−</button>
                <span className="text-xs font-medium w-4 text-center">{item.cantidad}</span>
                <button onClick={() => onCambiarCantidad(item.id, 1)}
                  className="w-5 h-5 rounded border border-gray-200 text-xs flex items-center justify-center hover:bg-gray-100">+</button>
              </div>
              <span className="text-xs text-gray-500 w-16 text-right">${fmt(item.precio * item.cantidad)}</span>
            </div>
          ))
        )}
      </div>

      {items.length > 0 && (
        <div className="p-4 border-t border-gray-100 flex flex-col gap-2">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Neto</span><span>${fmt(neto)}</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>IVA 19% (incluido)</span><span>${fmt(iva)}</span>
          </div>
          <div className="flex justify-between text-sm font-semibold border-t border-gray-100 pt-2">
            <span>Total</span>
            <span className="text-red-500">${fmt(totalBruto)}</span>
          </div>
          <button onClick={onEnviar}
            className="mt-1 w-full bg-red-500 hover:bg-red-600 text-white rounded-lg py-2.5 text-sm font-medium transition-colors">
            Enviar a cocina →
          </button>
        </div>
      )}
    </div>
  )
}