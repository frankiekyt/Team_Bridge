"use client"

import { useState } from "react"
import { AlertTriangle, Check, Loader2, Pencil, Rocket, Sparkles, XCircle } from "lucide-react"

import { BottleFill, GameStage, GameVisual } from "@/components/game-visual"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { DiscoveryQuestion, GenerationStep, StudioDuration } from "@/lib/harness-client"
import { templates, type Difficulty, type TemplateId } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

export type StudioCfg = {
  duration: StudioDuration
  difficulty: Difficulty
  reward: boolean
  value: number
  quantity: number
  minScoreToWin: number
}

export function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
        <Sparkles className="size-4" />
      </div>
      <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-background px-3 py-2 text-sm shadow-xs ring-1 ring-border">
        {children}
      </div>
    </div>
  )
}

export function MeBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
        {children}
      </div>
    </div>
  )
}

export function CardShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("ml-10", className)}>{children}</div>
}

export function SurveyCard({
  questions,
  loading,
  done,
  answers,
  busy,
  onDone,
}: {
  questions: DiscoveryQuestion[]
  loading?: boolean
  done: boolean
  answers: string[]
  busy: boolean
  onDone: (a: string[]) => void
}) {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  if (loading && questions.length === 0) {
    return (
      <CardShell>
        <Card className="gap-2 rounded-2xl py-4">
          <CardContent className="flex items-center gap-2 px-4 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            Generating product-specific discovery questions with AI...
          </CardContent>
        </Card>
      </CardShell>
    )
  }
  if (questions.length === 0) return null
  const q = questions[Math.min(i, questions.length - 1)]

  if (done) {
    return (
      <CardShell>
        <Card className="gap-1 rounded-2xl py-3 opacity-80">
          <CardContent className="space-y-1 px-4 text-xs">
            {questions.map((s, k) => (
              <p key={s.id} className="flex justify-between gap-2">
                <span className="text-muted-foreground">{s.question}</span>
                <span className="shrink-0 font-medium">{answers[k] || "Skipped"}</span>
              </p>
            ))}
          </CardContent>
        </Card>
      </CardShell>
    )
  }

  return (
    <CardShell>
      <Card className="gap-3 rounded-2xl py-4">
        <CardHeader className="px-4">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="text-[10px]">
              AI discovery · {i + 1} of {questions.length}
            </Badge>
            <div className="flex gap-1">
              {questions.map((s, k) => (
                <span key={s.id} className={cn("h-1.5 w-5 rounded-full", k <= i ? "bg-primary" : "bg-muted")} />
              ))}
            </div>
          </div>
          <CardTitle className="pt-1 text-base">{q.question}</CardTitle>
        </CardHeader>
        <CardContent className="px-4">
          <RadioGroup
            disabled={busy}
            value={picked[i] ?? ""}
            onValueChange={(v) => {
              const next = [...picked]
              next[i] = v
              setPicked(next)
              if (i < questions.length - 1) setTimeout(() => setI(i + 1), 180)
              else setTimeout(() => onDone(next), 180)
            }}
            className="gap-2"
          >
            {q.options.map((o) => (
              <Label
                key={o}
                htmlFor={`${q.id}-${o}`}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 font-normal",
                  picked[i] === o && "border-primary bg-accent"
                )}
              >
                <RadioGroupItem value={o} id={`${q.id}-${o}`} />
                {o}
              </Label>
            ))}
          </RadioGroup>
        </CardContent>
        <CardFooter className="justify-between px-4 text-xs text-muted-foreground">
          <span>Or just type your goal below</span>
          <button
            type="button"
            disabled={busy}
            className="font-medium text-primary"
            onClick={() => (i < questions.length - 1 ? setI(i + 1) : onDone(picked))}
          >
            Skip
          </button>
        </CardFooter>
      </Card>
    </CardShell>
  )
}

export function TemplatePicker({
  selected,
  fits,
  busy,
  onPick,
}: {
  selected: TemplateId | null
  fits: Record<TemplateId, { fit: number; why: string; best: boolean }>
  busy: boolean
  onPick: (t: TemplateId) => void
}) {
  return (
    <div className="no-scrollbar -mr-3 ml-10 flex snap-x gap-2 overflow-x-auto pr-3 pb-1">
      {templates.map((t) => {
        const fit = fits[t.id]
        const isSel = selected === t.id
        return (
          <Card
            key={t.id}
            className={cn(
              "w-44 shrink-0 snap-start gap-0 overflow-hidden rounded-2xl py-0",
              fit.best && "border-primary",
              selected && !isSel && "opacity-55"
            )}
          >
            <GameStage
              tone={t.id === "perfect-fill" ? "sky" : t.id === "cap-toss" ? "sunset" : "lilac"}
              className="h-28"
            >
              {fit.best && <Badge className="absolute top-2 left-2 z-10 text-[10px]">Best fit</Badge>}
              <div className="flex h-full items-center justify-center">
                {t.id === "perfect-fill" ? (
                  <BottleFill level={55} size="xs" />
                ) : (
                  <div className="origin-center scale-[0.4]">
                    <GameVisual template={t.id} />
                  </div>
                )}
              </div>
            </GameStage>
            <CardContent className="space-y-1 px-3 pt-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{t.name}</p>
                {fit.fit > 0 && (
                  <span className={cn("text-xs font-semibold", fit.best ? "text-primary" : "text-muted-foreground")}>
                    {fit.fit}% fit
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{fit.why}</p>
            </CardContent>
            <CardFooter className="px-3 pt-2 pb-3">
              <Button
                size="sm"
                variant={fit.best ? "default" : "outline"}
                className="w-full rounded-full"
                disabled={busy || isSel}
                onClick={() => onPick(t.id)}
              >
                {isSel ? (
                  <>
                    <Check /> Chosen
                  </>
                ) : (
                  "Choose"
                )}
              </Button>
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}

function cycleValue<T>(list: readonly T[], current: T): T {
  return list[(list.indexOf(current) + 1) % list.length]
}

export function SetupCard({
  cfg,
  setCfg,
  locked,
  busy,
  themeMood,
  accentColor,
  onGenerate,
}: {
  cfg: StudioCfg
  setCfg: (c: StudioCfg) => void
  locked: boolean
  busy: boolean
  themeMood?: string
  accentColor?: string
  onGenerate: () => void
}) {
  const chips = [
    {
      k: "Length",
      v: `${cfg.duration}s`,
      on: () => setCfg({ ...cfg, duration: cycleValue([15, 20, 30] as const, cfg.duration) }),
    },
    {
      k: "Difficulty",
      v: cfg.difficulty,
      on: () => setCfg({ ...cfg, difficulty: cycleValue(["easy", "medium", "hard"] as const, cfg.difficulty) }),
    },
    {
      k: "Reward",
      v: cfg.reward ? `RM${cfg.value} × ${cfg.quantity}` : "None",
      on: () => setCfg({ ...cfg, reward: !cfg.reward }),
    },
  ]

  return (
    <CardShell>
      <Card className={cn("gap-3 rounded-2xl py-4", locked && "pointer-events-none opacity-75")}>
        <CardContent className="space-y-3 px-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-primary" /> My plan
            </p>
            {themeMood && (
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">
                {accentColor && <span className="size-2 rounded-full" style={{ backgroundColor: accentColor }} />}
                {themeMood}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {chips.map((c) => (
              <button
                type="button"
                key={c.k}
                onClick={c.on}
                className="rounded-xl border bg-accent/40 px-2 py-2 text-left transition-colors hover:border-primary"
              >
                <span className="block text-[10px] text-muted-foreground">{c.k}</span>
                <span className="block text-sm font-semibold capitalize">{c.v}</span>
              </button>
            ))}
          </div>
          {cfg.reward && (
            <p className="text-xs text-muted-foreground">
              Score {cfg.minScoreToWin}+ wins. Max spend RM{cfg.value * cfg.quantity}. Simulated voucher.
            </p>
          )}
        </CardContent>
        {!locked && (
          <CardFooter className="px-4">
            <Button className="h-11 w-full rounded-xl" disabled={busy} onClick={onGenerate}>
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Build &amp; Validate
            </Button>
          </CardFooter>
        )}
      </Card>
    </CardShell>
  )
}

export function GeneratingStepsCard({ steps, loading }: { steps: GenerationStep[]; loading: boolean }) {
  const fallback = [
    { id: "configure_template", title: "Configure template", detail: "Checking controls & rules..." },
    { id: "apply_product_assets", title: "Apply product assets", detail: "Verifying seller price & voucher budget..." },
    { id: "test_gameplay", title: "Test gameplay", detail: "Simulating win, miss & duplicate guard..." },
  ]
  const rows = steps.length ? steps : fallback.map((f) => ({ ...f, status: undefined as "passed" | "failed" | undefined }))

  return (
    <span className="block w-60 space-y-2">
      <span className="block font-medium">
        {loading ? "Building & validating your game..." : "Validation results:"}
      </span>
      {rows.map((s) => (
        <span key={s.id} className="flex items-start gap-2 text-xs">
          {s.status === "passed" ? (
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <Check className="size-3" />
            </span>
          ) : s.status === "failed" ? (
            <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          ) : (
            <span className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-sky-100 border-t-sky-500" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{s.title}</span>
            <span className="block text-[10px] text-muted-foreground">{s.detail}</span>
          </span>
        </span>
      ))}
    </span>
  )
}

export function PublishCard({
  cfg,
  locked,
  busy,
  onPublish,
  onTweak,
}: {
  cfg: StudioCfg
  locked: boolean
  busy: boolean
  onPublish: () => void
  onTweak: () => void
}) {
  return (
    <CardShell>
      <Card className={cn("gap-3 rounded-2xl py-4", locked && "pointer-events-none opacity-70")}>
        <CardContent className="space-y-1 px-4 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <Rocket className="size-4 text-primary" /> Publish to the playable feed?
          </p>
          <p className="text-xs text-muted-foreground">
            {cfg.duration}s · {cfg.difficulty}
            {cfg.reward
              ? ` · RM${cfg.value} × ${cfg.quantity} vouchers (max RM${cfg.value * cfg.quantity}, simulated)`
              : " · no reward"}
          </p>
        </CardContent>
        {!locked && (
          <CardFooter className="gap-2 px-4">
            <Button variant="outline" className="flex-1 rounded-xl" disabled={busy} onClick={onTweak}>
              <Pencil /> Tweak
            </Button>
            <Button className="flex-1 rounded-xl" disabled={busy} onClick={onPublish}>
              {busy ? <Loader2 className="animate-spin" /> : <Rocket />} Publish
            </Button>
          </CardFooter>
        )}
      </Card>
    </CardShell>
  )
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <CardShell>
      <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-red-50 px-3 py-2 text-xs text-red-800">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        <span>{message}</span>
      </div>
    </CardShell>
  )
}
