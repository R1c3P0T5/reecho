import { createContext, useContext } from "react"

/** Set inside SharedMemberCard. */
export const SharesMemberCard = createContext(false)

export const useSharesMemberCard = () => useContext(SharesMemberCard)
