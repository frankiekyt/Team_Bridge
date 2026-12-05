"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Gamepad2, Plus, Search, Sparkles, Upload } from "lucide-react"

import { BottleFill } from "@/components/game-visual"
import { PhoneFrame } from "@/components/phone-frame"
import { StudioHeader } from "@/components/studio-chrome"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { harnessClient, type GamePackage, type HarnessHealth } from "@/lib/harness-client"
import { templateById } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

type GameStatus = "live" | "draft" | "none"

type LibraryEntry = {
  id: string
  name: string
  price: number
  stock: number
  status: GameStatus
  game?: string
  stat?: string
  thumb: React.ReactNode
}

const baseLibrary: LibraryEntry[] = [
  {
    id: "bottle-001",
    name: "750ml Water Bottle",
    price: 30,
    stock: 240,
    status: "none",
    thumb: <BottleFill level={70} size="xs" />,
  },
  {
    id: "cap-001",
    name: "Classic Baseball Cap",
    price: 25,
    stock: 120,
    status: "live",
    game: "Cap Toss",
    stat: "907 plays · 49 vouchers claimed",
    thumb: <span className="text-3xl">🧢</span>,
  },
  {
    id: "case-001",
    name: "Shockproof Phone Case",
    price: 39,
    stock: 85,
    status: "draft",
    game: "Case Match",
    stat: "Draft · not published",
    thumb: <span className="text-3xl">📱</span>,
  },
  {
    id: "tote-001",
    name: "Canvas Tote Bag",
    price: 19,
    stock: 300,
    status: "none",
    thumb: <span className="text-3xl">👜</span>,
  },
  {
    id: "mug-001",
    name: "Insulated Coffee Mug",
    price: 35,
    stock: 64,
    status: "none",
    thumb: <span className="text-3xl">☕</span>,
  },
]

const statusBadge: Record<GameStatus, { label: string; className: string }> = {
  live: { label: "Live game", className: "bg-emerald-50 text-emerald-700" },
  draft: { label: "Draft", className: "bg-amber-50 text-amber-700" },
  none: { label: "No game yet", className: "bg-muted text-muted-foreground" },
}

export default function ProductLibraryPage() {
  const router = useRouter()
  const [tab, setTab] = useState("all")
  const [q, setQ] = useState("")
  const [liveFeed, setLiveFeed] = useState<GamePackage[]>([])
  const [health, setHealth] = useState<HarnessHealth | null>(null)
  const [showCustom, setShowCustom] = useState(false)
  const [customName, setCustomName] = useState("")
  const [customPrice, setCustomPrice] = useState("45")
  const [customFeatures, setCustomFeatures] = useState("")

  useEffect(() => {
    harnessClient.feed().then(setLiveFeed).catch(() => setLiveFeed([]))
    harnessClient.health().then(setHealth).catch(() => setHealth(null))
  }, [])

  const library = useMemo(() => {
    const byProduct = new Map<string, GamePackage>()
    for (const pkg of liveFeed) {
      if (!byProduct.has(pkg.productId)) byProduct.set(pkg.productId, pkg)
    }
    return baseLibrary.map((entry) => {
      const live = byProduct.get(entry.id)
      if (!live) return entry
      const tpl = templateById(live.gameTemplate)
      const rem = live.remainingQuantity ?? live.reward.quantity
      const rewardText = live.reward.type === "voucher" ? `RM${live.reward.value} (${rem}/${live.reward.quantity})` : "No voucher"
      return {
        ...entry,
        status: "live" as GameStatus,
        game: tpl.name,
        stat: `${tpl.name} · ${rewardText}`,
      }
    })
  }, [liveFeed])

  const rows = library.filter(
    (p) =>
      (tab === "all" || (tab === "games" ? p.status !== "none" : p.status === "none")) &&
      p.name.toLowerCase().includes(q.toLowerCase())
  )

  const totalLivePlays = 907 + liveFeed.reduce((acc, pkg) => acc + (pkg.plays ?? 0), 0)

  return (
    <PhoneFrame>
      <StudioHeader backHref="/seller-centre" />
      <main className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pt-2 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Product library</h2>
            <p className="text-sm text-muted-foreground">Pick a product to turn into a playable game.</p>
          </div>
          {health && (
            <Badge variant="secondary" className={cn("mt-1 text-[10px]", health.mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>
              {health.mode.toUpperCase()} AI
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { k: "Products", v: library.length },
            { k: "Live games", v: library.filter((p) => p.status === "live").length },
            { k: "Plays (7d)", v: String(totalLivePlays) },
          ].map((s) => (
            <div key={s.k} className="rounded-xl border bg-card px-3 py-2">
              <p className="text-lg font-bold">{s.v}</p>
              <p className="text-xs text-muted-foreground">{s.k}</p>
            </div>
          ))}
        </div>

        <InputGroup className="h-10 rounded-full">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput placeholder="Search my products" value={q} onChange={(e) => setQ(e.target.value)} />
        </InputGroup>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="games">With game</TabsTrigger>
            <TabsTrigger value="none">No game</TabsTrigger>
          </TabsList>
        </Tabs>

        <ItemGroup className="rounded-2xl border">
          {rows.map((p, i) => (
            <div key={p.id}>
              {i > 0 && <ItemSeparator />}
              <Item size="sm" className="px-3 py-3">
                <ItemMedia
                  variant="image"
                  className="size-16 items-center justify-center rounded-xl bg-gradient-to-b from-sky-50 to-orange-50"
                >
                  {p.thumb}
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="truncate">{p.name}</ItemTitle>
                  <p className="text-sm font-semibold text-primary">RM{p.price.toFixed(2)}</p>
                  <ItemDescription className="flex items-center gap-1.5 text-xs">
                    <Badge variant="secondary" className={cn("px-1.5 text-[10px]", statusBadge[p.status].className)}>
                      {p.status === "live" && <Gamepad2 className="size-3" />}
                      {statusBadge[p.status].label}
                    </Badge>
                    <span className="truncate">{p.stat ?? `${p.stock} in stock`}</span>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {p.status === "none" ? (
                    <Button asChild size="sm" className="rounded-full">
                      <Link href={`/seller?product=${p.id}`}>
                        <Sparkles /> Create
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="outline" className="rounded-full">
                      <Link href={`/seller?product=${p.id}`}>{p.status === "live" ? "Manage" : "Continue"}</Link>
                    </Button>
                  )}
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>

        <Button
          type="button"
          variant="outline"
          className="w-full rounded-xl border-dashed"
          onClick={() => setShowCustom((v) => !v)}
        >
          <Upload /> {showCustom ? "Close custom product form" : "Add any custom product (live AI)"}
        </Button>

        {showCustom && (
          <form
            className="space-y-2.5 rounded-2xl border bg-card p-3"
            onSubmit={(e) => {
              e.preventDefault()
              const name = customName.trim()
              if (!name) return
              const qs = new URLSearchParams({
                custom: "1",
                name,
                price: customPrice.trim() || "39",
                features: customFeatures.trim() || `${name} key highlight`,
              })
              router.push(`/seller?${qs.toString()}`)
            }}
          >
            <p className="text-xs font-semibold">Test AI with any product</p>
            <input
              type="text"
              required
              placeholder="Product name (e.g. Ceremonial Matcha Whisk)"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="h-9 w-full rounded-xl border bg-background px-3 text-xs outline-none focus:border-primary"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min="1"
                step="0.5"
                placeholder="RM price"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                className="h-9 rounded-xl border bg-background px-3 text-xs outline-none focus:border-primary"
              />
              <input
                type="text"
                placeholder="Features (comma-separated)"
                value={customFeatures}
                onChange={(e) => setCustomFeatures(e.target.value)}
                className="col-span-2 h-9 rounded-xl border bg-background px-3 text-xs outline-none focus:border-primary"
              />
            </div>
            <Button type="submit" size="sm" className="w-full rounded-xl">
              <Sparkles /> Generate AI questions &amp; game
            </Button>
          </form>
        )}
      </main>

      <footer className="px-4 pt-2 pb-4">
        <Button asChild size="lg" className="h-12 w-full rounded-xl text-base">
          <Link href="/seller">
            <Plus /> Create a new game
          </Link>
        </Button>
      </footer>
    </PhoneFrame>
  )
}
