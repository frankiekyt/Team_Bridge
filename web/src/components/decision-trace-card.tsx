"use client"

import { useState } from "react"
import { ChevronDown, ChevronUp, ShieldAlert, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { DecisionAnswer, DecisionTrace, HarnessHealth } from "@/lib/harness-client"
import { cn } from "@/lib/utils"

function answerMetric(a: DecisionAnswer) {
  if (a.type === "predicate") return `p=${(a.probability ?? 0).toFixed(2)}`
  if (a.type === "choice") return `${a.choice ?? "-"} (c=${(a.confidence ?? 0).toFixed(2)})`
  return "refusal"
}

function answerPassed(a: DecisionAnswer) {
  if (a.type === "predicate") {
    return a.name === "needs_clarification" ? (a.probability ?? 1) < 0.5 : (a.probability ?? 0) >= 0.5
  }
  const minConf = a.name === "game_template" ? 0.65 : 0
  return a.type === "choice" && a.choice !== "other" && (a.confidence ?? 0) >= minConf
}

export function DecisionTraceCard({
  trace,
  health,
  defaultOpen = false,
}: {
  trace: DecisionTrace
  health: HarnessHealth | null
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const blocked = !trace.policySafe || !trace.fitsTemplate
  const manual = trace.requiresManualTemplatePick

  return (
    <Card
      className={cn(
        "gap-0 rounded-2xl py-2.5 shadow-xs",
        blocked ? "border-destructive/40 bg-red-50/70" : "border-emerald-200/80 bg-emerald-50/40"
      )}
    >
      <CardContent className="space-y-2 px-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            {blocked ? (
              <ShieldAlert className="size-4 text-destructive" />
            ) : (
              <ShieldCheck className="size-4 text-emerald-600" />
            )}
            <span>{health?.decisionModel ?? "gpt-6-luna"}</span>
            <Badge
              variant="secondary"
              className={cn(
                "h-4 px-1.5 text-[9px] font-bold",
                blocked
                  ? "bg-red-100 text-red-700"
                  : manual
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
              )}
            >
              {blocked ? "BLOCKED" : manual ? "MANUAL PICK" : "SAFE · PASS"}
            </Badge>
          </span>
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            {open ? "Hide" : "6 gates"}
            {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </span>
        </button>

        {open && (
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
            {trace.answers.map((a) => {
              const ok = answerPassed(a)
              return (
                <div
                  key={a.name}
                  className="flex items-center justify-between rounded-lg border bg-background/90 px-2 py-1"
                >
                  <span className="truncate font-mono text-muted-foreground">{a.name}</span>
                  <span className={cn("ml-1 shrink-0 font-mono font-semibold", ok ? "text-emerald-700" : "text-red-600")}>
                    {answerMetric(a)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
