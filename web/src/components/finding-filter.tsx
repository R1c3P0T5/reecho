import { useLocation, useNavigate } from "react-router"

import { type Finding, findingStatuses } from "@/api"
import { SegmentedChoice } from "@/components/segmented-choice"
import { notClosed, withStatus } from "@/findings"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useText } from "@/i18n/language"

const choices = ["not-closed", ...findingStatuses] as const

export function FindingFilter({ findings }: { findings: Finding[] }) {
  const text = useText()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { status, searchFor } = useFindingFilter()
  return (
    <SegmentedChoice
      label={text.findingFilter}
      value={status ?? "not-closed"}
      choices={choices}
      labelOf={(choice) =>
        choice === "not-closed" ? text.notClosed : text.findingStatuses[choice]
      }
      countOf={(choice) =>
        choice === "not-closed"
          ? notClosed(findings).length
          : withStatus(findings, choice).length
      }
      onChange={(choice) =>
        navigate(
          {
            search: searchFor(choice === "not-closed" ? undefined : choice),
          },
          { replace: true, state }
        )
      }
    />
  )
}
