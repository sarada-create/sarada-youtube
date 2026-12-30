import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { KeyRound, Search, TriangleAlert } from "lucide-react";
import { Suspense, type FormEvent, type ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  embedUrl,
  extractVideoId,
  isVideoId,
  type SearchError,
  type VideoItem,
} from "@/lib/youtube";
import { searchVideos } from "@/lib/youtube.functions";

const DESCRIPTION = "YouTubeの動画を検索して、youtube-nocookieでそのまま再生できるサイト。";
const SUGGESTIONS = [
  "音楽",
  "ゲーム実況",
  "ニュース",
  "料理",
  "猫",
  "作業用BGM",
  "お笑い",
  "キャンプ",
  "アニメ",
  "スポーツ",
];

const searchOptions = (q: string) =>
  queryOptions({
    queryKey: ["youtube-search", q],
    queryFn: () => searchVideos({ data: { q } }),
    staleTime: 5 * 60 * 1000,
  });

export const Route = createFileRoute("/")({
  validateSearch: (search): { q?: string; v?: string } => {
    const q = search["q"];
    const v = search["v"];
    return {
      ...(typeof q === "string" && q.trim() ? { q: q.trim().slice(0, 200) } : {}),
      ...(typeof v === "string" && v ? { v } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: async ({ context, deps }) => {
    if (deps.q) await context.queryClient.ensureQueryData(searchOptions(deps.q));
  },
  head: () => ({
    meta: [
      { title: "NoCookie Tube — 検索してそのまま観る" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "NoCookie Tube — 検索してそのまま観る" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: () => <Notice title="ページが見つかりません" body="トップに戻ってお試しください。" />,
});

function RouteError({ error }: ErrorComponentProps) {
  console.error(error);
  return <Notice title="読み込みに失敗しました" body="少し時間をおいて、もう一度お試しください。" />;
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.max(1, Math.floor((Date.now() - then) / 60000));
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}日前`;
  if (days < 30) return `${Math.floor(days / 7)}週間前`;
  if (days < 365) return `${Math.floor(days / 30)}か月前`;
  return `${Math.floor(days / 365)}年前`;
}

function Index() {
  const { q, v } = Route.useSearch();
  const navigate = Route.useNavigate();
  const playing = v && isVideoId(v) ? v : undefined;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = new FormData(event.currentTarget).get("q");
    const value = typeof field === "string" ? field.trim() : "";
    if (!value) return;
    const id = extractVideoId(value);
    if (id) {
      event.currentTarget.reset();
      void navigate({ to: ".", search: (prev) => ({ ...prev, v: id }) });
      return;
    }
    void navigate({ to: ".", search: (prev) => ({ ...prev, q: value }) });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 bg-background">
        <div className="flex h-14 items-center gap-3 px-3 sm:gap-6 sm:px-4">
          <Link to="/" className="flex shrink-0 items-center gap-1" aria-label="NoCookie Tube ホーム">
            <svg viewBox="0 0 64 44" className="h-5 w-auto" aria-hidden>
              <rect width="64" height="44" rx="13" className="fill-primary" />
              <path d="M26 12v20l18-10z" className="fill-primary-foreground" />
            </svg>
            <span className="hidden text-xl font-bold tracking-tighter sm:inline">
              NoCookieTube
            </span>
          </Link>
          <form
            onSubmit={onSubmit}
            role="search"
            action="/"
            className="mx-auto flex h-10 min-w-0 max-w-2xl flex-1"
          >
            <input
              key={q ?? ""}
              name="q"
              defaultValue={q ?? ""}
              placeholder="検索、またはURLを貼り付け"
              aria-label="動画を検索"
              enterKeyHint="search"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-l-full border border-input bg-background pl-4 pr-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-hidden"
            />
            <button
              type="submit"
              aria-label="検索"
              className="grid w-14 shrink-0 place-items-center rounded-r-full border border-l-0 border-input bg-secondary text-secondary-foreground transition-colors hover:bg-accent sm:w-16"
            >
              <Search className="size-5" aria-hidden />
            </button>
          </form>
        </div>
        {playing ? null : (
          <nav
            aria-label="おすすめの検索"
            className="flex gap-3 overflow-x-auto px-3 pb-3 [scrollbar-width:none] sm:px-4"
          >
            {SUGGESTIONS.map((word) => (
              <Link
                key={word}
                to="/"
                search={{ q: word }}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  word === q
                    ? "bg-chip-active text-chip-active-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-accent"
                }`}
              >
                {word}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {playing ? (
        <main className="mx-auto grid max-w-[1700px] gap-6 pb-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:px-6 lg:pt-4">
          <section aria-label="再生中の動画" className="min-w-0">
            <div className="overflow-hidden bg-foreground lg:rounded-xl">
              <iframe
                key={playing}
                src={embedUrl(playing)}
                title="YouTube動画プレーヤー"
                className="block aspect-video w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="px-3 pt-3 lg:px-0">
              {q ? (
                <Suspense fallback={null}>
                  <PlayingInfo q={q} id={playing} />
                </Suspense>
              ) : null}
              <p className="mt-3 inline-block rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">
                youtube-nocookie.com で再生中
              </p>
            </div>
          </section>
          <aside className="min-w-0 px-3 lg:px-0">
            {q ? (
              <Suspense fallback={<ResultsSkeleton compact />}>
                <Results q={q} playing={playing} compact />
              </Suspense>
            ) : (
              <p className="text-sm text-muted-foreground">
                上の検索ボックスから、次に観る動画を探せます。
              </p>
            )}
          </aside>
        </main>
      ) : (
        <main className="mx-auto max-w-[1700px] px-3 pb-16 pt-2 sm:px-4">
          {q ? (
            <Suspense fallback={<ResultsSkeleton />}>
              <Results q={q} playing={undefined} />
            </Suspense>
          ) : (
            <Welcome />
          )}
        </main>
      )}
    </div>
  );
}

function Welcome() {
  return (
    <section className="mx-auto mt-6 max-w-xl rounded-xl bg-card px-6 py-8 text-center shadow-md ring-1 ring-border">
      <h1 className="text-xl font-bold sm:text-2xl">まずは検索してみましょう</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        動画を検索するか、YouTubeのURLを貼り付けると、youtube-nocookie.com 経由でそのまま再生できます。
      </p>
    </section>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-medium text-secondary-foreground"
    >
      {Array.from(name.trim())[0] ?? "?"}
    </span>
  );
}

function PlayingInfo({ q, id }: { q: string; id: string }) {
  const { data } = useSuspenseQuery(searchOptions(q));
  const video = data.items.find((item) => item.id === id);
  if (!video) return null;
  return (
    <>
      <h1 className="text-lg font-bold leading-snug sm:text-xl">{video.title}</h1>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={video.channel} />
        <div className="min-w-0">
          <p className="truncate font-medium">{video.channel}</p>
          <p className="text-xs text-muted-foreground">{relativeTime(video.publishedAt)}</p>
        </div>
      </div>
    </>
  );
}

function Results({
  q,
  playing,
  compact = false,
}: {
  q: string;
  playing: string | undefined;
  compact?: boolean;
}) {
  const { data } = useSuspenseQuery(searchOptions(q));

  if (data.error) return <SearchProblem error={data.error} />;
  const items = data.items.filter((item) => item.id !== playing);
  if (items.length === 0) {
    return <Notice title="動画が見つかりませんでした" body="別のキーワードでお試しください。" />;
  }

  if (compact) {
    return (
      <ul className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-1 lg:gap-y-2">
        {items.map((video) => (
          <li key={video.id}>
            <VideoLink video={video} className="group block lg:flex lg:gap-2">
              <Thumbnail video={video} className="lg:w-42 lg:shrink-0 lg:rounded-lg" />
              <div className="mt-2.5 flex min-w-0 gap-3 lg:mt-0">
                <span className="lg:hidden">
                  <Avatar name={video.channel} />
                </span>
                <VideoText video={video} small />
              </div>
            </VideoLink>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((video) => (
        <li key={video.id}>
          <VideoLink video={video} className="group block">
            <Thumbnail video={video} />
            <div className="mt-3 flex gap-3">
              <Avatar name={video.channel} />
              <VideoText video={video} />
            </div>
          </VideoLink>
        </li>
      ))}
    </ul>
  );
}

function VideoLink({
  video,
  className,
  children,
}: {
  video: VideoItem;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link to="/" search={(prev) => ({ ...prev, v: video.id })} className={className}>
      {children}
    </Link>
  );
}

function Thumbnail({ video, className = "" }: { video: VideoItem; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl bg-muted ${className}`}>
      <img
        src={video.thumbnail}
        alt=""
        loading="lazy"
        className="aspect-video w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
    </div>
  );
}

function VideoText({ video, small = false }: { video: VideoItem; small?: boolean }) {
  return (
    <div className="min-w-0">
      <h3
        className={`line-clamp-2 font-medium leading-snug ${small ? "text-base lg:text-sm" : "text-base"}`}
      >
        {video.title}
      </h3>
      <p className={`mt-1 truncate text-muted-foreground ${small ? "text-sm lg:text-xs" : "text-sm"}`}>
        {video.channel}
      </p>
      <p className={`text-muted-foreground ${small ? "text-sm lg:text-xs" : "text-sm"}`}>
        {relativeTime(video.publishedAt)}
      </p>
    </div>
  );
}

function SearchProblem({ error }: { error: SearchError }) {
  if (error === "missing_key") {
    return (
      <Notice
        icon="key"
        title="検索にはYouTubeのAPIキーが必要です"
        body="キーが登録されると、キーワード検索が使えるようになります。YouTubeのURLを貼り付ければ、今すぐ再生できます。"
      />
    );
  }
  if (error === "quota") {
    return (
      <Notice
        title="いまは検索できません"
        body="本日の検索回数の上限に達したか、APIキーが無効です。URLの貼り付けによる再生は引き続き使えます。"
      />
    );
  }
  return <Notice title="検索に失敗しました" body="少し時間をおいて、もう一度お試しください。" />;
}

function Notice({ title, body, icon }: { title: string; body: string; icon?: "key" }) {
  const Icon = icon === "key" ? KeyRound : TriangleAlert;
  return (
    <div className="mx-auto mt-6 max-w-lg rounded-xl bg-card p-6 text-center ring-1 ring-border">
      <Icon className="mx-auto size-7 text-muted-foreground" aria-hidden />
      <h2 className="mt-3 text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}

function ResultsSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-1"
          : "grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      }
    >
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index}>
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="mt-3 h-4 w-4/5" />
          <Skeleton className="mt-2 h-3 w-2/5" />
        </div>
      ))}
    </div>
  );
}
