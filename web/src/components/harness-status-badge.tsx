"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { harnessClient, type HarnessHealth } from "@/lib/harness-client"
import { cn } from "@/lib/utils"

export function HarnessStatusBadge() {
  const [health, setHealth] = useState<HarnessHealth | null>(null)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    harnessClient
      .health()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null))
      .finally(() => setChecked(true))
  }, [])

  if (!checked) return <Badge variant="secondary">Connecting to seller-harness...</Badge>
  if (!health) return <Badge variant="secondary" className="bg-amber-100 text-amber-800">UI standalone · start seller-harness on :3001</Badge>

  return (
    <Badge
      variant="secondary"
      className={cn(
        health.mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
      )}
    >
      {health.mode === "live" ? "LIVE OpenAI" : "MOCK mode"} · {health.decisionModel} + {health.responseModel}
    </Badge>
  )
}
