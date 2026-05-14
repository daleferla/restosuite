import { supabase } from '../lib/supabase'

export default async function Home() {
  const { data, error } = await supabase
    .from('mesas')
    .select('*')

  return (
    <main style={{padding: '2rem'}}>
      <h1>RestoSuite — conexión Supabase</h1>
      <p>Mesas en BD: {data ? data.length : 'error'}</p>
      {error && <p style={{color:'red'}}>{error.message}</p>}
    </main>
  )
}