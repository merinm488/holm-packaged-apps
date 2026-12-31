import React from 'react'
import { request } from './requests.mjs'

const Context = React.createContext({})
export const useSession = () => React.useContext(Context)
export const useAuth = () => useSession().session?.member ?? null

export default function AuthContext({ children }) {
  const [result, setResult] = React.useState({})
  React.useEffect(() => {
    const controller = new AbortController()
    const next = location.pathname + location.search
    request(`/api/session?next=${encodeURIComponent(next)}`, { signal: controller.signal })
      .then(session => setResult({ session }))
      .catch(error => { if (error.name !== 'AbortError') setResult({ error: error.message }) })
    return () => controller.abort()
  }, [])
  return <Context.Provider value={result}>{children}</Context.Provider>
}
