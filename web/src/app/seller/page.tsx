"use client"

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight, Check, ChevronLeft, Loader2, SendHorizontal, ShieldAlert, Sparkles } from "lucide-react"

import { DecisionTraceCard } from "@/components/decision-trace-card"
import { BottleFill } from "@/components/game-visual"
import { PhoneFrame } from "@/components/phone-frame"
import { PlayablePreview } from "@/components/playable-preview"
import {
  AiBubble,
  CardShell,
  ErrorNotice,
  GeneratingStepsCard,
  MeBubble,
  PublishCard,
  SetupCard,
  SurveyCard,
  TemplatePicker,
  type StudioCfg,
} from "@/components/seller-studio-cards"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import {
  extractTemplateFit,
  harnessClient,
  resolveCustomProductFromParams,
  resolveUiProduct,
  toSuggestProductPayload,
  type DecisionTrace,
  type DiscoveryPlan,
  type GamePackage,
  type GenerationStep,
  type HarnessHealth,
  type HarnessProduct,
  type StudioDuration,
  type StudioSuggestion,
} from "@/lib/harness-client"
import { formatPrice, templates, type TemplateId } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

type Stage = 0 | 1 | 2 | 3 | 4 | 5

type ChatTurn = {
  id: string
  userText: string
  aiText: string
  blocked?: boolean
  trace?: DecisionTrace
}

function syncCfgFromSuggestion(prev: StudioCfg, suggestion: StudioSuggestion): StudioCfg {
  const gc = suggestion.draft.gameConfig
  const dur = (gc?.durationSeconds ?? suggestion.decisionTrace.durationSeconds ?? prev.duration) as StudioDuration
  const safeDur: StudioDuration = dur === 15 || dur === 20 || dur === 30 ? dur : prev.duration
  const diff = gc?.difficulty ?? suggestion.decisionTrace.difficulty ?? prev.difficulty
  return { ...prev, duration: safeDur, difficulty: diff }
}

export default function SellerStudioPage() {
  return (
    <Suspense>
      <Studio />
    </Suspense>
  )
}

function Studio() {
  const params = useSearchParams()
  const paramsKey = params.toString()
  const productIdParam = params.get("product")
  const [health, setHealth] = useState<HarnessHealth | null>(null)
  const [liveProducts, setLiveProducts] = useState<HarnessProduct[]>([])
  const [discovery, setDiscovery] = useState<DiscoveryPlan | null>(null)
  const [discovering, setDiscovering] = useState(true)
  const [suggestedChips, setSuggestedChips] = useState<string[]>([])
  const [stage, setStage] = useState<Stage>(0)
  const [answers, setAnswers] = useState<string[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [initialSuggestion, setInitialSuggestion] = useState<StudioSuggestion | null>(null)
  const [suggestion, setSuggestion] = useState<StudioSuggestion | null>(null)
  const [template, setTemplate] = useState<TemplateId>("perfect-fill")
  const [cfg, setCfg] = useState<StudioCfg>({
    duration: 20,
    difficulty: "easy",
    reward: true,
    value: 5,
    quantity: 100,
    minScoreToWin: 75,
  })
  const [steps, setSteps] = useState<GenerationStep[]>([])
  const [gamePackage, setGamePackage] = useState<GamePackage | null>(null)
  const [publishedPkg, setPublishedPkg] = useState<GamePackage | null>(null)
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([])
  const [draftInput, setDraftInput] = useState("")
  const [busyLabel, setBusyLabel] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  const product = useMemo(
    () => resolveCustomProductFromParams(new URLSearchParams(paramsKey)) ?? resolveUiProduct(productIdParam, liveProducts),
    [paramsKey, productIdParam, liveProducts]
  )
  const productKey = `${product.productId}|${product.productName}|${product.productFeatures.join(",")}`
  const templateFits = useMemo(
    () => extractTemplateFit(suggestion?.decisionTrace ?? null, product),
    [suggestion, product]
  )

  useEffect(() => {
    harnessClient.health().then(setHealth).catch(() => setHealth(null))
    harnessClient.products().then(setLiveProducts).catch(() => setLiveProducts([]))
  }, [])

  useEffect(() => {
    let active = true
    setDiscovering(true)
    harnessClient
      .discover(toSuggestProductPayload(product))
      .then((plan) => {
        if (!active) return
        setDiscovery(plan)
        setSuggestedChips(plan.quickPrompts)
      })
      .catch((err) => {
        if (!active) return
        setErrorMsg(err instanceof Error ? err.message : "Could not generate discovery questions.")
      })
      .finally(() => {
        if (active) setDiscovering(false)
      })
    return () => {
      active = false
    }
  }, [productKey])

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" })
  }, [stage, chatTurns.length, busyLabel, errorMsg])

  async function runSuggest(pickedAnswers: string[], customPrompt?: string) {
    setErrorMsg(null)
    setAnswers(pickedAnswers)
    setBusyLabel("Thinking with gpt-6-luna + gpt-6.1-terra...")
    const goalLead = pickedAnswers.filter(Boolean).join(" for ") || "Highlight product feature"
    const feature = product.productFeatures[0] ?? product.productName
    const sellerGoal = `${goalLead} — help shoppers discover ${feature}.`.slice(0, 195)
    try {
      const res = await harnessClient.suggest({
        ...toSuggestProductPayload(product),
        sellerGoal,
        ...(customPrompt ? { userPrompt: customPrompt } : {}),
      })
      setSessionId(res.sessionId)
      setInitialSuggestion(res)
      setSuggestion(res)
      if (res.gameTemplate) setTemplate(res.gameTemplate)
      if (res.suggestedReplies?.length) setSuggestedChips(res.suggestedReplies)
      setCfg((prev) => syncCfgFromSuggestion(prev, res))
      setStage(1)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to contact seller-harness.")
    } finally {
      setBusyLabel(null)
    }
  }

  async function handlePickTemplate(t: TemplateId) {
    setErrorMsg(null)
    setTemplate(t)
    if (!sessionId) {
      setStage(2)
      return
    }
    const label = templates.find((x) => x.id === t)?.name ?? t
    setBusyLabel(`Configuring ${label} with AI...`)
    try {
      const feature = product.productFeatures[0] ?? product.productName
      const res = await harnessClient.refine({
        sessionId,
        message: `Use ${label} (${cfg.duration}s, ${cfg.difficulty}) to highlight ${feature} on ${product.productName}.`,
        overrides: { gameTemplate: t },
      })
      setSuggestion(res)
      if (res.suggestedReplies?.length) setSuggestedChips(res.suggestedReplies)
      setCfg((prev) => syncCfgFromSuggestion(prev, res))
      setStage(2)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Template refinement failed.")
    } finally {
      setBusyLabel(null)
    }
  }

  async function handleChatSend(rawText: string) {
    const text = rawText.trim()
    if (!text || busyLabel) return
    setDraftInput("")
    setErrorMsg(null)
    if (!sessionId) {
      await runSuggest([text], text)
      return
    }
    setBusyLabel("Checking guardrails & updating draft...")
    try {
      const res = await harnessClient.refine({ sessionId, message: text })
      const blocked = !res.decisionTrace.policySafe || !res.decisionTrace.fitsTemplate
      if (!blocked) {
        setSuggestion(res)
        if (res.gameTemplate) setTemplate(res.gameTemplate)
        setCfg((prev) => syncCfgFromSuggestion(prev, res))
      }
      if (res.suggestedReplies?.length) setSuggestedChips(res.suggestedReplies)
      const aiText = blocked
        ? res.assistantReply || res.clarifyingQuestion || "Blocked by policy guardrail."
        : res.assistantReply || res.editablePrompt || res.draft.rationale || "Updated your game plan."
      setChatTurns((prev) => [...prev, { id: String(Date.now()), userText: text, aiText, blocked, trace: res.decisionTrace }])
      if (stage >= 4 && !blocked) setStage(2)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not refine draft.")
    } finally {
      setBusyLabel(null)
    }
  }

  async function handleGenerate() {
    if (!sessionId || busyLabel) return
    setErrorMsg(null)
    setSteps([])
    setStage(3)
    setBusyLabel("Running deterministic validator & gameplay simulation...")
    try {
      const res = await harnessClient.generate({
        sessionId,
        durationSeconds: cfg.duration,
        difficulty: cfg.difficulty,
        reward: cfg.reward
          ? { type: "voucher", value: cfg.value, quantity: cfg.quantity, minScoreToWin: cfg.minScoreToWin }
          : { type: "none" },
      })
      setSteps(res.generationSteps)
      if (res.valid && res.gamePackage) {
        setGamePackage(res.gamePackage)
        setStage(4)
      } else {
        setErrorMsg(res.errors.join(" ") || "Validation failed — adjust settings or prompt.")
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Generation failed.")
      setStage(2)
    } finally {
      setBusyLabel(null)
    }
  }

  async function handlePublish() {
    if (!sessionId || !gamePackage || busyLabel) return
    setErrorMsg(null)
    setBusyLabel("Publishing to live buyer feed...")
    try {
      const pkg = await harnessClient.publish({ sessionId, packageId: gamePackage.id })
      setPublishedPkg(pkg)
      setStage(5)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Publish failed.")
    } finally {
      setBusyLabel(null)
    }
  }

  const activeTemplateName = templates.find((t) => t.id === (gamePackage?.gameTemplate ?? template))?.name ?? template

  return (
    <PhoneFrame className="bg-neutral-50">
      <header className="border-b bg-background px-2 pt-3 pb-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild className="text-primary hover:text-primary">
            <Link href="/seller/library" aria-label="Back to product library">
              <ChevronLeft className="size-5" />
            </Link>
          </Button>
          <div className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </div>
          <div className="ml-1 min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Game Studio AI</p>
            <p className="truncate text-xs text-muted-foreground">Seller Centre · {product.productName}</p>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "mr-1 h-6 gap-1 rounded-full px-2 text-[10px] font-bold",
              health?.mode === "live"
                ? "bg-emerald-100 text-emerald-800"
                : health
                  ? "bg-amber-100 text-amber-800"
                  : "bg-red-100 text-red-700"
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                health?.mode === "live" ? "bg-emerald-600" : health ? "bg-amber-500" : "bg-red-600"
              )}
            />
            {health ? health.mode.toUpperCase() : "OFFLINE"}
          </Badge>
        </div>
      </header>

      <div ref={scroller} className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-3 py-4">
        <div className="mx-auto flex w-fit items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1 text-xs shadow-xs">
          <span className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-sky-100">
            {product.productId === "bottle-001" ? (
              <span className="scale-[0.45]">
                <BottleFill level={70} size="xs" />
              </span>
            ) : (
              <span className="text-base">{product.emoji}</span>
            )}
          </span>
          <span className="font-medium">{product.productName}</span>
          <span className="font-semibold text-primary">{formatPrice(product.price)}</span>
        </div>

        <AiBubble>
          {discovery?.greeting ? (
            discovery.greeting
          ) : (
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-primary" /> Reading <b>{product.productName}</b> features with AI...
            </span>
          )}
        </AiBubble>

        <SurveyCard
          key={productKey}
          questions={discovery?.questions ?? []}
          loading={discovering}
          done={stage > 0}
          answers={answers}
          busy={!!busyLabel}
          onDone={(a) => runSuggest(a)}
        />

        {stage >= 1 && initialSuggestion && (
          <>
            <MeBubble>{answers.filter(Boolean).join(" · ") || "Quick suggestion"}</MeBubble>
            <AiBubble>
              {!initialSuggestion.decisionTrace.policySafe || !initialSuggestion.decisionTrace.fitsTemplate ? (
                <span className="flex items-start gap-1.5 text-destructive">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                  <span>{initialSuggestion.assistantReply || initialSuggestion.clarifyingQuestion || "Blocked by safety guardrail."}</span>
                </span>
              ) : (
                <>
                  <span className="block">
                    {initialSuggestion.assistantReply ||
                      initialSuggestion.draft.rationale ||
                      initialSuggestion.clarifyingQuestion ||
                      `Pick a template for ${product.productName}:`}
                  </span>
                  {initialSuggestion.editablePrompt && (
                    <span className="mt-1.5 block rounded-xl bg-muted/70 px-2.5 py-1.5 text-xs text-muted-foreground">
                      &ldquo;{initialSuggestion.editablePrompt}&rdquo;
                    </span>
                  )}
                </>
              )}
            </AiBubble>
            <CardShell>
              <DecisionTraceCard
                trace={initialSuggestion.decisionTrace}
                health={health}
                defaultOpen={!initialSuggestion.decisionTrace.policySafe || initialSuggestion.requiresManualTemplatePick}
              />
            </CardShell>
            <TemplatePicker
              selected={stage > 1 ? template : null}
              fits={templateFits}
              busy={!!busyLabel}
              onPick={handlePickTemplate}
            />
          </>
        )}

        {stage >= 2 && (
          <>
            <MeBubble>Let&apos;s go with {templates.find((t) => t.id === template)?.name ?? template}</MeBubble>
            <AiBubble>
              Here&apos;s my plan for <b>{product.productName}</b>. Tap a chip to adjust or message me below.
            </AiBubble>
            <SetupCard
              cfg={cfg}
              setCfg={setCfg}
              locked={stage > 2}
              busy={!!busyLabel}
              themeMood={suggestion?.draft.gameConfig?.theme.mood}
              accentColor={suggestion?.draft.gameConfig?.theme.accentColor}
              onGenerate={handleGenerate}
            />
          </>
        )}

        {chatTurns.map((turn) => (
          <div key={turn.id} className="space-y-2">
            <MeBubble>{turn.userText}</MeBubble>
            <AiBubble>
              <span className={cn(turn.blocked && "font-medium text-destructive")}>{turn.aiText}</span>
            </AiBubble>
            {turn.trace && (
              <CardShell>
                <DecisionTraceCard trace={turn.trace} health={health} defaultOpen={turn.blocked} />
              </CardShell>
            )}
          </div>
        ))}

        {stage >= 3 && (
          <AiBubble>
            <GeneratingStepsCard steps={steps} loading={stage === 3 && !!busyLabel} />
          </AiBubble>
        )}

        {stage >= 4 && gamePackage && (
          <>
            <AiBubble>
              <span className="flex items-center gap-1.5">
                <Check className="size-4 text-emerald-600" /> Built &amp; verified ({steps.filter((s) => s.status === "passed").length}/{steps.length} checks passed). Try it:
              </span>
            </AiBubble>
            <PlayablePreview
              duration={gamePackage.gameConfig.durationSeconds}
              template={gamePackage.gameTemplate}
              cueText={gamePackage.gameConfig.cueText}
              targetLabel={gamePackage.gameConfig.templateParams.targetLabel}
              minScoreToWin={gamePackage.reward.minScoreToWin}
              className="ml-10 h-[310px]"
            />
            <PublishCard
              cfg={cfg}
              locked={stage > 4}
              busy={!!busyLabel}
              onPublish={handlePublish}
              onTweak={() => setStage(2)}
            />
          </>
        )}

        {stage >= 5 && publishedPkg && (
          <>
            <MeBubble>Publish it</MeBubble>
            <AiBubble>
              <span className="block">
                🎉 <b>{activeTemplateName}</b> is live in the playable feed (ID <code>{publishedPkg.id.slice(0, 8)}</code>).
              </span>
              <span className="mt-2 flex flex-wrap gap-2">
                <Button asChild size="sm" className="rounded-full">
                  <Link href="/buyer?screen=feed">
                    See it in the feed <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href="/seller/library">Back to library</Link>
                </Button>
              </span>
            </AiBubble>
          </>
        )}

        {busyLabel && (
          <AiBubble>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-primary" /> {busyLabel}
            </span>
          </AiBubble>
        )}

        {errorMsg && <ErrorNotice message={errorMsg} />}
      </div>

      <footer className="space-y-2 border-t bg-background px-3 pt-2 pb-4">
        {suggestedChips.length > 0 && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {suggestedChips.map((chip) => (
              <Button
                key={chip}
                type="button"
                variant="outline"
                size="sm"
                disabled={!!busyLabel || discovering}
                onClick={() => handleChatSend(chip)}
                className="shrink-0 rounded-full text-xs"
              >
                {chip}
              </Button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleChatSend(draftInput)
          }}
        >
          <InputGroup className="h-11 rounded-full">
            <InputGroupInput
              placeholder="Message Game Studio AI..."
              value={draftInput}
              disabled={!!busyLabel}
              onChange={(e) => setDraftInput(e.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="submit"
                size="icon-xs"
                disabled={!!busyLabel || !draftInput.trim()}
                className="rounded-full bg-primary text-primary-foreground"
                aria-label="Send"
              >
                <SendHorizontal />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
      </footer>
    </PhoneFrame>
  )
}
