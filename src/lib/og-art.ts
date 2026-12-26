// Original, static line drawings. Never interpolate content or remote URLs into SVG.
const designs = {
  dpip: {
    category: "開源協作",
    caption: "iOS 天氣小工具與地震報告分享",
    detail: "SwiftUI · WidgetKit · Flutter",
    color: "#9CD6EF",
    shade: "#173849",
    drawing:
      '<circle opacity=".24" cx="140" cy="140" r="126"/><circle opacity=".43" cx="140" cy="140" r="98"/><circle opacity=".8" cx="140" cy="140" r="69"/><path stroke-width="6" d="M3 145H81L98 118L116 174L139 67L160 204L181 118L197 145H277"/>',
  },
  "personai-api": {
    category: "畢業專題",
    caption: "如何分辨深蹲和坐姿屈膝？",
    detail: "MediaPipe Pose · FastAPI",
    color: "#ACE6CA",
    shade: "#173A32",
    drawing:
      '<g opacity=".3"><path d="M45 251H244M110 215A100 100 0 0 1 198 66"/><circle cx="144" cy="150" r="124"/></g><circle cx="158" cy="45" r="17"/><path stroke-width="6" d="M150 65L135 85L90 159L184 174L166 240H212M135 85L192 94L246 92"/><g fill="#183831"><circle cx="90" cy="159" r="10"/><circle cx="184" cy="174" r="10"/><circle cx="135" cy="85" r="10"/></g><path d="M140 168Q136 196 172 211" stroke-dasharray="4 6"/>',
  },
  "personal-website": {
    category: "個人網站",
    caption: "文章、作品與發布流程",
    detail: "Next.js · MDX",
    color: "#E0C5FF",
    shade: "#39274D",
    drawing:
      '<rect x="47" y="40" width="220" height="164" rx="12" opacity=".32"/><rect x="16" y="74" width="220" height="164" rx="12"/><path d="M16 111H236M35 92h2m12 0h2m12 0h2M120 144H209M120 169H190M120 194H164" stroke-width="5"/><path d="M42 143H92V205H42Z" opacity=".65"/>',
  },
  quotamew: {
    category: "macOS 工具",
    caption: "在選單列查看 Codex 剩餘額度",
    detail: "Swift · AI 協作開發",
    color: "#F2C690",
    shade: "#423020",
    drawing:
      '<g stroke-width="12"><circle cx="140" cy="140" r="110" opacity=".18"/><circle cx="140" cy="140" r="76" opacity=".18"/><path d="M140 30A110 110 0 1 1 30 140M140 64A76 76 0 0 1 202 184"/></g><path d="M112 157V113L130 125Q140 122 150 125L168 113V157Q140 184 112 157Z"/><path d="M129 145v3m22-3v3" stroke-width="5"/>',
  },
  "yinla-bot": {
    category: "Discord 機器人",
    caption: "從一則重複的油價通知查起",
    detail: "JavaScript · discord.js",
    color: "#ABBEFF",
    shade: "#222D54",
    drawing:
      '<path opacity=".4" d="M115 52V42Q115 22 135 22H244Q264 22 264 42V139Q264 159 244 159H236V194L210 173"/><path d="M45 68H178Q200 68 200 90V190Q200 212 178 212H110L56 254V212H45Q20 212 20 190V90Q20 68 45 68Z"/><path d="M58 114H155M58 142H130M58 170H96" stroke-width="6"/>',
  },
  "iso-countries-utils": {
    category: "開發工具",
    caption: "國家代碼查詢、轉換與驗證",
    detail: "TypeScript · npm",
    color: "#BEE2B1",
    shade: "#263C26",
    drawing:
      '<circle cx="140" cy="140" r="119"/><ellipse cx="140" cy="140" rx="59" ry="119"/><path d="M21 140H259M140 21V259M40 78Q140 103 240 78M40 202Q140 177 240 202"/><circle cx="191" cy="90" r="13" stroke-width="6" fill="#223A23"/>',
  },
};

export function projectArt(slug: string) {
  if (!Object.hasOwn(designs, slug)) return;
  const { drawing, ...style } = designs[slug as keyof typeof designs];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280" width="280" height="280"><g fill="none" stroke="${style.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${drawing}</g></svg>`;
  return {
    ...style,
    src: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
  };
}
