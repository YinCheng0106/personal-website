import { projectArt } from "./og-art";
import { fitTitle, shortDescription } from "./og-text";
import { readFile } from "fs/promises";
import { join } from "path";
import { createImageResponse } from "takumi-js/response";

const fontDir = join(process.cwd(), "public", "fonts");

const fontsPromise = (async () => {
  const [bold, regular] = await Promise.all([
    readFile(join(fontDir, "NotoSerifTC-Bold.ttf")),
    readFile(join(fontDir, "NotoSerifTC-Regular.ttf")),
  ]);
  return [
    { name: "NotoSerifTC", data: bold, weight: 700 },
    { name: "NotoSerifTC", data: regular, weight: 400 },
  ] as const;
})();

export const OG_SIZE = { width: 1200, height: 630 } as const;

const BG = "#0E0E0E";
const FG = "#FAFAFA";
const MUTED = "#DADCE0";
const FAINT = "rgba(250, 250, 250, 0.10)";

const baseLayer = {
  width: "100%",
  height: "100%",
  display: "flex",
  backgroundColor: BG,
  color: FG,
  fontFamily: "NotoSerifTC, serif",
} as const;

export function OgFrameHome() {
  return (
    <div
      style={{
        ...baseLayer,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage:
          "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.08), transparent 60%)",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 200,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        YinCheng
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 36,
          alignItems: "center",
          gap: 18,
          color: MUTED,
          fontSize: 36,
          letterSpacing: "0.03em",
        }}
      >
        <span style={{ width: 48, height: 1, backgroundColor: MUTED }} />
        <span>Software Engineering · Product Development</span>
        <span style={{ width: 48, height: 1, backgroundColor: MUTED }} />
      </div>
    </div>
  );
}

type AboutFrameProps = {
  avatarSrc: string;
};

export function OgFrameAbout({ avatarSrc }: AboutFrameProps) {
  return (
    <div
      style={{
        ...baseLayer,
        flexDirection: "row",
        alignItems: "center",
        padding: 80,
        backgroundImage:
          "radial-gradient(circle at 85% 50%, rgba(255,255,255,0.07), transparent 55%)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          paddingRight: 56,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 38,
            color: MUTED,
            letterSpacing: "0.03em",
            marginBottom: 24,
          }}
        >
          YinCheng
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 144,
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          關於我
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: 30,
            color: MUTED,
            lineHeight: 1.5,
            maxWidth: 540,
          }}
        >
          從網頁前端到 iOS 原生開發
        </div>
      </div>
      <div
        style={{
          display: "flex",
          width: 380,
          height: 380,
          borderRadius: 9999,
          overflow: "hidden",
          border: `1px solid ${FAINT}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarSrc}
          alt="YinCheng"
          width={380}
          height={380}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    </div>
  );
}

type CoverProps = {
  title: string;
  description: string;
  category: string;
  detail: string;
  art?: ReturnType<typeof projectArt>;
};

function Cover({ title, description, category, detail, art }: CoverProps) {
  const { size, lines } = fitTitle(title, art ? 744 : 1040, 132);
  const color = art?.color ?? "#DDD9CF";
  const shade = art?.shade ?? "#2A2927";
  return (
    <div
      style={{
        ...baseLayer,
        flexDirection: "column",
        padding: "52px 68px",
        backgroundImage: `radial-gradient(circle at 84% 50%, ${shade}, transparent 44%)`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 36,
          fontWeight: 700,
        }}
      >
        YinCheng<span style={{ fontSize: 30, color }}>{category}</span>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: size,
              lineHeight: 1.22,
              fontWeight: 700,
            }}
          >
            {lines.map((line, index) => (
              <div key={index} style={{ whiteSpace: "nowrap" }}>
                {line}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 39, color: MUTED, lineHeight: 1.4 }}>
            {shortDescription(description, art ? 17 : 24)}
          </div>
        </div>
        {art && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={art.src} alt="" width={280} height={280} />
        )}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 30,
          borderTop: "2px solid #656565",
          paddingTop: 24,
          color: MUTED,
        }}
      >
        yincheng.app<span style={{ color }}>{detail}</span>
      </div>
    </div>
  );
}

export function OgFrameProject({
  title,
  slug,
  description,
}: {
  title: string;
  slug?: string;
  description: string;
}) {
  const art = slug ? projectArt(slug) : undefined;
  return (
    <Cover
      title={title}
      description={art?.caption ?? description}
      category={art?.category ?? "作品集"}
      detail={art?.detail ?? "開源協作與個人作品"}
      art={art}
    />
  );
}

export function OgFrameBlog({
  title,
  description,
  date,
  readingTime,
}: {
  title: string;
  description: string;
  date?: string;
  readingTime?: string;
}) {
  return (
    <Cover
      title={title}
      description={description}
      category="技術筆記"
      detail={
        date
          ? [date, readingTime].filter(Boolean).join(" · ")
          : "軟體開發與設計"
      }
    />
  );
}

export async function getOgImageResponse() {
  const fonts = await fontsPromise;
  return createImageResponse({
    ...OG_SIZE,
    fonts: [...fonts],
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
