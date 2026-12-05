"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Hand, Timer } from "lucide-react"

import { BottleFill, GameStage, GameVisual } from "@/components/game-visual"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { TemplateId } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

const TARGET = 75

function toneForTemplate(template: TemplateId): "sky" | "sunset" | "lilac" {
  if (template === "cap-toss") return "sunset"
  if (template === "case-match") return "lilac"
  return "sky"
}

export function PlayablePreview({
  duration,
  template = "perfect-fill",
  cueText,
  targetLabel,
  minScoreToWin = 75,
  onScore,
  className,
}: {
  duration: number
  template?: TemplateId
  cueText?: string
  targetLabel?: string
  minScoreToWin?: number
  onScore?: (score: number) => void
  className?: string
}) {
  const [level, setLevel] = useState(0)
  const [state, setState] = useState<"idle" | "active" | "stopped">("idle")
  const [score, setScore] = useState(0)
  const raf = useRef(0)
  const levelRef = useRef(0)

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    setState("stopped")
    const nextScore = Math.round(Math.max(0, 100 - Math.abs(levelRef.current - TARGET) * 4))
    setScore(nextScore)
    onScore?.(nextScore)
  }, [onScore])

  useEffect(() => {
    if (state !== "active") return
    const start = performance.now()
    const tick = (t: number) => {
      const next = Math.min(100, ((t - start) / 2600) * 100)
      levelRef.current = next
      setLevel(next)
      if (next >= 100) return stop()
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [state, stop])

  const onTap = () => {
    if (state === "idle") {
      setState("active")
    } else if (state === "active") {
      stop()
    } else {
      setLevel(0)
      setScore(0)
      setState("idle")
    }
  }

  const won = state === "stopped" && score >= minScoreToWin

  return (
    <GameStage tone={toneForTemplate(template)} className={cn("h-[380px] rounded-2xl", className)}>
      <div className="flex items-center justify-between p-3">
        <Badge className={cn("h-8 rounded-full px-3 text-sm", won ? "bg-emerald-700" : "bg-sky-900/75")}>
          Score <b className="ml-1 text-base">{score}</b>
          {state === "stopped" && <span className="ml-1 text-[10px]">({won ? "WIN" : `<${minScoreToWin}`})</span>}
        </Badge>
        <Badge className="h-8 gap-1 rounded-full bg-sky-900/75 px-3 text-sm">
          <Timer className="size-4" /> {duration}s
        </Badge>
      </div>
      {cueText && (
        <p className="mx-auto w-fit rounded-full bg-black/25 px-3 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
          {cueText}{targetLabel ? ` · ${targetLabel}` : ""}
        </p>
      )}
      <div className="flex justify-center pt-2">
        {template === "perfect-fill" ? (
          <BottleFill level={level} target={TARGET} size="sm" />
        ) : (
          <div className="flex flex-col items-center gap-2 pt-2">
            <div className="origin-center scale-75">
              <GameVisual template={template} level={level} size="sm" />
            </div>
            <div className="h-2.5 w-40 overflow-hidden rounded-full bg-white/40">
              <div className="h-full bg-white transition-none" style={{ width: `${level}%` }} />
            </div>
          </div>
        )}
      </div>
      <Button
        onClick={onTap}
        size="lg"
        className="absolute bottom-4 left-1/2 h-11 -translate-x-1/2 rounded-full border-4 border-white bg-sky-700 px-6 text-sm font-bold shadow-lg hover:bg-sky-800"
      >
        <Hand className="size-4" />
        {state === "idle" ? "Tap to start" : state === "active" ? "Tap to stop!" : "Play again"}
      </Button>
    </GameStage>
  )
}
