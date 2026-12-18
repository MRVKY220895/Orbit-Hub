import type { CalendarReminder } from './types';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const MURUGAN_SHASHTI_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <radialGradient id="mgBg" cx="50%" cy="42%" r="65%">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="38%" stop-color="#EA580C"/>
      <stop offset="80%" stop-color="#7C2D12"/>
      <stop offset="100%" stop-color="#2E1065"/>
    </radialGradient>
    <linearGradient id="velGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="50%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <radialGradient id="peacockEye" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#1E3A8A"/>
      <stop offset="45%" stop-color="#06B6D4"/>
      <stop offset="78%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </radialGradient>
  </defs>
  <rect width="360" height="220" fill="url(#mgBg)"/>
  <!-- Divine Aura Rays -->
  <g stroke="#FDE68A" stroke-opacity="0.26" stroke-width="2">
    <circle cx="180" cy="95" r="72" fill="none"/>
    <circle cx="180" cy="95" r="54" fill="none" stroke-dasharray="4 4"/>
    <line x1="180" y1="12" x2="180" y2="34"/>
    <line x1="120" y1="30" x2="136" y2="48"/>
    <line x1="240" y1="30" x2="224" y2="48"/>
    <line x1="95" y1="78" x2="118" y2="84"/>
    <line x1="265" y1="78" x2="242" y2="84"/>
  </g>
  <!-- Peacock Feathers Fan -->
  <g opacity="0.92">
    <ellipse cx="122" cy="112" rx="20" ry="30" transform="rotate(-28 122 112)" fill="url(#peacockEye)"/>
    <ellipse cx="238" cy="112" rx="20" ry="30" transform="rotate(28 238 112)" fill="url(#peacockEye)"/>
    <ellipse cx="144" cy="84" rx="16" ry="24" transform="rotate(-14 144 84)" fill="url(#peacockEye)"/>
    <ellipse cx="216" cy="84" rx="16" ry="24" transform="rotate(14 216 84)" fill="url(#peacockEye)"/>
  </g>
  <!-- Sacred Golden Vel (Lord Murugan) -->
  <path d="M180 22 C196 52 204 72 180 104 C156 72 164 52 180 22 Z" fill="url(#velGold)" stroke="#FEF9C3" stroke-width="2"/>
  <!-- Vibhuti 3 Stripes & Kumkum Tilak on Vel -->
  <g stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.92">
    <line x1="170" y1="58" x2="190" y2="58"/>
    <line x1="168" y1="65" x2="192" y2="65"/>
    <line x1="170" y1="72" x2="190" y2="72"/>
  </g>
  <circle cx="180" cy="65" r="3.4" fill="#DC2626"/>
  <!-- Vel Shaft -->
  <rect x="176.5" y="102" width="7" height="92" rx="3.5" fill="url(#velGold)"/>
  <ellipse cx="180" cy="105" rx="13" ry="4.5" fill="#FDE047"/>
  <!-- Sacred Banner -->
  <text x="180" y="208" text-anchor="middle" fill="#FEF9C3" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="1.5">OM SARAVANA BHAVA · SHASHTI</text>
</svg>
`);

export const DIWALI_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <radialGradient id="dwBg" cx="50%" cy="60%" r="70%">
      <stop offset="0%" stop-color="#92400E"/>
      <stop offset="55%" stop-color="#3B0764"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </radialGradient>
  </defs>
  <rect width="360" height="220" fill="url(#dwBg)"/>
  <g fill="#FDE047" opacity="0.75">
    <circle cx="65" cy="45" r="3"/><circle cx="95" cy="30" r="2"/><circle cx="290" cy="50" r="3"/>
    <circle cx="260" cy="34" r="2"/><circle cx="130" cy="55" r="2"/><circle cx="235" cy="62" r="2.5"/>
  </g>
  <!-- Glowing Flame -->
  <path d="M180 46 C198 78 202 98 180 116 C158 98 162 78 180 46 Z" fill="#F59E0B"/>
  <path d="M180 64 C190 84 192 98 180 110 C168 98 170 84 180 64 Z" fill="#FEF08A"/>
  <!-- Traditional Diya -->
  <path d="M110 120 Q180 138 250 120 Q232 164 180 168 Q128 164 110 120 Z" fill="#D97706" stroke="#FDE68A" stroke-width="2.5"/>
  <text x="180" y="202" text-anchor="middle" fill="#FEF08A" font-family="Georgia, serif" font-size="14" font-weight="bold" letter-spacing="2">HAPPY DIWALI</text>
</svg>
`);

export const PONGAL_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <linearGradient id="pgBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="55%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#14532D"/>
    </linearGradient>
  </defs>
  <rect width="360" height="220" fill="url(#pgBg)"/>
  <circle cx="180" cy="82" r="46" fill="#FEF08A" opacity="0.9"/>
  <!-- Sugarcane stalks -->
  <line x1="90" y1="190" x2="132" y2="32" stroke="#22C55E" stroke-width="8" stroke-linecap="round"/>
  <line x1="270" y1="190" x2="228" y2="32" stroke="#22C55E" stroke-width="8" stroke-linecap="round"/>
  <!-- Pongal Pot -->
  <ellipse cx="180" cy="144" rx="44" ry="34" fill="#B45309" stroke="#FDE68A" stroke-width="2.5"/>
  <ellipse cx="180" cy="112" rx="30" ry="9" fill="#FFFBEB"/>
  <circle cx="166" cy="108" r="8" fill="#FFFBEB"/><circle cx="180" cy="104" r="10" fill="#FFFBEB"/><circle cx="194" cy="108" r="8" fill="#FFFBEB"/>
  <text x="180" y="206" text-anchor="middle" fill="#FEF9C3" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="1.5">HAPPY PONGAL · SANKRANTI</text>
</svg>
`);

export const GANESH_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <radialGradient id="gnBg" cx="50%" cy="45%" r="65%">
      <stop offset="0%" stop-color="#FBBF24"/>
      <stop offset="55%" stop-color="#B91C1C"/>
      <stop offset="100%" stop-color="#450A0A"/>
    </radialGradient>
  </defs>
  <rect width="360" height="220" fill="url(#gnBg)"/>
  <circle cx="180" cy="96" r="56" fill="none" stroke="#FEF08A" stroke-width="2" stroke-dasharray="5 4" opacity="0.65"/>
  <circle cx="180" cy="94" r="36" fill="#FDE047" opacity="0.92"/>
  <path d="M180 72 C192 78 192 94 182 104 C174 112 184 124 196 120" fill="none" stroke="#991B1B" stroke-width="5" stroke-linecap="round"/>
  <circle cx="168" cy="86" r="3" fill="#7F1D1D"/><circle cx="192" cy="86" r="3" fill="#7F1D1D"/>
  <text x="180" y="202" text-anchor="middle" fill="#FEF08A" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="1.5">OM GANESHAYA NAMAHA</text>
</svg>
`);

export const SHIVARATRI_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <radialGradient id="shBg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#312E81"/>
      <stop offset="60%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#020617"/>
    </radialGradient>
  </defs>
  <rect width="360" height="220" fill="url(#shBg)"/>
  <circle cx="235" cy="56" r="18" fill="#E2E8F0"/>
  <circle cx="243" cy="52" r="16" fill="#1E1B4B"/>
  <!-- Trishul -->
  <g stroke="#FDE047" stroke-width="4" fill="none" stroke-linecap="round">
    <line x1="180" y1="36" x2="180" y2="178"/>
    <path d="M152 54 C152 90 180 96 180 96 C180 96 208 90 208 54"/>
  </g>
  <text x="180" y="204" text-anchor="middle" fill="#E0E7FF" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="1.5">MAHA SHIVARATRI</text>
</svg>
`);

export const HOLI_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <rect width="360" height="220" fill="#1E1B4B"/>
  <circle cx="95" cy="85" r="58" fill="#EC4899" opacity="0.72"/>
  <circle cx="185" cy="70" r="62" fill="#F59E0B" opacity="0.72"/>
  <circle cx="265" cy="95" r="56" fill="#06B6D4" opacity="0.72"/>
  <circle cx="145" cy="140" r="52" fill="#10B981" opacity="0.72"/>
  <circle cx="225" cy="145" r="48" fill="#A855F7" opacity="0.72"/>
  <text x="180" y="204" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="14" font-weight="bold" letter-spacing="2">HAPPY HOLI</text>
</svg>
`);

export const CELEBRATION_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <defs>
    <linearGradient id="celBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4C1D95"/>
      <stop offset="50%" stop-color="#BE185D"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="360" height="220" fill="url(#celBg)"/>
  <g stroke="#FDE047" stroke-width="2.2" opacity="0.85">
    <line x1="180" y1="45" x2="180" y2="115"/><line x1="145" y1="80" x2="215" y2="80"/>
    <line x1="155" y1="55" x2="205" y2="105"/><line x1="205" y1="55" x2="155" y2="105"/>
  </g>
  <circle cx="180" cy="80" r="14" fill="#FEF08A"/>
  <text x="180" y="202" text-anchor="middle" fill="#FEF9C3" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="2">FESTIVAL CELEBRATION</text>
</svg>
`);

export const CHRISTMAS_ART = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">
  <rect width="360" height="220" fill="#064E3B"/>
  <polygon points="180,36 135,112 225,112" fill="#10B981"/>
  <polygon points="180,72 120,156 240,156" fill="#059669"/>
  <rect x="170" y="156" width="20" height="24" fill="#78350F"/>
  <circle cx="180" cy="34" r="9" fill="#FDE047"/>
  <circle cx="165" cy="96" r="4" fill="#F43F5E"/><circle cx="196" cy="118" r="4" fill="#FDE047"/><circle cx="154" cy="138" r="4" fill="#38BDF8"/>
  <text x="180" y="204" text-anchor="middle" fill="#FEF9C3" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="2">MERRY CHRISTMAS</text>
</svg>
`);

export function getArtworkForFestivalTitle(title: string): string {
  const t = title.toLowerCase();
  if (
    t.includes('shashti') ||
    t.includes('sashti') ||
    t.includes('murugan') ||
    t.includes('thaipusam') ||
    t.includes('panguni') ||
    t.includes('vaikasi') ||
    t.includes('skanda') ||
    t.includes('karthigai')
  ) {
    return MURUGAN_SHASHTI_ART;
  }
  if (t.includes('diwali') || t.includes('deepavali')) return DIWALI_ART;
  if (t.includes('pongal') || t.includes('sankranti')) return PONGAL_ART;
  if (t.includes('ganesh') || t.includes('vinayaka')) return GANESH_ART;
  if (t.includes('shiva')) return SHIVARATRI_ART;
  if (t.includes('holi')) return HOLI_ART;
  if (t.includes('christmas')) return CHRISTMAS_ART;
  return CELEBRATION_ART;
}

export interface FestivalPresetEntry {
  title: string;
  date: string;
  time: string;
  repeat: CalendarReminder['repeat'];
  notes: string;
  artwork: string;
}

/**
 * Complete Monthly Shashti (Valarpirai Sashti Vratam) + Major Murugan & Indian Festivals (2026 & 2027)
 */
export const SHASHTI_AND_FESTIVALS_PACK: FestivalPresetEntry[] = [
  // --- 2026 Monthly Shashti & Murugan Auspicious Days ---
  { title: 'Thai Shashti (Murugan Vratam)', date: '2026-01-24', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Thaipusam (Lord Murugan)', date: '2026-02-01', time: '06:30', repeat: 'none', notes: 'Auspicious Murugan festival', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Masi Shashti (Murugan Vratam)', date: '2026-02-22', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Panguni Shashti (Murugan Vratam)', date: '2026-03-24', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Panguni Uthiram (Lord Murugan)', date: '2026-04-02', time: '06:30', repeat: 'none', notes: 'Auspicious Murugan temple festival', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Chithirai Shashti (Murugan Vratam)', date: '2026-04-22', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Vaikasi Shashti (Murugan Vratam)', date: '2026-05-22', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Aani Shashti (Murugan Vratam)', date: '2026-06-20', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Aadi Shashti (Murugan Vratam)', date: '2026-07-20', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Aavani Shashti (Murugan Vratam)', date: '2026-08-18', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Purattasi Shashti (Murugan Vratam)', date: '2026-09-16', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Aippasi Shashti (Murugan Vratam)', date: '2026-10-16', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Skanda Sashti / Soorasamharam', date: '2026-11-15', time: '06:00', repeat: 'none', notes: 'Grand 6-day Skanda Sashti culmination · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Karthigai Deepam (Murugan)', date: '2026-11-24', time: '18:00', repeat: 'none', notes: 'Sacred festival of lights for Lord Murugan & Shiva', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Margazhi Shashti (Murugan Vratam)', date: '2026-12-14', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },

  // --- 2027 Monthly Shashti ---
  { title: 'Thai Shashti (Murugan Vratam)', date: '2027-01-13', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Thaipusam (Lord Murugan)', date: '2027-01-22', time: '06:30', repeat: 'none', notes: 'Auspicious Murugan festival', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Masi Shashti (Murugan Vratam)', date: '2027-02-12', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },
  { title: 'Panguni Shashti (Murugan Vratam)', date: '2027-03-13', time: '06:30', repeat: 'none', notes: 'Valarpirai Shashti Vratam · Lord Murugan', artwork: MURUGAN_SHASHTI_ART },

  // --- Major Festivals 2026 & 2027 with Dedicated Artwork ---
  { title: 'Pongal / Makar Sankranti', date: '2026-01-14', time: '08:00', repeat: 'none', notes: 'Harvest festival', artwork: PONGAL_ART },
  { title: 'Republic Day', date: '2026-01-26', time: '09:00', repeat: 'yearly', notes: 'National holiday', artwork: CELEBRATION_ART },
  { title: 'Maha Shivaratri', date: '2026-02-15', time: '18:00', repeat: 'none', notes: 'Night of Lord Shiva', artwork: SHIVARATRI_ART },
  { title: 'Holi', date: '2026-03-04', time: '09:00', repeat: 'none', notes: 'Festival of colors', artwork: HOLI_ART },
  { title: 'Tamil New Year / Puthandu', date: '2026-04-14', time: '08:00', repeat: 'yearly', notes: 'Tamil New Year celebration', artwork: CELEBRATION_ART },
  { title: 'Independence Day', date: '2026-08-15', time: '09:00', repeat: 'yearly', notes: 'National holiday', artwork: CELEBRATION_ART },
  { title: 'Vinayaka / Ganesh Chaturthi', date: '2026-09-14', time: '08:30', repeat: 'none', notes: 'Lord Ganesha festival', artwork: GANESH_ART },
  { title: 'Ayudha Pooja / Dussehra', date: '2026-10-20', time: '09:00', repeat: 'none', notes: 'Vijayadashami celebration', artwork: CELEBRATION_ART },
  { title: 'Diwali / Deepavali', date: '2026-11-08', time: '18:00', repeat: 'none', notes: 'Festival of lights', artwork: DIWALI_ART },
  { title: 'Christmas', date: '2026-12-25', time: '09:00', repeat: 'yearly', notes: 'Christmas holiday', artwork: CHRISTMAS_ART },
  { title: 'New Year Day', date: '2027-01-01', time: '09:00', repeat: 'yearly', notes: 'Happy New Year!', artwork: CELEBRATION_ART },
  { title: 'Pongal / Makar Sankranti', date: '2027-01-15', time: '08:00', repeat: 'none', notes: 'Harvest festival', artwork: PONGAL_ART },
];
