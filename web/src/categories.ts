import {
  BlocksIcon,
  BracesIcon,
  BugIcon,
  CpuIcon,
  CrownIcon,
  GlobeIcon,
  HardDriveIcon,
  MapPinIcon,
  RewindIcon,
  ShapesIcon,
  SigmaIcon,
  SmartphoneIcon,
  SparklesIcon,
  TagIcon,
} from "lucide-react"

import type { Challenge } from "@/api"

export const isSameCategory = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase()

/** The category as the list spells it, if the list has it. */
export const knownCategory = (category: string, categories: string[]) =>
  categories.find((known) => isSameCategory(known, category)) ?? category

const commonCategories = ["web", "pwn", "rev", "crypto", "forensics", "misc"]

const categoryKinds = {
  web: { Icon: GlobeIcon, spellings: ["web", "web exploitation"] },
  pwn: {
    Icon: BugIcon,
    spellings: ["pwn", "pwnable", "binary", "binary exploitation"],
  },
  rev: {
    Icon: RewindIcon,
    spellings: ["rev", "reverse", "reversing", "reverse engineering"],
  },
  crypto: { Icon: SigmaIcon, spellings: ["crypto", "cryptography"] },
  forensics: { Icon: HardDriveIcon, spellings: ["forensics", "forensic"] },
  osint: { Icon: MapPinIcon, spellings: ["osint"] },
  misc: { Icon: ShapesIcon, spellings: ["misc", "miscellaneous"] },
  blockchain: { Icon: BlocksIcon, spellings: ["blockchain"] },
  hardware: { Icon: CpuIcon, spellings: ["hardware"] },
  mobile: { Icon: SmartphoneIcon, spellings: ["mobile"] },
  ai: { Icon: SparklesIcon, spellings: ["ai"] },
  programming: { Icon: BracesIcon, spellings: ["ppc", "programming"] },
  koh: { Icon: CrownIcon, spellings: ["koh", "king of the hill"] },
}

export type CategoryKind = keyof typeof categoryKinds

export const categoryKind = (category: string) =>
  (Object.keys(categoryKinds) as CategoryKind[]).find((kind) =>
    categoryKinds[kind].spellings.some((spelling) =>
      isSameCategory(spelling, category)
    )
  )

export function categoryIcon(category: string) {
  const kind = categoryKind(category)
  return kind ? categoryKinds[kind].Icon : TagIcon
}

/** The categories to offer: those of the competition, then the common ones. */
export const suggestedCategories = (categories: string[]) => [
  ...categories,
  ...commonCategories.filter(
    (common) => !categories.some((known) => isSameCategory(known, common))
  ),
]

export function categoriesOf(challenges: Challenge[]) {
  const names = challenges.map(({ category }) => category).filter(Boolean)
  return [...new Set(names.map((name) => knownCategory(name, names)))].sort(
    (one, other) => one.localeCompare(other)
  )
}
