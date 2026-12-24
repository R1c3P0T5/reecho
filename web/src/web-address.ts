/** Reads an address that a link may lead to. A user name in front of the host could pass for the host. */
export function webAddress(address: string) {
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return null
  }
  const isWeb = url.protocol === "https:" || url.protocol === "http:"
  return isWeb && !url.username && !url.password ? url : null
}
