import { type CategoryKind, categoryKind } from "@/categories"

export type Specialty = Exclude<CategoryKind, "koh">

export const maxSpecialties = 5

/** Technical names, which both languages use. In the order that the server keeps. */
export const specialtyLabels: Record<Specialty, string> = {
  web: "Web",
  pwn: "Pwn",
  rev: "Rev",
  crypto: "Crypto",
  forensics: "Forensics",
  osint: "OSINT",
  misc: "Misc",
  blockchain: "Blockchain",
  hardware: "Hardware",
  mobile: "Mobile",
  ai: "AI",
  programming: "Programming",
}

export const allSpecialties = Object.keys(specialtyLabels) as Specialty[]

/** Whether one of them is the category, however the organizers spell it. */
export const coversCategory = (specialties: Specialty[], category: string) =>
  specialties.some((specialty) => specialty === categoryKind(category))
