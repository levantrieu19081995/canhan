"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import {
  BRIDE_INVITATION_SITE,
  defaultInvitation,
  GROOM_INVITATION_SITE,
  normalizeLunarDate,
  type Attendance,
  type DressCodeColor,
  type DressCodeDetails,
  type FamilyDetails,
  type GalleryImage,
  type GiftDetails,
  type InvitationSettings,
  type InvitationSite,
  type LoveVideo,
  type RSVPEntry,
  type RSVPInput,
  type WeddingScheduleItem,
  type WeddingSide,
} from "@/lib/invitation";

export type {
  Attendance,
  DressCodeColor,
  DressCodeDetails,
  FamilyDetails,
  GalleryImage,
  GiftDetails,
  InvitationSettings,
  LoveVideo,
  RSVPEntry,
  RSVPInput,
  WeddingScheduleItem,
  WeddingSide,
} from "@/lib/invitation";

const INVITATION_STORAGE_KEY = "wedding-invitation:settings:v1";
const INVITATION_STORAGE_VERSION = 8;
const LEGACY_DEFAULT_WEDDING_DATE = "2026-12-20";
const LEGACY_DEFAULT_LUNAR_DATE = "12 tháng 11 năm Bính Ngọ";
const LEGACY_DEFAULT_GROOM_NAME = "Nguyễn Minh Khang";
const LEGACY_DEFAULT_GROOM_SHORT_NAME = "Minh Khang";
const LEGACY_DEFAULT_BRIDE_NAME = "Trần Ngọc Anh";
const LEGACY_DEFAULT_BRIDE_SHORT_NAME = "Ngọc Anh";
const LEGACY_DEFAULT_VENUE_NAME = "The Adora Center";
const LEGACY_DEFAULT_VENUE_ADDRESS =
  "431 Hoàng Văn Thụ, Phường 4, Quận Tân Bình, TP. Hồ Chí Minh";
const PREVIOUS_DEFAULT_GROOM_NAME = "Võ Xuân Tú";
const PREVIOUS_GROOM_FATHER_NAME = "Ông Vũ Xuân Thất";
const PREVIOUS_DEFAULT_GROOM_FAMILY: FamilyDetails = {
  fatherName: "Ông Nguyễn Văn Minh",
  motherName: "Bà Lê Thị Thanh",
  address: "TP. Hồ Chí Minh",
};
const PREVIOUS_DEFAULT_BRIDE_FAMILY: FamilyDetails = {
  fatherName: "Ông Trần Văn An",
  motherName: "Bà Phạm Thị Hương",
  address: "TP. Hồ Chí Minh",
};
const PREVIOUS_DEFAULT_INVITATION_TEXT =
  "Trân trọng kính mời bạn đến dự lễ thành hôn và chung vui cùng gia đình chúng tôi.";
const PREVIOUS_DEFAULT_WEDDING_TIME = "10:30";
const PREVIOUS_DEFAULT_VENUE_NAME = "Khách sạn Ninh Kiều Riverside";
const PREVIOUS_DEFAULT_VENUE_ADDRESS =
  "Số 02 đường Hai Bà Trưng, phường Tân An, quận Ninh Kiều, thành phố Cần Thơ";
const PREVIOUS_GROOM_SITE_VENUE_NAME = "Nhà Hàng Vạn Phát Riverside";
const PREVIOUS_GROOM_SITE_VENUE_ADDRESS =
  "02 Nguyễn Văn Cừ (Cồn Khương), phường Cái Khế, TP. Cần Thơ, sảnh 6, lầu 1";
const PREVIOUS_DEFAULT_SCHEDULE: WeddingScheduleItem[] = [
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
];

export interface InvitationContextValue {
  site: InvitationSite;
  invitation: InvitationSettings;
  setInvitation: Dispatch<SetStateAction<InvitationSettings>>;
  loveVideos: LoveVideo[];
  rsvps: RSVPEntry[];
  addRsvp: (input: RSVPInput) => Promise<RSVPEntry>;
  removeRsvp: (id: string) => Promise<void>;
  refreshRsvps: () => Promise<void>;
  refreshImages: () => Promise<void>;
  refreshLoveVideos: () => Promise<void>;
  resetInvitation: () => void;
  isHydrated: boolean;
}

interface InvitationProviderProps {
  children: ReactNode;
  site?: InvitationSite;
  initialInvitation?: InvitationSettings;
}

const InvitationContext = createContext<InvitationContextValue | undefined>(undefined);

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeFamily(value: unknown, fallback: FamilyDetails): FamilyDetails {
  const family = asRecord(value);
  if (!family) return { ...fallback };

  return {
    fatherName: stringOr(family.fatherName, fallback.fatherName),
    motherName: stringOr(family.motherName, fallback.motherName),
    address: stringOr(family.address, fallback.address),
  };
}

function familiesMatch(first: FamilyDetails, second: FamilyDetails): boolean {
  return first.fatherName === second.fatherName &&
    first.motherName === second.motherName &&
    first.address === second.address;
}

function normalizeGift(value: unknown, fallback: GiftDetails): GiftDetails {
  const gift = asRecord(value);
  if (!gift) return { ...fallback };

  return {
    enabled: booleanOr(gift.enabled, fallback.enabled),
    bankName: stringOr(gift.bankName, fallback.bankName),
    accountName: stringOr(gift.accountName, fallback.accountName),
    accountNumber: stringOr(gift.accountNumber, fallback.accountNumber),
    qrImage: fallback.qrImage,
  };
}

function normalizeGallery(
  value: unknown,
  fallback: GalleryImage[] = defaultInvitation.gallery,
): GalleryImage[] {
  if (!Array.isArray(value)) {
    return fallback.map((image) => ({ ...image }));
  }

  return value.flatMap((item, index) => {
    const image = asRecord(item);
    if (!image || typeof image.src !== "string" || !image.src.trim()) return [];

    return [
      {
        id:
          typeof image.id === "string" && image.id.trim()
            ? image.id
            : `gallery-${index + 1}`,
        src: image.src,
        alt: stringOr(image.alt, "Ảnh cưới"),
      },
    ];
  });
}

function normalizeSchedule(
  value: unknown,
  fallback: WeddingScheduleItem[] = defaultInvitation.schedule,
): WeddingScheduleItem[] {
  if (!Array.isArray(value)) {
    return fallback.map((item) => ({ ...item }));
  }

  return value.flatMap((item, index) => {
    const scheduleItem = asRecord(item);
    if (!scheduleItem) return [];
    const title = stringOr(scheduleItem.title, "").trim();
    if (!title) return [];

    return [{
      id: stringOr(scheduleItem.id, `schedule-${index + 1}`),
      time: stringOr(scheduleItem.time, ""),
      title,
      description: stringOr(scheduleItem.description, ""),
    }];
  });
}

function schedulesMatch(
  first: WeddingScheduleItem[],
  second: WeddingScheduleItem[],
): boolean {
  return first.length === second.length && first.every((item, index) => {
    const other = second[index];
    return item.id === other.id &&
      item.time === other.time &&
      item.title === other.title &&
      item.description === other.description;
  });
}

function normalizeDressColors(
  value: unknown,
  fallback: DressCodeColor[] = defaultInvitation.dressCode.colors,
): DressCodeColor[] {
  if (!Array.isArray(value)) {
    return fallback.map((color) => ({ ...color }));
  }

  return value.flatMap((item, index) => {
    const color = asRecord(item);
    if (!color) return [];
    const name = stringOr(color.name, "").trim();
    const hex = stringOr(color.hex, "").trim();
    if (!name || !/^#[0-9a-f]{6}$/i.test(hex)) return [];

    return [{
      id: stringOr(color.id, `dress-color-${index + 1}`),
      name,
      hex,
    }];
  });
}

function normalizeDressCode(value: unknown, fallback: DressCodeDetails): DressCodeDetails {
  const dressCode = asRecord(value);
  if (!dressCode) {
    return { ...fallback, colors: fallback.colors.map((color) => ({ ...color })) };
  }

  return {
    enabled: booleanOr(dressCode.enabled, fallback.enabled),
    title: stringOr(dressCode.title, fallback.title),
    description: stringOr(dressCode.description, fallback.description),
    colors: normalizeDressColors(dressCode.colors, fallback.colors),
  };
}

function cloneInvitation(source: InvitationSettings = defaultInvitation): InvitationSettings {
  return {
    ...source,
    groomFamily: { ...source.groomFamily },
    brideFamily: { ...source.brideFamily },
    giftDetails: { ...source.giftDetails },
    gallery: source.gallery.map((image) => ({ ...image })),
    schedule: source.schedule.map((item) => ({ ...item })),
    dressCode: {
      ...source.dressCode,
      colors: source.dressCode.colors.map((color) => ({ ...color })),
    },
  };
}

function normalizeInvitation(
  value: unknown,
  fallback: InvitationSettings = defaultInvitation,
  site: InvitationSite = BRIDE_INVITATION_SITE,
): InvitationSettings {
  const source = asRecord(value);
  if (!source) return cloneInvitation(fallback);

  const storedWeddingDate = stringOr(source.weddingDate, fallback.weddingDate);
  const storedLunarDate = normalizeLunarDate(stringOr(source.lunarDate, fallback.lunarDate));
  const isLegacyDefaultDate =
    storedWeddingDate === LEGACY_DEFAULT_WEDDING_DATE &&
    storedLunarDate === LEGACY_DEFAULT_LUNAR_DATE;
  const storedGroomName = stringOr(source.groomName, fallback.groomName);
  const storedGroomShortName = stringOr(source.groomShortName, fallback.groomShortName);
  const storedBrideName = stringOr(source.brideName, fallback.brideName);
  const storedBrideShortName = stringOr(source.brideShortName, fallback.brideShortName);
  const isLegacyDefaultCouple =
    storedGroomName === LEGACY_DEFAULT_GROOM_NAME &&
    storedGroomShortName === LEGACY_DEFAULT_GROOM_SHORT_NAME &&
    storedBrideName === LEGACY_DEFAULT_BRIDE_NAME &&
    storedBrideShortName === LEGACY_DEFAULT_BRIDE_SHORT_NAME;
  const storedVenueName = stringOr(source.venueName, fallback.venueName);
  const storedVenueAddress = stringOr(source.venueAddress, fallback.venueAddress);
  const isLegacyDefaultVenue =
    storedVenueName === LEGACY_DEFAULT_VENUE_NAME &&
    storedVenueAddress === LEGACY_DEFAULT_VENUE_ADDRESS;
  const storedVersion =
    typeof source.storageVersion === "number" ? source.storageVersion : 0;
  const shouldMigratePrintedInvitation = storedVersion < 3;
  const shouldMigrateFamilyDetails = storedVersion < 4;
  const shouldMigrateGroomFatherName = storedVersion < 5;
  const shouldMigrateGroomSiteDate =
    storedVersion < 6 &&
    site === GROOM_INVITATION_SITE &&
    storedWeddingDate === defaultInvitation.weddingDate &&
    storedLunarDate === defaultInvitation.lunarDate;
  const shouldMigrateGroomSiteVenue =
    storedVersion < 7 &&
    site === GROOM_INVITATION_SITE &&
    storedVenueName === defaultInvitation.venueName &&
    storedVenueAddress === defaultInvitation.venueAddress;
  const shouldCorrectGroomSiteVenue =
    storedVersion < 8 &&
    site === GROOM_INVITATION_SITE &&
    storedVenueName === PREVIOUS_GROOM_SITE_VENUE_NAME &&
    storedVenueAddress === PREVIOUS_GROOM_SITE_VENUE_ADDRESS;
  const storedGroomFamily = normalizeFamily(source.groomFamily, fallback.groomFamily);
  const storedBrideFamily = normalizeFamily(source.brideFamily, fallback.brideFamily);
  const storedInvitationText = stringOr(source.invitationText, fallback.invitationText);
  const storedWeddingTime = stringOr(source.weddingTime, fallback.weddingTime);
  const storedSchedule = normalizeSchedule(source.schedule, fallback.schedule);
  const isPreviousDefaultVenue =
    storedVenueName === PREVIOUS_DEFAULT_VENUE_NAME &&
    storedVenueAddress === PREVIOUS_DEFAULT_VENUE_ADDRESS;
  const storedMusicUrl = stringOr(source.musicUrl, fallback.musicUrl);
  const shouldMigrateLegacyMusic =
    storedVersion < 2 && !storedMusicUrl.trim();

  return {
    groomName:
      isLegacyDefaultCouple ||
      (shouldMigrateFamilyDetails && storedGroomName === PREVIOUS_DEFAULT_GROOM_NAME)
        ? fallback.groomName
        : storedGroomName,
    groomShortName: isLegacyDefaultCouple ? fallback.groomShortName : storedGroomShortName,
    brideName: isLegacyDefaultCouple ? fallback.brideName : storedBrideName,
    brideShortName: isLegacyDefaultCouple ? fallback.brideShortName : storedBrideShortName,
    groomFamily:
      shouldMigrateFamilyDetails &&
      familiesMatch(storedGroomFamily, PREVIOUS_DEFAULT_GROOM_FAMILY)
        ? { ...fallback.groomFamily }
        : shouldMigrateGroomFatherName &&
            storedGroomFamily.fatherName === PREVIOUS_GROOM_FATHER_NAME
          ? { ...storedGroomFamily, fatherName: fallback.groomFamily.fatherName }
        : storedGroomFamily,
    brideFamily:
      shouldMigrateFamilyDetails &&
      familiesMatch(storedBrideFamily, PREVIOUS_DEFAULT_BRIDE_FAMILY)
        ? { ...fallback.brideFamily }
        : storedBrideFamily,
    invitationText:
      shouldMigratePrintedInvitation && storedInvitationText === PREVIOUS_DEFAULT_INVITATION_TEXT
        ? fallback.invitationText
        : storedInvitationText,
    weddingDate:
      isLegacyDefaultDate || shouldMigrateGroomSiteDate
        ? fallback.weddingDate
        : storedWeddingDate,
    weddingTime:
      shouldMigratePrintedInvitation && storedWeddingTime === PREVIOUS_DEFAULT_WEDDING_TIME
        ? fallback.weddingTime
        : storedWeddingTime,
    lunarDate:
      isLegacyDefaultDate || shouldMigrateGroomSiteDate
        ? fallback.lunarDate
        : storedLunarDate,
    venueName:
      isLegacyDefaultVenue ||
      (shouldMigratePrintedInvitation && isPreviousDefaultVenue) ||
      shouldMigrateGroomSiteVenue ||
      shouldCorrectGroomSiteVenue
        ? fallback.venueName
        : storedVenueName,
    venueAddress:
      isLegacyDefaultVenue ||
      (shouldMigratePrintedInvitation && isPreviousDefaultVenue) ||
      shouldMigrateGroomSiteVenue ||
      shouldCorrectGroomSiteVenue
        ? fallback.venueAddress
        : storedVenueAddress,
    mapUrl:
      isLegacyDefaultVenue ||
      (shouldMigratePrintedInvitation && isPreviousDefaultVenue) ||
      shouldMigrateGroomSiteVenue ||
      shouldCorrectGroomSiteVenue
        ? fallback.mapUrl
        : stringOr(source.mapUrl, fallback.mapUrl),
    schedule:
      shouldMigratePrintedInvitation && schedulesMatch(storedSchedule, PREVIOUS_DEFAULT_SCHEDULE)
        ? fallback.schedule.map((item) => ({ ...item }))
        : storedSchedule,
    dressCode: normalizeDressCode(source.dressCode, fallback.dressCode),
    heroImage: fallback.heroImage,
    coupleImage: fallback.coupleImage,
    thankYouImage: fallback.thankYouImage,
    gallery: normalizeGallery(undefined),
    primaryColor: stringOr(source.primaryColor, fallback.primaryColor),
    paperColor: stringOr(source.paperColor, fallback.paperColor),
    goldColor: stringOr(source.goldColor, fallback.goldColor),
    musicUrl: shouldMigrateLegacyMusic ? fallback.musicUrl : storedMusicUrl,
    thankYouMessage: stringOr(source.thankYouMessage, fallback.thankYouMessage),
    giftDetails: normalizeGift(source.giftDetails, fallback.giftDetails),
  };
}

function isAttendance(value: unknown): value is Attendance {
  return value === "yes" || value === "no" || value === "maybe";
}

function isWeddingSide(value: unknown): value is WeddingSide {
  return value === "bride" || value === "groom" || value === "both";
}

function normalizeRsvps(value: unknown): RSVPEntry[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    const entry = asRecord(item);
    if (
      !entry ||
      typeof entry.id !== "string" ||
      typeof entry.name !== "string" ||
      !isWeddingSide(entry.side) ||
      !isAttendance(entry.attendance) ||
      typeof entry.createdAt !== "string"
    ) {
      return [];
    }

    return [
      {
        id: entry.id,
        name: entry.name,
        side: entry.side,
        message: stringOr(entry.message, ""),
        attendance: entry.attendance,
        createdAt: entry.createdAt,
        guestSlug: typeof entry.guestSlug === "string" ? entry.guestSlug : undefined,
        phone: typeof entry.phone === "string" ? entry.phone : undefined,
        attireColor: typeof entry.attireColor === "string" ? entry.attireColor : undefined,
      },
    ];
  });
}

function readStoredJson(key: string): unknown {
  try {
    const serialized = window.localStorage.getItem(key);
    return serialized === null ? undefined : JSON.parse(serialized);
  } catch {
    return undefined;
  }
}

function persistJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be disabled by the browser.
    // State remains usable for the current session even when persistence fails.
  }
}

function invitationForStorage(invitation: InvitationSettings) {
  const {
    heroImage: _heroImage,
    coupleImage: _coupleImage,
    thankYouImage: _thankYouImage,
    gallery: _gallery,
    giftDetails,
    ...content
  } = invitation;
  const { qrImage: _qrImage, ...giftContent } = giftDetails;
  return {
    ...content,
    giftDetails: giftContent,
    storageVersion: INVITATION_STORAGE_VERSION,
  };
}

function mergeStoredContentWithImages(
  stored: InvitationSettings,
  current: InvitationSettings,
): InvitationSettings {
  return {
    ...stored,
    heroImage: current.heroImage,
    coupleImage: current.coupleImage,
    thankYouImage: current.thankYouImage,
    gallery: current.gallery,
    giftDetails: {
      ...stored.giftDetails,
      qrImage: current.giftDetails.qrImage,
    },
  };
}

function responseError(payload: unknown, fallback: string): string {
  const body = asRecord(payload);
  return body && typeof body.error === "string" ? body.error : fallback;
}

function parseImageLibrary(value: unknown): Pick<
  InvitationSettings,
  "heroImage" | "coupleImage" | "thankYouImage" | "gallery"
> & { qrImage: string } {
  const body = asRecord(value);
  if (!body) throw new Error("Dữ liệu thư mục ảnh không hợp lệ.");
  const heroImage = stringOr(body.heroImage, "").trim();
  const coupleImage = stringOr(body.coupleImage, "").trim();
  const thankYouImage = stringOr(body.thankYouImage, "").trim();
  const gallery = normalizeGallery(body.gallery);
  if (!heroImage || !coupleImage || !thankYouImage) {
    throw new Error("Thư mục ảnh chưa có dữ liệu hợp lệ.");
  }

  return {
    heroImage,
    coupleImage,
    thankYouImage,
    gallery,
    qrImage: stringOr(body.qrImage, ""),
  };
}

function parseLoveVideos(value: unknown): LoveVideo[] {
  const body = asRecord(value);
  if (!body || !Array.isArray(body.videos)) {
    throw new Error("Dữ liệu thư mục video không hợp lệ.");
  }

  return body.videos.flatMap((item, index) => {
    const video = asRecord(item);
    const src = stringOr(video?.src, "").trim();
    if (!video || !src) return [];
    return [{
      id: stringOr(video.id, `love-video-${index + 1}`),
      src,
      title: stringOr(video.title, `Hành trình tình yêu ${index + 1}`),
    }];
  });
}

export function InvitationProvider({
  children,
  site = BRIDE_INVITATION_SITE,
  initialInvitation = defaultInvitation,
}: InvitationProviderProps) {
  const siteDefaultInvitation = useMemo(
    () => cloneInvitation(initialInvitation),
    [initialInvitation],
  );
  const [invitation, setInvitation] = useState<InvitationSettings>(() =>
    cloneInvitation(initialInvitation),
  );
  const [loveVideos, setLoveVideos] = useState<LoveVideo[]>([]);
  const [rsvps, setRsvps] = useState<RSVPEntry[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  const refreshImages = useCallback(async () => {
    const response = await fetch(`/api/images?time=${Date.now()}`, { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new Error(responseError(payload, "Không thể đọc thư mục ảnh cưới."));
    }
    const images = parseImageLibrary(payload);
    setInvitation((current) => ({
      ...current,
      heroImage: images.heroImage,
      coupleImage: images.coupleImage,
      thankYouImage: images.thankYouImage,
      gallery: images.gallery,
      giftDetails: { ...current.giftDetails, qrImage: images.qrImage },
    }));
  }, []);

  const refreshLoveVideos = useCallback(async () => {
    const response = await fetch(`/api/love-videos?time=${Date.now()}`, { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new Error(responseError(payload, "Không thể đọc thư mục video hành trình tình yêu."));
    }
    setLoveVideos(parseLoveVideos(payload));
  }, []);

  const refreshRsvps = useCallback(async () => {
    const response = await fetch(`/api/rsvps?time=${Date.now()}`, { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new Error(responseError(payload, "Không thể đọc danh sách khách."));
    }
    const body = asRecord(payload);
    setRsvps(normalizeRsvps(body?.rsvps));
  }, []);

  useEffect(() => {
    setInvitation(
      normalizeInvitation(
        readStoredJson(INVITATION_STORAGE_KEY),
        siteDefaultInvitation,
        site,
      ),
    );
    setIsHydrated(true);
    void refreshImages().catch(() => {
      // Keep the built-in fallback images if the folder cannot be read.
    });
    void refreshLoveVideos().catch(() => {
      // Hide the love journey section when the video folder cannot be read.
    });
  }, [refreshImages, refreshLoveVideos, site, siteDefaultInvitation]);

  useEffect(() => {
    if (!isHydrated) return;
    persistJson(INVITATION_STORAGE_KEY, invitationForStorage(invitation));
  }, [invitation, isHydrated]);

  useEffect(() => {
    function syncOtherTabs(event: StorageEvent) {
      if (event.storageArea !== window.localStorage) return;

      if (event.key === INVITATION_STORAGE_KEY) {
        try {
          const stored = normalizeInvitation(
            event.newValue === null ? undefined : JSON.parse(event.newValue),
            siteDefaultInvitation,
            site,
          );
          setInvitation((current) => mergeStoredContentWithImages(stored, current));
        } catch {
          // Ignore a malformed write from another tab.
        }
      }

      if (event.key === null) {
        setInvitation((current) =>
          mergeStoredContentWithImages(cloneInvitation(siteDefaultInvitation), current),
        );
        void refreshImages().catch(() => undefined);
      }
    }

    window.addEventListener("storage", syncOtherTabs);
    return () => window.removeEventListener("storage", syncOtherTabs);
  }, [refreshImages, site, siteDefaultInvitation]);

  const addRsvp = useCallback(async (input: RSVPInput): Promise<RSVPEntry> => {
    const response = await fetch("/api/rsvps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new Error(responseError(payload, "Không thể lưu phản hồi lúc này."));
    }
    const body = asRecord(payload);
    const entries = normalizeRsvps(body?.rsvp ? [body.rsvp] : []);
    const entry = entries[0];
    if (!entry) throw new Error("Máy chủ trả về phản hồi không hợp lệ.");
    setRsvps((current) => [entry, ...current]);
    return entry;
  }, []);

  const removeRsvp = useCallback(async (id: string): Promise<void> => {
    const response = await fetch(`/api/rsvps?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new Error(responseError(payload, "Không thể xóa phản hồi lúc này."));
    }
    setRsvps((current) => current.filter((entry) => entry.id !== id));
  }, []);

  const resetInvitation = useCallback(() => {
    setInvitation((current) => ({
      ...cloneInvitation(siteDefaultInvitation),
      heroImage: current.heroImage,
      coupleImage: current.coupleImage,
      thankYouImage: current.thankYouImage,
      gallery: current.gallery,
      giftDetails: {
        ...cloneInvitation(siteDefaultInvitation).giftDetails,
        qrImage: current.giftDetails.qrImage,
      },
    }));
  }, [siteDefaultInvitation]);

  const contextValue = useMemo<InvitationContextValue>(
    () => ({
      site,
      invitation,
      setInvitation,
      loveVideos,
      rsvps,
      addRsvp,
      removeRsvp,
      refreshRsvps,
      refreshImages,
      refreshLoveVideos,
      resetInvitation,
      isHydrated,
    }),
    [
      site,
      invitation,
      loveVideos,
      rsvps,
      addRsvp,
      removeRsvp,
      refreshRsvps,
      refreshImages,
      refreshLoveVideos,
      resetInvitation,
      isHydrated,
    ],
  );

  return <InvitationContext.Provider value={contextValue}>{children}</InvitationContext.Provider>;
}

export function useInvitation(): InvitationContextValue {
  const context = useContext(InvitationContext);
  if (!context) {
    throw new Error("useInvitation must be used within an InvitationProvider");
  }
  return context;
}

export default InvitationProvider;
