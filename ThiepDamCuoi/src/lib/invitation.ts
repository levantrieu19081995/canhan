export type Attendance = "yes" | "no" | "maybe";

export type WeddingSide = "bride" | "groom" | "both";

export interface FamilyDetails {
  fatherName: string;
  motherName: string;
  address: string;
}

export interface GiftDetails {
  enabled: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  qrImage: string;
}

export interface GalleryImage {
  id: string;
  src: string;
  alt: string;
}

export interface LoveVideo {
  id: string;
  src: string;
  title: string;
}

export interface WeddingScheduleItem {
  id: string;
  time: string;
  title: string;
  description: string;
}

export interface DressCodeColor {
  id: string;
  name: string;
  hex: string;
}

export interface DressCodeDetails {
  enabled: boolean;
  title: string;
  description: string;
  colors: DressCodeColor[];
}

export interface InvitationSettings {
  groomName: string;
  groomShortName: string;
  brideName: string;
  brideShortName: string;
  groomFamily: FamilyDetails;
  brideFamily: FamilyDetails;
  invitationText: string;
  weddingDate: string;
  weddingTime: string;
  lunarDate: string;
  venueName: string;
  venueAddress: string;
  mapUrl: string;
  schedule: WeddingScheduleItem[];
  dressCode: DressCodeDetails;
  heroImage: string;
  coupleImage: string;
  thankYouImage: string;
  gallery: GalleryImage[];
  primaryColor: string;
  paperColor: string;
  goldColor: string;
  musicUrl: string;
  thankYouMessage: string;
  giftDetails: GiftDetails;
}

export interface RSVPEntry {
  id: string;
  name: string;
  side: WeddingSide;
  message: string;
  attendance: Attendance;
  createdAt: string;
  guestSlug?: string;
  phone?: string;
  attireColor?: string;
}

export interface GuestInvitation {
  slug: string;
  name: string;
  salutation: string;
  side: WeddingSide;
  invitationMessage: string;
}

/** Convenient aliases for forms that prefer shorter type names. */
export type Family = FamilyDetails;
export type Gift = GiftDetails;
export type RSVP = RSVPEntry;
export type RSVPInput = Omit<RSVPEntry, "id" | "createdAt">;

export interface CalendarDay {
  /** Local calendar date in YYYY-MM-DD format. */
  date: string;
  day: number;
  isCurrentMonth: boolean;
  isWeddingDay: boolean;
  isToday: boolean;
}

export const defaultInvitation: InvitationSettings = {
  groomName: "Võ Xuân Tú",
  groomShortName: "Xuân Tú",
  brideName: "Lê Thị Thu Thảo",
  brideShortName: "Thu Thảo",
  groomFamily: {
    fatherName: "Ông Nguyễn Văn Minh",
    motherName: "Bà Lê Thị Thanh",
    address: "TP. Hồ Chí Minh",
  },
  brideFamily: {
    fatherName: "Ông Trần Văn An",
    motherName: "Bà Phạm Thị Hương",
    address: "TP. Hồ Chí Minh",
  },
  invitationText:
    "Trân trọng kính mời bạn đến dự lễ thành hôn và chung vui cùng gia đình chúng tôi.",
  weddingDate: "2026-12-19",
  weddingTime: "10:30",
  lunarDate: "11 tháng 11 năm Bính Ngọ",
  venueName: "Khách sạn Ninh Kiều Riverside",
  venueAddress:
    "Số 02 đường Hai Bà Trưng, phường Tân An, quận Ninh Kiều, thành phố Cần Thơ",
  mapUrl:
    "https://www.google.com/maps/place/Ninh+Kieu+Riverside+Hotel/@10.0366252,105.7871173,1080m/data=!3m2!1e3!4b1!4m9!3m8!1s0x31a06382f0044189:0xb75aa051073c9b04!5m2!4m1!1i2!8m2!3d10.0366199!4d105.7896922!16s%2Fg%2F11l6_crk8l?entry=ttu&g_ep=EgoyMDI2MTAxMy4wIKXMDSoASAFQAw%3D%3D",
  schedule: [
    {
      id: "welcome",
      time: "10:00",
      title: "Đón khách",
      description: "Chụp ảnh lưu niệm cùng cô dâu và chú rể",
    },
    {
      id: "ceremony",
      time: "10:30",
      title: "Lễ thành hôn",
      description: "Nghi thức chính thức và trao lời nguyện ước",
    },
    {
      id: "reception",
      time: "11:00",
      title: "Khai tiệc",
      description: "Cùng nâng ly và thưởng thức tiệc cưới",
    },
    {
      id: "farewell",
      time: "13:00",
      title: "Gửi lời cảm ơn",
      description: "Khép lại ngày vui bằng những khoảnh khắc đáng nhớ",
    },
  ],
  dressCode: {
    enabled: true,
    title: "Thanh lịch & ấm áp",
    description:
      "Sự hiện diện của bạn là niềm vui của chúng mình. Nếu thuận tiện, hãy cùng hòa vào những gam màu dịu dàng của ngày cưới.",
    colors: [
      { id: "cream", name: "Kem", hex: "#F3E6CF" },
      { id: "beige", name: "Be", hex: "#D7BE9D" },
      { id: "wine", name: "Đỏ rượu", hex: "#7B1822" },
      { id: "olive", name: "Xanh olive", hex: "#73785A" },
      { id: "brown", name: "Nâu", hex: "#7B5B4B" },
    ],
  },
  heroImage: "/images/couple-hero.png",
  coupleImage: "/images/couple-garden.png",
  thankYouImage: "/images/couple-window.png",
  gallery: [],
  primaryColor: "#7b1822",
  paperColor: "#fffaf0",
  goldColor: "#b59655",
  musicUrl: "/nhac-cuoi/today-i-wear-forever.mp3",
  thankYouMessage:
    "Cảm ơn bạn đã dành thời gian đến chung vui và gửi những lời chúc tốt đẹp nhất đến chúng mình.",
  giftDetails: {
    enabled: false,
    bankName: "",
    accountName: "",
    accountNumber: "",
    qrImage: "",
  },
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function padDatePart(value: number): string {
  return String(value).padStart(2, "0");
}

function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

/** Parses a YYYY-MM-DD value as local time, avoiding UTC date shifts. */
export function parseWeddingDate(value: string): Date | null {
  const match = DATE_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isValidWeddingDate(value: string): boolean {
  return parseWeddingDate(value) !== null;
}

/** Keeps the lunar date clean when the view adds the “Nhằm ngày” prefix. */
export function normalizeLunarDate(value: string): string {
  return value.trim().replace(/^(?:nhằm\s+)?ngày\s+/i, "");
}

/**
 * Formats a YYYY-MM-DD value without the common one-day timezone offset.
 * Invalid or unfinished form values are returned unchanged.
 */
export function formatWeddingDate(
  value: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  },
  locale = "vi-VN",
): string {
  const date = parseWeddingDate(value);
  if (!date) return value;

  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return value;
  }
}

/** Returns the wedding date combined with an optional HH:mm time. */
export function getWeddingDateTime(dateValue: string, timeValue = "00:00"): Date | null {
  const date = parseWeddingDate(dateValue);
  if (!date) return null;

  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(timeValue.trim());
  if (!timeMatch) return date;

  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  if (hours > 23 || minutes > 59) return date;

  date.setHours(hours, minutes, 0, 0);
  return date;
}

/**
 * Builds a fixed six-week calendar around the supplied wedding date.
 * `weekStartsOn` is 1 for Monday (the default) or 0 for Sunday.
 */
export function getCalendarDays(
  weddingDate: string,
  weekStartsOn: 0 | 1 = 1,
): CalendarDay[] {
  const selected = parseWeddingDate(weddingDate);
  if (!selected) return [];

  const firstOfMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const leadingDays = (firstOfMonth.getDay() - weekStartsOn + 7) % 7;
  const firstCell = new Date(
    selected.getFullYear(),
    selected.getMonth(),
    1 - leadingDays,
  );
  const selectedKey = toLocalDateString(selected);
  const todayKey = toLocalDateString(new Date());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      firstCell.getFullYear(),
      firstCell.getMonth(),
      firstCell.getDate() + index,
    );
    const dateKey = toLocalDateString(date);

    return {
      date: dateKey,
      day: date.getDate(),
      isCurrentMonth: date.getMonth() === selected.getMonth(),
      isWeddingDay: dateKey === selectedKey,
      isToday: dateKey === todayKey,
    };
  });
}

const SAFE_EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * Normalizes a user-entered external link and rejects script/data URLs.
 * Bare domains are promoted to HTTPS. The fallback is suitable for `href`.
 */
export function safeExternalUrl(
  value: string | null | undefined,
  fallback = "#",
): string {
  const candidate = value?.trim();
  if (!candidate) return fallback;

  const normalized = /^(?:www\.|[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:\/|$))/i.test(candidate)
    ? `https://${candidate}`
    : candidate;

  try {
    const url = new URL(normalized);
    return SAFE_EXTERNAL_PROTOCOLS.has(url.protocol) ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}

export function isSafeExternalUrl(value: string | null | undefined): boolean {
  return safeExternalUrl(value, "") !== "";
}

/** Alias with a discoverable getter-style name for UI components. */
export const getSafeExternalUrl = safeExternalUrl;
