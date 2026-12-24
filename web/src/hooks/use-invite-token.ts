import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

/** Takes the token out of the address. Only this page's memory keeps it. */
export function useInviteToken() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  const inAddress = hash.slice(1)
  const [taken, setTaken] = useState(inAddress)

  useEffect(() => {
    if (!inAddress) return
    setTaken(inAddress)
    navigate(pathname, { replace: true })
  }, [inAddress, pathname, navigate])

  return inAddress || taken
}
