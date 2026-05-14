'use client'

export default function ProductoCard({ producto, onAgregar }) {
  const precio = producto.precio.toLocaleString('es-CL')

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 hover:border-red-400 hover:shadow-md transition-all cursor-pointer relative group"
      onClick={() => onAgregar(producto)}>

      {!producto.disponible && (
        <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
          <span className="text-gray-400 text-sm font-medium">No disponible</span>
        </div>
      )}

      <button className="absolute top-3 right-3 w-7 h-7 bg-red-500 text-white rounded-full text-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => { e.stopPropagation(); onAgregar(producto) }}>
        +
      </button>

      <h3 className="font-medium text-gray-900 text-sm mb-1 pr-8">{producto.nombre}</h3>
      <p className="text-gray-400 text-xs mb-3 leading-relaxed">{producto.descripcion}</p>
      <p className="text-red-500 font-semibold text-sm">${precio}</p>
    </div>
  )
}