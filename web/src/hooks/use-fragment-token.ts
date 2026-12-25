import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

/** Takes the token in the fragment out of the URL. Only this page's memory keeps it. */
export function useFragmentToken() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  const tokenInUrl = hash.slice(1)
  const [storedToken, setStoredToken] = useState(tokenInUrl)

  useEffect(() => {
    if (!tokenInUrl) return
    setStoredToken(tokenInUrl)
    navigate(pathname, { replace: true })
  }, [tokenInUrl, pathname, navigate])

  return tokenInUrl || storedToken
}
