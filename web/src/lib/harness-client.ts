import { products as fallbackProducts, type Campaign, type Difficulty, type Product, type TemplateId } from "@/lib/mock-data"

export type StudioDuration = 15 | 20 | 30

export interface HarnessHealth {
  ok: boolean
  mode: "live" | "mock"
  decisionModel: string
  responseModel: string
  hasApiKey: boolean
}

export interface HarnessProduct {
  productId: string
  productName: string
  imageUrl: string
  productFeatures: string[]
  price: number
  currency: string
  storefrontUrl: string
  priceFormatted?: string
  shopBadge?: string
}

export interface DecisionAnswer {
  name: string
  type: "refusal" | "predicate" | "choice"
  choice?: string
  confidence?: number
  probability?: number
  probabilities?: { value: string | boolean; probability: number }[]
}

export interface DecisionTrace {
  answers: DecisionAnswer[]
  policySafe: boolean
  fitsTemplate: boolean
  needsClarification: boolean
  requiresManualTemplatePick: boolean
  gameTemplate: TemplateId | null
  difficulty: Difficulty | null
  durationSeconds: number | null
}

export interface GenerationStep {
  id: "configure_template" | "apply_product_assets" | "test_gameplay"
  title: string
  subtitle: string
  status: "passed" | "failed"
  detail: string
}

export interface RewardRule {
  type: "voucher" | "none"
  value: number
  quantity: number
  maxSubsidy: number
  minScoreToWin: number
  displayLabel: string
  isSimulated: true
}

export interface GameConfig {
  durationLabel: string
  durationSeconds: StudioDuration
  difficulty: Difficulty
  cueText: string
  productHighlight: string
  theme: { accentColor: string; mood: string }
  templateParams: Record<string, string | number | boolean> & { targetLabel: string }
}

export interface GamePackage extends HarnessProduct {
  id: string
  status: "draft" | "validated" | "published"
  sellerGoal: string
  editablePrompt: string
  gameTemplate: TemplateId
  gameConfig: GameConfig
  reward: RewardRule
  acceptanceChecks: string[]
  approvedBySeller: boolean
  decisionTrace: DecisionTrace
  generationSteps: GenerationStep[]
  createdAt: string
  rationale: string
  remainingQuantity?: number
  plays?: number
}

export interface SellerDraft extends Omit<GamePackage, "gameTemplate" | "gameConfig"> {
  gameTemplate: TemplateId | null
  gameConfig: GameConfig | null
}

export interface RecommendedTemplate {
  id: TemplateId
  title: string
  description: string
  previewBadge: string
}

export interface DiscoveryQuestion {
  id: string
  question: string
  options: string[]
}

export interface DiscoveryPlan {
  greeting: string
  questions: DiscoveryQuestion[]
  quickPrompts: string[]
}

export interface StudioSuggestion {
  sessionId: string
  decisionTrace: DecisionTrace
  requiresManualTemplatePick: boolean
  clarifyingQuestion?: string
  assistantReply?: string
  suggestedReplies?: string[]
  gameTemplate: TemplateId | null
  recommendedTemplate: RecommendedTemplate | null
  editablePrompt: string
  assistantIntro: string
  draft: SellerDraft
}

export interface GenerationResult {
  valid: boolean
  errors: string[]
  generationSteps: GenerationStep[]
  gamePackage: GamePackage | null
}

export interface CompleteResult {
  packageId: string
  playerId: string
  score: number
  won: boolean
  alreadyClaimed: boolean
  voucherCode: string | null
  remainingQuantity: number
  maxSubsidy: number
  isSimulated: true
}

export interface LiveCampaign extends Campaign {
  isLivePublished?: boolean
  packageId?: string
  minScoreToWin?: number
  targetLabel?: string
  accentColor?: string
}

export class HarnessClient {
  constructor(private readonly baseUrl = "/api/harness") {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const msg = typeof data?.error === "string" ? data.error : `Harness HTTP ${res.status}`
      throw new Error(msg)
    }
    return data as T
  }

  health() {
    return this.request<HarnessHealth>("/health")
  }

  products() {
    return this.request<HarnessProduct[]>("/api/products")
  }

  feed() {
    return this.request<GamePackage[]>("/api/feed")
  }

  discover(body: { productId?: string; product?: HarnessProduct }) {
    return this.request<DiscoveryPlan>("/api/seller/discover", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  suggest(body: {
    sessionId?: string
    productId?: string
    product?: HarnessProduct
    sellerGoal: string
    userPrompt?: string
  }) {
    return this.request<StudioSuggestion>("/api/seller/suggest", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  refine(body: {
    sessionId: string
    message?: string
    editedPrompt?: string
    overrides?: {
      gameTemplate?: TemplateId
      durationSeconds?: StudioDuration
      difficulty?: Difficulty
      reward?: { type: "none" } | { type: "voucher"; value: number; quantity: number; minScoreToWin: number }
    }
  }) {
    return this.request<StudioSuggestion>("/api/seller/refine", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  generate(body: {
    sessionId: string
    productId?: string
    durationSeconds?: StudioDuration
    difficulty?: Difficulty
    reward?: { type: "none" } | { type: "voucher"; value: number; quantity: number; minScoreToWin: number }
  }) {
    return this.request<GenerationResult>("/api/seller/generate", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  publish(body: { sessionId: string; packageId: string }) {
    return this.request<GamePackage>("/api/seller/publish", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  complete(packageId: string, body: { playerId: string; score: number }) {
    return this.request<CompleteResult>(`/api/feed/${encodeURIComponent(packageId)}/complete`, {
      method: "POST",
      body: JSON.stringify(body),
    })
  }
}

export const harnessClient = new HarnessClient()

const EXTRA_CATALOG: Record<string, Product> = {
  "tote-001": {
    productId: "tote-001",
    productName: "Canvas Tote Bag",
    emoji: "👜",
    gradient: "from-amber-200 to-rose-300",
    productFeatures: ["Heavyweight cotton canvas", "Reinforced handles", "Foldable"],
    price: 19,
    currency: "MYR",
    seller: "HydroHaus",
    stock: 300,
  },
  "mug-001": {
    productId: "mug-001",
    productName: "Insulated Coffee Mug",
    emoji: "☕",
    gradient: "from-orange-200 to-amber-500",
    productFeatures: ["350ml capacity", "Double-wall insulated", "Spill-proof lid"],
    price: 35,
    currency: "MYR",
    seller: "HydroHaus",
    stock: 64,
  },
}

const KNOWN_HARNESS_IDS = new Set(["bottle-001", "cap-001", "case-001"])

export function resolveUiProduct(productId: string | null, liveProducts?: HarnessProduct[]): Product {
  const id = productId || "bottle-001"
  const base = fallbackProducts.find((p) => p.productId === id) ?? EXTRA_CATALOG[id] ?? fallbackProducts[0]
  const live = liveProducts?.find((p) => p.productId === id)
  if (!live) return base
  return {
    ...base,
    productName: live.productName,
    price: live.price,
    productFeatures: live.productFeatures,
  }
}

export function toSuggestProductPayload(product: Product): { productId?: string; product?: HarnessProduct } {
  if (KNOWN_HARNESS_IDS.has(product.productId)) return { productId: product.productId }
  return {
    product: {
      productId: product.productId,
      productName: product.productName,
      imageUrl: `https://example.com/images/${product.productId}.jpg`,
      productFeatures: product.productFeatures,
      price: product.price,
      currency: product.currency,
      storefrontUrl: `https://example.com/products/${product.productId}`,
    },
  }
}

export function resolveCustomProductFromParams(params: URLSearchParams): Product | null {
  const name = params.get("name")?.trim()
  if (!name) return null
  const parsedPrice = Number(params.get("price"))
  const price = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 39
  const rawFeatures = (params.get("features") ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean)
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "custom"
  return {
    productId: `custom-${slug}`,
    productName: name,
    emoji: "✨",
    gradient: "from-violet-200 to-fuchsia-300",
    productFeatures: rawFeatures.length ? rawFeatures : [`${name} signature quality`, "Daily convenience"],
    price,
    currency: "MYR",
    seller: "My Shop",
    stock: 100,
  }
}

export function extractTemplateFit(trace: DecisionTrace | null, product: Product): Record<TemplateId, { fit: number; why: string; best: boolean }> {
  const ans = trace?.answers.find((a) => a.name === "game_template")
  const chosen = (trace?.gameTemplate ?? (ans?.choice && ans.choice !== "other" ? ans.choice : undefined)) as TemplateId | undefined
  const confPct = Math.round(((ans?.confidence ?? 0) * 100))
  const probMap = new Map<string, number>()
  for (const entry of ans?.probabilities ?? []) {
    if (typeof entry.value === "string" && typeof entry.probability === "number") {
      probMap.set(entry.value, Math.round(entry.probability * 100))
    }
  }
  const highlight = product.productFeatures[0] ?? "key feature"
  const scoreFor = (id: TemplateId) => {
    if (probMap.has(id)) return probMap.get(id)!
    if (chosen === id && confPct > 0) return confPct
    return 0
  }
  const base: Record<TemplateId, { fit: number; why: string; best: boolean }> = {
    "perfect-fill": { fit: scoreFor("perfect-fill"), why: `Timing fill challenge for ${highlight}.`, best: false },
    "cap-toss": { fit: scoreFor("cap-toss"), why: `Toss & land mechanic for ${highlight}.`, best: false },
    "case-match": { fit: scoreFor("case-match"), why: `Reflex match mechanic for ${highlight}.`, best: false },
  }
  if (chosen && base[chosen] && !trace?.requiresManualTemplatePick) {
    base[chosen] = {
      fit: Math.max(scoreFor(chosen), confPct),
      why: `Picked by gpt-6-luna (${confPct}% conf) for ${highlight}.`,
      best: true,
    }
  }
  return base
}

export function gamePackageToCampaign(pkg: GamePackage): LiveCampaign {
  const uiProd = resolveUiProduct(pkg.productId)
  const mergedProduct: Product = {
    ...uiProd,
    productId: pkg.productId,
    productName: pkg.productName,
    price: pkg.price,
    productFeatures: pkg.productFeatures,
  }
  return {
    campaignId: pkg.id,
    packageId: pkg.id,
    isLivePublished: true,
    product: mergedProduct,
    sellerGoal: pkg.sellerGoal,
    gameTemplate: pkg.gameTemplate,
    gameConfig: {
      durationSeconds: pkg.gameConfig.durationSeconds,
      difficulty: pkg.gameConfig.difficulty,
    },
    reward:
      pkg.reward.type === "voucher"
        ? {
            type: "voucher",
            value: pkg.reward.value,
            quantity: pkg.reward.quantity,
            remaining: pkg.remainingQuantity ?? pkg.reward.quantity,
          }
        : null,
    cue: pkg.gameConfig.cueText,
    plays: pkg.plays ?? 0,
    minScoreToWin: pkg.reward.minScoreToWin,
    targetLabel: pkg.gameConfig.templateParams.targetLabel,
    accentColor: pkg.gameConfig.theme.accentColor,
  }
}
