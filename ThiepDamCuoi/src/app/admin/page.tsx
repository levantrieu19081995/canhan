"use client";

import Link from "next/link";
import {
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useInvitation } from "@/components/InvitationProvider";
import { WeddingInvitation } from "@/components/WeddingInvitation";
import type {
  Attendance,
  DressCodeColor,
  FamilyDetails,
  GiftDetails,
  InvitationSettings,
  WeddingScheduleItem,
} from "@/lib/invitation";
import { safeExternalUrl } from "@/lib/invitation";
import "./admin.css";

type AdminSection =
  | "general"
  | "families"
  | "event"
  | "appearance"
  | "images"
  | "rsvps"
  | "preview";

const SECTIONS: Array<{
  id: Exclude<AdminSection, "preview">;
  number: string;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: "general",
    number: "01",
    label: "Cô dâu & chú rể",
    shortLabel: "Cặp đôi",
    description: "Tên và lời mời",
  },
  {
    id: "families",
    number: "02",
    label: "Thông tin gia đình",
    shortLabel: "Gia đình",
    description: "Hai bên gia đình",
  },
  {
    id: "event",
    number: "03",
    label: "Lễ cưới & lịch trình",
    shortLabel: "Sự kiện",
    description: "Thời gian, bản đồ và trang phục",
  },
  {
    id: "appearance",
    number: "04",
    label: "Giao diện & quà mừng",
    shortLabel: "Giao diện",
    description: "Màu sắc, nhạc và ngân hàng",
  },
  {
    id: "images",
    number: "05",
    label: "Hình ảnh & video",
    shortLabel: "Media",
    description: "Ảnh cưới và hành trình tình yêu",
  },
  {
    id: "rsvps",
    number: "06",
    label: "Khách xác nhận",
    shortLabel: "Phản hồi",
    description: "Danh sách RSVP",
  },
];

const ATTENDANCE_LABELS: Record<Attendance, string> = {
  yes: "Sẽ tham dự",
  maybe: "Chưa chắc chắn",
  no: "Không thể tham dự",
};

const ATTENDANCE_CLASS: Record<Attendance, string> = {
  yes: "is-yes",
  maybe: "is-maybe",
  no: "is-no",
};

function Field({
  label,
  hint,
  required,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`admin-field ${className}`}>
      <span className="admin-field-label">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </span>
      {children}
      {hint ? <span className="admin-field-hint">{hint}</span> : null}
    </label>
  );
}

function SectionIntro({
  titleId,
  eyebrow,
  title,
  description,
  aside,
}: {
  titleId: string;
  eyebrow: string;
  title: string;
  description: string;
  aside?: ReactNode;
}) {
  return (
    <div className="section-intro">
      <div>
        <span className="section-eyebrow">{eyebrow}</span>
        <h2 id={titleId}>{title}</h2>
        <p>{description}</p>
      </div>
      {aside}
    </div>
  );
}

function getSideLabel(side: string) {
  const normalized = side.toLocaleLowerCase("vi");
  if (normalized.includes("groom") || normalized.includes("trai")) return "Nhà trai";
  if (normalized.includes("bride") || normalized.includes("gái")) return "Nhà gái";
  return side || "Khách mời";
}

function formatRsvpTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function AdminPage() {
  const {
    invitation,
    setInvitation,
    loveVideos,
    rsvps,
    removeRsvp,
    refreshRsvps,
    refreshImages,
    refreshLoveVideos,
    resetInvitation,
    isHydrated,
  } = useInvitation();
  const [activeSection, setActiveSection] = useState<AdminSection>("general");
  const [hasChanges, setHasChanges] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState("Tự động lưu trên thiết bị này");
  const [resetOpen, setResetOpen] = useState(false);
  const [refreshingImages, setRefreshingImages] = useState(false);
  const [imageMessage, setImageMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [refreshingRsvps, setRefreshingRsvps] = useState(false);
  const [rsvpMessage, setRsvpMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [rsvpSearch, setRsvpSearch] = useState("");
  const [attendanceFilter, setAttendanceFilter] = useState<"all" | Attendance>("all");
  const [previewOpeningToken, setPreviewOpeningToken] = useState(0);
  const [previewIsPlaying, setPreviewIsPlaying] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewPlaybackTimer = useRef<number | null>(null);
  const previewPlayingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (previewPlaybackTimer.current) window.clearTimeout(previewPlaybackTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!isHydrated || activeSection !== "rsvps") return;
    let active = true;
    setRefreshingRsvps(true);
    refreshRsvps()
      .then(() => {
        if (active) setRsvpMessage(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setRsvpMessage({
          type: "error",
          text: error instanceof Error ? error.message : "Không thể đọc danh sách phản hồi khách.",
        });
      })
      .finally(() => {
        if (active) setRefreshingRsvps(false);
      });
    return () => {
      active = false;
    };
  }, [activeSection, isHydrated, refreshRsvps]);

  useEffect(() => {
    if (!resetOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setResetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resetOpen]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(media.matches);
    updatePreference();
    media.addEventListener("change", updatePreference);
    return () => media.removeEventListener("change", updatePreference);
  }, []);

  const filteredRsvps = useMemo(() => {
    const query = rsvpSearch.trim().toLocaleLowerCase("vi");
    return rsvps.filter((entry) => {
      const matchesAttendance =
        attendanceFilter === "all" || entry.attendance === attendanceFilter;
      const matchesQuery =
        !query ||
        entry.name.toLocaleLowerCase("vi").includes(query) ||
        entry.message.toLocaleLowerCase("vi").includes(query) ||
        entry.attireColor?.toLocaleLowerCase("vi").includes(query) ||
        entry.side.toLocaleLowerCase("vi").includes(query);
      return matchesAttendance && matchesQuery;
    });
  }, [attendanceFilter, rsvpSearch, rsvps]);

  const rsvpSummary = useMemo(
    () => ({
      yes: rsvps.filter((entry) => entry.attendance === "yes").length,
      maybe: rsvps.filter((entry) => entry.attendance === "maybe").length,
      no: rsvps.filter((entry) => entry.attendance === "no").length,
    }),
    [rsvps],
  );

  const markChanged = () => {
    setHasChanges(true);
    setSaveFeedback("Thay đổi đã được tự động lưu");
  };

  const updateField = <Key extends keyof InvitationSettings>(
    field: Key,
    value: InvitationSettings[Key],
  ) => {
    setInvitation((current) => ({ ...current, [field]: value }));
    markChanged();
  };

  const updateFamily = (
    side: "groomFamily" | "brideFamily",
    field: keyof FamilyDetails,
    value: string,
  ) => {
    setInvitation((current) => ({
      ...current,
      [side]: { ...current[side], [field]: value },
    }));
    markChanged();
  };

  const updateGift = <Key extends keyof GiftDetails>(field: Key, value: GiftDetails[Key]) => {
    setInvitation((current) => ({
      ...current,
      giftDetails: { ...current.giftDetails, [field]: value },
    }));
    markChanged();
  };

  const createItemId = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const updateScheduleItem = (
    id: string,
    field: keyof Omit<WeddingScheduleItem, "id">,
    value: string,
  ) => {
    setInvitation((current) => ({
      ...current,
      schedule: current.schedule.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
    markChanged();
  };

  const addScheduleItem = () => {
    setInvitation((current) => ({
      ...current,
      schedule: [
        ...current.schedule,
        { id: createItemId("schedule"), time: "", title: "Hoạt động mới", description: "" },
      ],
    }));
    markChanged();
  };

  const removeScheduleItem = (id: string) => {
    setInvitation((current) => ({
      ...current,
      schedule: current.schedule.filter((item) => item.id !== id),
    }));
    markChanged();
  };

  const moveScheduleItem = (index: number, direction: -1 | 1) => {
    setInvitation((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.schedule.length) return current;
      const schedule = [...current.schedule];
      [schedule[index], schedule[targetIndex]] = [schedule[targetIndex], schedule[index]];
      return { ...current, schedule };
    });
    markChanged();
  };

  const updateDressCode = (
    field: "enabled" | "title" | "description",
    value: boolean | string,
  ) => {
    setInvitation((current) => ({
      ...current,
      dressCode: { ...current.dressCode, [field]: value },
    }));
    markChanged();
  };

  const updateDressColor = (
    id: string,
    field: keyof Omit<DressCodeColor, "id">,
    value: string,
  ) => {
    setInvitation((current) => ({
      ...current,
      dressCode: {
        ...current.dressCode,
        colors: current.dressCode.colors.map((color) =>
          color.id === id ? { ...color, [field]: value } : color,
        ),
      },
    }));
    markChanged();
  };

  const addDressColor = () => {
    setInvitation((current) => ({
      ...current,
      dressCode: {
        ...current.dressCode,
        colors: [
          ...current.dressCode.colors,
          { id: createItemId("dress-color"), name: "Màu mới", hex: "#D8C3A5" },
        ],
      },
    }));
    markChanged();
  };

  const removeDressColor = (id: string) => {
    setInvitation((current) => ({
      ...current,
      dressCode: {
        ...current.dressCode,
        colors: current.dressCode.colors.filter((color) => color.id !== id),
      },
    }));
    markChanged();
  };

  const handleManualSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setHasChanges(false);
    setSaveFeedback(
      `Đã lưu lúc ${new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date())}`,
    );
    saveTimer.current = setTimeout(() => {
      setSaveFeedback("Tự động lưu trên thiết bị này");
    }, 3500);
  };

  const handleRefreshImages = async () => {
    if (refreshingImages) return;
    setRefreshingImages(true);
    setImageMessage(null);
    try {
      await Promise.all([refreshImages(), refreshLoveVideos()]);
      setImageMessage({
        type: "success",
        text: "Đã đọc lại ảnh cưới và video hành trình tình yêu.",
      });
    } catch (error) {
      setImageMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Không thể làm mới thư mục ảnh.",
      });
    } finally {
      setRefreshingImages(false);
    }
  };

  const handleRefreshRsvps = async () => {
    if (refreshingRsvps) return;
    setRefreshingRsvps(true);
    setRsvpMessage(null);
    try {
      await refreshRsvps();
      setRsvpMessage({ type: "success", text: "Đã đọc lại danh sách phản hồi." });
    } catch (error) {
      setRsvpMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Không thể đọc danh sách phản hồi khách.",
      });
    } finally {
      setRefreshingRsvps(false);
    }
  };

  const handleReset = () => {
    resetInvitation();
    setResetOpen(false);
    setHasChanges(false);
    setImageMessage(null);
    setSaveFeedback("Đã khôi phục nội dung mẫu");
  };

  const handleDeleteRsvp = async (id: string, name: string) => {
    if (!window.confirm(`Xóa phản hồi của ${name}? Thao tác này không thể hoàn tác.`)) return;
    setRsvpMessage(null);
    try {
      await removeRsvp(id);
      setRsvpMessage({ type: "success", text: `Đã xóa phản hồi của ${name} khỏi danh sách.` });
    } catch (error) {
      setRsvpMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Không thể xóa phản hồi lúc này.",
      });
    }
  };

  const selectSection = (section: AdminSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const playPreviewOpening = () => {
    if (previewPlayingRef.current) return;

    previewPlayingRef.current = true;
    setPreviewIsPlaying(true);
    setPreviewOpeningToken((current) => current + 1);
    const playbackLength = prefersReducedMotion ? 980 : 2200;
    previewPlaybackTimer.current = window.setTimeout(() => {
      previewPlayingRef.current = false;
      setPreviewIsPlaying(false);
      previewPlaybackTimer.current = null;
    }, playbackLength);
  };

  if (!isHydrated) {
    return (
      <main className="admin-loading" aria-live="polite" aria-busy="true">
        <div className="admin-loading-mark" aria-hidden="true">
          M<span>&</span>A
        </div>
        <div className="admin-loading-line" />
        <p>Đang chuẩn bị trang quản lý thiệp cưới…</p>
      </main>
    );
  }

  const currentSection = SECTIONS.find((section) => section.id === activeSection);

  return (
    <main className="admin-page">
      <aside className="admin-sidebar" aria-label="Danh mục quản lý">
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">
            {invitation.groomShortName?.charAt(0) || "X"}
            <i>&</i>
            {invitation.brideShortName?.charAt(0) || "T"}
          </span>
          <div>
            <strong>Thiệp cưới</strong>
            <span>Wedding studio</span>
          </div>
        </div>

        <div className="sidebar-caption">Nội dung thiệp</div>
        <nav className="sidebar-nav">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={activeSection === section.id ? "is-active" : ""}
              onClick={() => selectSection(section.id)}
              aria-current={activeSection === section.id ? "page" : undefined}
            >
              <span className="sidebar-number" aria-hidden="true">
                {section.number}
              </span>
              <span>
                <strong>{section.label}</strong>
                <small>{section.description}</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-storage">
          <div>
            <span>Lưu trữ</span>
            <strong>Máy chủ</strong>
          </div>
          <div className="storage-track" aria-hidden="true">
            <span style={{ width: "100%" }} />
          </div>
          <small>Ảnh đọc từ một thư mục; phản hồi khách được lưu vào Google Sheets.</small>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-header">
          <div className="admin-header-copy">
            <span>Không gian quản lý</span>
            <h1>{currentSection?.label ?? "Xem trước thiệp"}</h1>
          </div>
          <div className="admin-header-actions">
            <div className={`save-state ${hasChanges ? "has-changes" : ""}`} aria-live="polite">
              <span aria-hidden="true" />
              {saveFeedback}
            </div>
            <Link href="/" className="admin-button is-quiet" aria-label="Mở thiệp cưới">
              <span aria-hidden="true">←</span> Xem thiệp
            </Link>
            <button type="button" className="admin-button is-primary" onClick={handleManualSave}>
              <span aria-hidden="true">✓</span> Lưu thay đổi
            </button>
          </div>
        </header>

        <nav className="mobile-tabs" aria-label="Các mục quản lý">
          {SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={activeSection === section.id ? "is-active" : ""}
              onClick={() => selectSection(section.id)}
              aria-current={activeSection === section.id ? "page" : undefined}
            >
              <span>{section.number}</span>
              {section.shortLabel}
            </button>
          ))}
          <button
            type="button"
            className={activeSection === "preview" ? "is-active" : ""}
            onClick={() => selectSection("preview")}
            aria-current={activeSection === "preview" ? "page" : undefined}
          >
            <span>07</span>
            Xem trước
          </button>
        </nav>

        <div className={`admin-workspace ${activeSection === "preview" ? "show-preview" : ""}`}>
          {activeSection !== "preview" ? (
            <div className="editor-column">
              {activeSection === "general" ? (
                <section className="editor-card" aria-labelledby="general-title">
                  <SectionIntro
                    titleId="general-title"
                    eyebrow="01 · Cặp đôi"
                    title="Câu chuyện bắt đầu từ hai cái tên"
                    description="Nhập tên sẽ xuất hiện trên bìa thiệp, phần giới thiệu và lời mời chính thức."
                  />

                  <div className="form-group-title">
                    <span>Chú rể</span>
                    <i />
                  </div>
                  <div className="form-grid two-columns">
                    <Field label="Họ và tên chú rể" required>
                      <input
                        value={invitation.groomName}
                        onChange={(event) => updateField("groomName", event.target.value)}
                        placeholder="Xuân Tú"
                      />
                    </Field>
                    <Field label="Tên gọi trên bìa" hint="Nên dùng 1–2 từ ngắn gọn">
                      <input
                        value={invitation.groomShortName}
                        onChange={(event) => updateField("groomShortName", event.target.value)}
                        placeholder="Xuân Tú"
                      />
                    </Field>
                  </div>

                  <div className="form-group-title">
                    <span>Cô dâu</span>
                    <i />
                  </div>
                  <div className="form-grid two-columns">
                    <Field label="Họ và tên cô dâu" required>
                      <input
                        value={invitation.brideName}
                        onChange={(event) => updateField("brideName", event.target.value)}
                        placeholder="Thu Thảo"
                      />
                    </Field>
                    <Field label="Tên gọi trên bìa" hint="Nên dùng 1–2 từ ngắn gọn">
                      <input
                        value={invitation.brideShortName}
                        onChange={(event) => updateField("brideShortName", event.target.value)}
                        placeholder="Thu Thảo"
                      />
                    </Field>
                  </div>

                  <div className="form-group-title">
                    <span>Lời mời</span>
                    <i />
                  </div>
                  <Field
                    label="Nội dung lời mời"
                    hint="Một lời mời chân thành, khoảng 2–4 câu, sẽ dễ đọc nhất trên điện thoại."
                  >
                    <textarea
                      rows={5}
                      value={invitation.invitationText}
                      onChange={(event) => updateField("invitationText", event.target.value)}
                      placeholder="Trân trọng kính mời bạn đến chung vui…"
                    />
                  </Field>
                </section>
              ) : null}

              {activeSection === "families" ? (
                <section className="editor-card" aria-labelledby="families-title">
                  <SectionIntro
                    titleId="families-title"
                    eyebrow="02 · Gia đình"
                    title="Trân trọng từ hai bên gia đình"
                    description="Thông tin này xuất hiện ở phần lễ nghi đầu thiệp. Có thể để trống những mục không muốn hiển thị."
                  />

                  <div className="family-panels">
                    <fieldset className="family-panel">
                      <legend>
                        <span>Nhà trai</span>
                        Gia đình chú rể
                      </legend>
                      <Field label="Tên cha">
                        <input
                          value={invitation.groomFamily.fatherName}
                          onChange={(event) =>
                            updateFamily("groomFamily", "fatherName", event.target.value)
                          }
                          placeholder="Ông Nguyễn Văn…"
                        />
                      </Field>
                      <Field label="Tên mẹ">
                        <input
                          value={invitation.groomFamily.motherName}
                          onChange={(event) =>
                            updateFamily("groomFamily", "motherName", event.target.value)
                          }
                          placeholder="Bà Trần Thị…"
                        />
                      </Field>
                      <Field label="Địa chỉ gia đình">
                        <textarea
                          rows={3}
                          value={invitation.groomFamily.address}
                          onChange={(event) =>
                            updateFamily("groomFamily", "address", event.target.value)
                          }
                          placeholder="Quận/Huyện, Tỉnh/Thành phố"
                        />
                      </Field>
                    </fieldset>

                    <fieldset className="family-panel is-bride">
                      <legend>
                        <span>Nhà gái</span>
                        Gia đình cô dâu
                      </legend>
                      <Field label="Tên cha">
                        <input
                          value={invitation.brideFamily.fatherName}
                          onChange={(event) =>
                            updateFamily("brideFamily", "fatherName", event.target.value)
                          }
                          placeholder="Ông Trần Văn…"
                        />
                      </Field>
                      <Field label="Tên mẹ">
                        <input
                          value={invitation.brideFamily.motherName}
                          onChange={(event) =>
                            updateFamily("brideFamily", "motherName", event.target.value)
                          }
                          placeholder="Bà Lê Thị…"
                        />
                      </Field>
                      <Field label="Địa chỉ gia đình">
                        <textarea
                          rows={3}
                          value={invitation.brideFamily.address}
                          onChange={(event) =>
                            updateFamily("brideFamily", "address", event.target.value)
                          }
                          placeholder="Quận/Huyện, Tỉnh/Thành phố"
                        />
                      </Field>
                    </fieldset>
                  </div>
                </section>
              ) : null}

              {activeSection === "event" ? (
                <section className="editor-card" aria-labelledby="event-title">
                  <SectionIntro
                    titleId="event-title"
                    eyebrow="03 · Sự kiện"
                    title="Hẹn nhau vào ngày đẹp nhất"
                    description="Cập nhật thời gian và địa điểm để khách mời dễ dàng lưu lịch và tìm đường."
                  />

                  <div className="form-group-title">
                    <span>Thời gian</span>
                    <i />
                  </div>
                  <div className="form-grid three-columns event-time-grid">
                    <Field label="Ngày cưới" required>
                      <input
                        type="date"
                        value={invitation.weddingDate}
                        onChange={(event) => updateField("weddingDate", event.target.value)}
                      />
                    </Field>
                    <Field label="Giờ đón khách" required>
                      <input
                        type="time"
                        value={invitation.weddingTime}
                        onChange={(event) => updateField("weddingTime", event.target.value)}
                      />
                    </Field>
                    <Field label="Ngày âm lịch" hint="Không cần nhập chữ “Ngày” ở đầu">
                      <input
                        value={invitation.lunarDate}
                        onChange={(event) => updateField("lunarDate", event.target.value)}
                        placeholder="11 tháng 11 năm Bính Ngọ"
                      />
                    </Field>
                  </div>

                  <div className="form-group-title">
                    <span>Địa điểm tổ chức</span>
                    <i />
                  </div>
                  <Field label="Tên địa điểm" required>
                    <input
                      value={invitation.venueName}
                      onChange={(event) => updateField("venueName", event.target.value)}
                      placeholder="Trung tâm tiệc cưới…"
                    />
                  </Field>
                  <Field label="Địa chỉ đầy đủ" required>
                    <textarea
                      rows={3}
                      value={invitation.venueAddress}
                      onChange={(event) => updateField("venueAddress", event.target.value)}
                      placeholder="Số nhà, tên đường, phường/xã, quận/huyện…"
                    />
                  </Field>
                  <Field
                    label="Đường dẫn Google Maps"
                    hint="Mở địa điểm trên Google Maps, chọn Chia sẻ rồi dán liên kết vào đây."
                  >
                    <div className="url-input-row">
                      <input
                        type="url"
                        inputMode="url"
                        value={invitation.mapUrl}
                        onChange={(event) => updateField("mapUrl", event.target.value)}
                        placeholder="https://maps.google.com/…"
                      />
                      {safeExternalUrl(invitation.mapUrl, "") ? (
                        <a
                          href={safeExternalUrl(invitation.mapUrl)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Kiểm tra
                        </a>
                      ) : null}
                    </div>
                  </Field>

                  <div className="admin-subsection-heading">
                    <div>
                      <span>Lịch trình ngày cưới</span>
                      <small>Các hoạt động hiển thị theo đúng thứ tự bên dưới.</small>
                    </div>
                    <button type="button" className="admin-button is-quiet is-compact" onClick={addScheduleItem}>
                      + Thêm hoạt động
                    </button>
                  </div>

                  {invitation.schedule.length ? (
                    <div className="schedule-editor-list">
                      {invitation.schedule.map((item, index) => (
                        <article className="schedule-editor-item" key={item.id}>
                          <span className="schedule-order">{String(index + 1).padStart(2, "0")}</span>
                          <div className="schedule-editor-fields">
                            <div className="form-grid two-columns schedule-main-fields">
                              <Field label="Thời gian">
                                <input
                                  type="time"
                                  value={item.time}
                                  onChange={(event) => updateScheduleItem(item.id, "time", event.target.value)}
                                />
                              </Field>
                              <Field label="Tên hoạt động">
                                <input
                                  value={item.title}
                                  onChange={(event) => updateScheduleItem(item.id, "title", event.target.value)}
                                  placeholder="Đón khách"
                                />
                              </Field>
                            </div>
                            <Field label="Mô tả ngắn">
                              <input
                                value={item.description}
                                onChange={(event) => updateScheduleItem(item.id, "description", event.target.value)}
                                placeholder="Nội dung hiển thị bên dưới hoạt động"
                              />
                            </Field>
                          </div>
                          <div className="schedule-editor-actions">
                            <button type="button" onClick={() => moveScheduleItem(index, -1)} disabled={index === 0} aria-label={`Đưa ${item.title} lên trên`}>↑</button>
                            <button type="button" onClick={() => moveScheduleItem(index, 1)} disabled={index === invitation.schedule.length - 1} aria-label={`Đưa ${item.title} xuống dưới`}>↓</button>
                            <button type="button" className="is-delete" onClick={() => removeScheduleItem(item.id)}>Xóa</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="admin-inline-empty">Chưa có hoạt động. Cụm lịch trình sẽ tự động ẩn trên thiệp.</div>
                  )}

                  <div className="admin-subsection-heading dress-code-admin-heading">
                    <div>
                      <span>Trang phục &amp; bảng màu</span>
                      <small>Khách có thể chọn màu dự kiến khi gửi xác nhận.</small>
                    </div>
                  </div>
                  <label className="setting-toggle">
                    <span>
                      <strong>Hiển thị gợi ý trang phục</strong>
                      <small>Tắt mục này nếu không áp dụng dress code.</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={invitation.dressCode.enabled}
                      onChange={(event) => updateDressCode("enabled", event.target.checked)}
                    />
                    <i aria-hidden="true" />
                  </label>

                  {invitation.dressCode.enabled ? (
                    <div className="dress-code-admin">
                      <Field label="Tên phong cách">
                        <input
                          value={invitation.dressCode.title}
                          onChange={(event) => updateDressCode("title", event.target.value)}
                          placeholder="Thanh lịch & ấm áp"
                        />
                      </Field>
                      <Field label="Lời nhắn về trang phục">
                        <textarea
                          rows={3}
                          value={invitation.dressCode.description}
                          onChange={(event) => updateDressCode("description", event.target.value)}
                          placeholder="Lời nhắn dành cho khách mời…"
                        />
                      </Field>
                      <div className="palette-editor-heading">
                        <strong>Bảng màu gợi ý</strong>
                        <button
                          type="button"
                          className="admin-button is-quiet is-compact"
                          onClick={addDressColor}
                          disabled={invitation.dressCode.colors.length >= 8}
                        >
                          + Thêm màu
                        </button>
                      </div>
                      <div className="palette-editor-list">
                        {invitation.dressCode.colors.map((color) => (
                          <article key={color.id}>
                            <input
                              className="palette-color-input"
                              type="color"
                              value={color.hex}
                              onChange={(event) => updateDressColor(color.id, "hex", event.target.value)}
                              aria-label={`Màu ${color.name}`}
                            />
                            <input
                              value={color.name}
                              onChange={(event) => updateDressColor(color.id, "name", event.target.value)}
                              placeholder="Tên màu"
                            />
                            <code>{color.hex.toUpperCase()}</code>
                            <button type="button" onClick={() => removeDressColor(color.id)} aria-label={`Xóa màu ${color.name}`}>×</button>
                          </article>
                        ))}
                      </div>
                      {!invitation.dressCode.colors.length ? (
                        <div className="admin-inline-empty">Chưa có màu gợi ý. Khách sẽ không thấy lựa chọn màu trong form xác nhận.</div>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              ) : null}

              {activeSection === "appearance" ? (
                <section className="editor-card" aria-labelledby="appearance-title">
                  <SectionIntro
                    titleId="appearance-title"
                    eyebrow="04 · Phong cách"
                    title="Một sắc màu mang dấu ấn riêng"
                    description="Tinh chỉnh bảng màu, nhạc nền và thông tin quà mừng của thiệp."
                  />

                  <div className="form-group-title">
                    <span>Bảng màu thiệp</span>
                    <i />
                  </div>
                  <div className="color-grid">
                    <label className="color-card">
                      <input
                        type="color"
                        value={invitation.primaryColor}
                        onChange={(event) => updateField("primaryColor", event.target.value)}
                        aria-label="Màu chủ đạo"
                      />
                      <span>
                        <strong>Màu chủ đạo</strong>
                        <small>{invitation.primaryColor.toUpperCase()}</small>
                      </span>
                    </label>
                    <label className="color-card">
                      <input
                        type="color"
                        value={invitation.paperColor}
                        onChange={(event) => updateField("paperColor", event.target.value)}
                        aria-label="Màu nền giấy"
                      />
                      <span>
                        <strong>Màu nền giấy</strong>
                        <small>{invitation.paperColor.toUpperCase()}</small>
                      </span>
                    </label>
                    <label className="color-card">
                      <input
                        type="color"
                        value={invitation.goldColor}
                        onChange={(event) => updateField("goldColor", event.target.value)}
                        aria-label="Màu nhấn"
                      />
                      <span>
                        <strong>Màu ánh kim</strong>
                        <small>{invitation.goldColor.toUpperCase()}</small>
                      </span>
                    </label>
                  </div>

                  <div className="form-group-title">
                    <span>Nhạc nền</span>
                    <i />
                  </div>
                  <Field
                    label="Đường dẫn tệp nhạc"
                    hint="Dùng đường dẫn trực tiếp đến tệp MP3. Để trống nếu không muốn phát nhạc."
                  >
                    <div className="url-input-row">
                      <input
                        type="url"
                        inputMode="url"
                        value={invitation.musicUrl}
                        onChange={(event) => updateField("musicUrl", event.target.value)}
                        placeholder="https://…/ban-nhac.mp3"
                      />
                      {invitation.musicUrl ? (
                        <button type="button" onClick={() => updateField("musicUrl", "")}>
                          Xóa
                        </button>
                      ) : null}
                    </div>
                  </Field>

                  <div className="form-group-title">
                    <span>Quà mừng</span>
                    <i />
                  </div>
                  <label className="setting-toggle">
                    <span>
                      <strong>Hiển thị thông tin quà mừng</strong>
                      <small>Khách mời có thể xem tài khoản và mã QR trên thiệp.</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={invitation.giftDetails.enabled}
                      onChange={(event) => updateGift("enabled", event.target.checked)}
                    />
                    <i aria-hidden="true" />
                  </label>

                  {invitation.giftDetails.enabled ? (
                    <div className="gift-settings">
                      <div className="form-grid two-columns">
                        <Field label="Tên ngân hàng">
                          <input
                            value={invitation.giftDetails.bankName}
                            onChange={(event) => updateGift("bankName", event.target.value)}
                            placeholder="Vietcombank"
                          />
                        </Field>
                        <Field label="Chủ tài khoản">
                          <input
                            value={invitation.giftDetails.accountName}
                            onChange={(event) => updateGift("accountName", event.target.value)}
                            placeholder="XUAN TU"
                          />
                        </Field>
                      </div>
                      <Field label="Số tài khoản">
                        <input
                          inputMode="numeric"
                          value={invitation.giftDetails.accountNumber}
                          onChange={(event) => updateGift("accountNumber", event.target.value)}
                          placeholder="0123456789"
                        />
                      </Field>
                      <div className="qr-upload-row">
                        <div className="qr-preview">
                          {invitation.giftDetails.qrImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={invitation.giftDetails.qrImage} alt="Mã QR quà mừng hiện tại" />
                          ) : (
                            <span>QR</span>
                          )}
                        </div>
                        <div>
                          <strong>Mã QR chuyển khoản</strong>
                          <p>
                            Đặt ảnh vuông tên <code>qr.png</code> (hoặc qr.jpg/qr.webp) vào
                            thư mục <code>public/anh-cuoi</code>, rồi bấm “Làm mới ảnh” ở mục
                            Hình ảnh.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <Field label="Lời cảm ơn cuối thiệp">
                    <textarea
                      rows={4}
                      value={invitation.thankYouMessage}
                      onChange={(event) => updateField("thankYouMessage", event.target.value)}
                      placeholder="Cảm ơn bạn đã dành những lời chúc tốt đẹp…"
                    />
                  </Field>
                </section>
              ) : null}

              {activeSection === "images" ? (
                <section className="editor-card" aria-labelledby="images-title">
                  <SectionIntro
                    titleId="images-title"
                    eyebrow="05 · Hình ảnh & video"
                    title="Lưu giữ những khoảnh khắc đẹp"
                    description="Ảnh và video được đọc trực tiếp từ các thư mục trong public."
                    aside={
                      <div className="section-aside-actions">
                        <span className="image-count">{invitation.gallery.length} ảnh · {loveVideos.length} video</span>
                        <button
                          type="button"
                          className="admin-button is-quiet is-compact"
                          onClick={handleRefreshImages}
                          disabled={refreshingImages}
                        >
                          {refreshingImages ? "Đang đọc…" : "Làm mới media"}
                        </button>
                      </div>
                    }
                  />

                  <div
                    className={`image-message ${imageMessage?.type === "error" ? "is-error" : ""}`}
                    aria-live="polite"
                  >
                    {imageMessage ? (
                      <>
                        <span aria-hidden="true">{imageMessage.type === "error" ? "!" : "✓"}</span>
                        {imageMessage.text}
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">i</span>
                        Thay ảnh trong <code>public/images</code>, chép album vào <code>public/anh-cuoi</code>
                        và video vào <code>public/hanh-trinh-tinh-yeu</code>, sau đó bấm “Làm mới media”.
                      </>
                    )}
                  </div>

                  <div className="folder-guide">
                    <strong>Nguồn ảnh đang sử dụng</strong>
                    <div>
                      <span><code>couple-hero-3.jpg</code> ảnh bìa</span>
                      <span><code>couple-announcement.jpg</code> ảnh cặp đôi</span>
                      <span><code>couple-window.png</code> ảnh cảm ơn</span>
                      <span><code>anh-cuoi/*</code> toàn bộ ảnh album</span>
                      <span><code>hanh-trinh-tinh-yeu/*</code> video tình yêu</span>
                    </div>
                    <p>
                      Ba ảnh khung nằm trong <code>public/images</code>. Album chỉ lấy ảnh trong
                      <code> public/anh-cuoi</code> và sắp xếp theo tên file; nên đặt tên
                      <code> album-01.jpg</code>, <code>album-02.jpg</code>… để kiểm soát thứ tự.
                      File <code>qr.*</code> vẫn được dùng riêng cho mã QR và không vào album.
                      Video được sắp xếp theo tên file; video đầu tiên là video lớn. Nếu thư mục video
                      trống, cụm “Hành trình tình yêu” sẽ tự động ẩn.
                    </p>
                  </div>

                  <div className="form-group-title">
                    <span>Ảnh chính</span>
                    <i />
                  </div>
                  <div className="main-image-grid">
                    {(
                      [
                        ["heroImage", "Ảnh bìa", "Khung dọc, rõ khuôn mặt"],
                        ["coupleImage", "Ảnh cặp đôi", "Ảnh giới thiệu ở giữa thiệp"],
                        ["thankYouImage", "Ảnh cảm ơn", "Ảnh kết thúc câu chuyện"],
                      ] as const
                    ).map(([field, label, hint]) => (
                      <article className="image-manager-card" key={field}>
                        <div className="managed-image">
                          {invitation[field] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={invitation[field]} alt={`${label} hiện tại`} />
                          ) : (
                            <div className="empty-image" aria-hidden="true">
                              <span>+</span>
                              Chưa có ảnh
                            </div>
                          )}
                          <span className="image-position-label">{label}</span>
                        </div>
                        <div className="managed-image-copy">
                          <strong>{label}</strong>
                          <small>{hint}</small>
                          <code>
                            {field === "heroImage"
                              ? "couple-hero-3.jpg"
                              : field === "coupleImage"
                                ? "couple-announcement.jpg"
                                : "couple-window.png"}
                          </code>
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="album-heading">
                    <div>
                      <div className="form-group-title">
                        <span>Album ảnh cưới</span>
                        <i />
                      </div>
                      <p>Chỉ lấy từ public/anh-cuoi và sắp xếp tự nhiên theo tên file.</p>
                    </div>
                  </div>

                  {invitation.gallery.length ? (
                    <div className="gallery-manager">
                      {invitation.gallery.map((image, index) => (
                        <article className="gallery-item" key={image.id}>
                          <div className="gallery-image-wrap">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={image.src}
                              alt={image.alt || `Ảnh album ${index + 1}`}
                              loading={index > 5 ? "lazy" : "eager"}
                            />
                            <span>{String(index + 1).padStart(2, "0")}</span>
                          </div>
                          <p className="gallery-file-caption">{image.alt}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-gallery">
                      <span aria-hidden="true">+</span>
                      <strong>Chưa tìm thấy ảnh trong thư mục</strong>
                      <small>Chép ảnh vào public/anh-cuoi rồi bấm “Làm mới media”.</small>
                    </div>
                  )}

                  <div className="album-heading media-video-heading">
                    <div>
                      <div className="form-group-title">
                        <span>Video hành trình tình yêu</span>
                        <i />
                      </div>
                      <p>Chỉ lấy từ public/hanh-trinh-tinh-yeu và sắp xếp theo tên file.</p>
                    </div>
                  </div>

                  {loveVideos.length ? (
                    <div className="love-video-manager">
                      {loveVideos.map((video, index) => (
                        <article key={video.id}>
                          <div>
                            <video src={video.src} muted playsInline preload="metadata" />
                            <span>{index === 0 ? "Video chính" : String(index + 1).padStart(2, "0")}</span>
                          </div>
                          <p>{video.title}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-gallery media-video-empty">
                      <span aria-hidden="true">▶</span>
                      <strong>Chưa có video hành trình tình yêu</strong>
                      <small>Chép video vào public/hanh-trinh-tinh-yeu; cụm này đang được ẩn trên thiệp.</small>
                    </div>
                  )}
                </section>
              ) : null}

              {activeSection === "rsvps" ? (
                <section className="editor-card" aria-labelledby="rsvps-title">
                  <SectionIntro
                    titleId="rsvps-title"
                    eyebrow="06 · Phản hồi"
                    title="Niềm vui được đong bằng lời hồi đáp"
                    description="Mỗi xác nhận của khách được ghi thành một dòng trong Google Sheets phản hồi."
                    aside={
                      <div className="section-aside-actions">
                        <span className="image-count">{rsvps.length} phản hồi</span>
                        <button
                          type="button"
                          className="admin-button is-quiet is-compact"
                          onClick={handleRefreshRsvps}
                          disabled={refreshingRsvps}
                        >
                          {refreshingRsvps ? "Đang đọc…" : "Làm mới"}
                        </button>
                      </div>
                    }
                  />

                  {rsvpMessage ? (
                    <div
                      className={`image-message ${rsvpMessage.type === "error" ? "is-error" : ""}`}
                      aria-live="polite"
                    >
                      <span aria-hidden="true">{rsvpMessage.type === "error" ? "!" : "✓"}</span>
                      {rsvpMessage.text}
                    </div>
                  ) : null}

                  <div className="rsvp-summary" aria-label="Tổng hợp phản hồi">
                    <div className="is-yes">
                      <span>Sẽ tham dự</span>
                      <strong>{rsvpSummary.yes}</strong>
                    </div>
                    <div className="is-maybe">
                      <span>Chưa chắc</span>
                      <strong>{rsvpSummary.maybe}</strong>
                    </div>
                    <div className="is-no">
                      <span>Vắng mặt</span>
                      <strong>{rsvpSummary.no}</strong>
                    </div>
                  </div>

                  <div className="rsvp-filters">
                    <label>
                      <span className="sr-only">Tìm phản hồi</span>
                      <input
                        type="search"
                        value={rsvpSearch}
                        onChange={(event) => setRsvpSearch(event.target.value)}
                        placeholder="Tìm tên hoặc lời nhắn…"
                      />
                    </label>
                    <label>
                      <span className="sr-only">Lọc theo trạng thái tham dự</span>
                      <select
                        value={attendanceFilter}
                        onChange={(event) =>
                          setAttendanceFilter(event.target.value as "all" | Attendance)
                        }
                      >
                        <option value="all">Tất cả phản hồi</option>
                        <option value="yes">Sẽ tham dự</option>
                        <option value="maybe">Chưa chắc chắn</option>
                        <option value="no">Không thể tham dự</option>
                      </select>
                    </label>
                  </div>

                  {filteredRsvps.length ? (
                    <div className="rsvp-list">
                      {filteredRsvps.map((entry) => (
                        <article className="rsvp-card" key={entry.id}>
                          <div className="rsvp-avatar" aria-hidden="true">
                            {entry.name.trim().charAt(0).toLocaleUpperCase("vi") || "K"}
                          </div>
                          <div className="rsvp-card-content">
                            <div className="rsvp-card-heading">
                              <div>
                                <h3>{entry.name}</h3>
                                <span>{getSideLabel(entry.side)}</span>
                              </div>
                              <span className={`attendance-badge ${ATTENDANCE_CLASS[entry.attendance]}`}>
                                {ATTENDANCE_LABELS[entry.attendance]}
                              </span>
                            </div>
                            {entry.message ? <p>“{entry.message}”</p> : <p className="is-empty">Không để lại lời nhắn.</p>}
                            {entry.attireColor ? (
                              <p className="rsvp-attire"><strong>Màu trang phục:</strong> {entry.attireColor}</p>
                            ) : null}
                            <div className="rsvp-card-footer">
                              <time dateTime={entry.createdAt}>{formatRsvpTime(entry.createdAt)}</time>
                              <button
                                type="button"
                                onClick={() => handleDeleteRsvp(entry.id, entry.name)}
                                aria-label={`Xóa phản hồi của ${entry.name}`}
                              >
                                Xóa phản hồi
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-rsvp">
                      <span aria-hidden="true">✦</span>
                      <h3>{rsvps.length ? "Không tìm thấy phản hồi phù hợp" : "Chưa có lời hồi đáp nào"}</h3>
                      <p>
                        {rsvps.length
                          ? "Hãy thử từ khóa hoặc bộ lọc khác."
                          : "Phản hồi của khách mời sẽ xuất hiện tại đây."}
                      </p>
                      {rsvps.length ? (
                        <button
                          type="button"
                          className="admin-button is-quiet"
                          onClick={() => {
                            setRsvpSearch("");
                            setAttendanceFilter("all");
                          }}
                        >
                          Xóa bộ lọc
                        </button>
                      ) : null}
                    </div>
                  )}
                </section>
              ) : null}

              <div className="editor-footer-actions">
                <button type="button" className="reset-link" onClick={() => setResetOpen(true)}>
                  Khôi phục toàn bộ nội dung mẫu
                </button>
                <span>Nội dung thiệp được lưu trong trình duyệt; ảnh nằm trên máy chủ và RSVP nằm trong Google Sheets.</span>
              </div>
            </div>
          ) : null}

          <aside className="preview-column" aria-label="Bản xem trước trực tiếp">
            <div className="preview-heading">
              <div>
                <span className="live-dot" aria-hidden="true" />
                <strong>Bản xem trực tiếp</strong>
              </div>
              <div className="preview-heading-actions">
                <button
                  type="button"
                  onClick={playPreviewOpening}
                  aria-label="Phát lại hiệu ứng mở thiệp"
                  aria-busy={previewIsPlaying}
                  disabled={previewIsPlaying}
                >
                  <span aria-hidden="true">↻</span> {previewIsPlaying ? "Đang phát…" : "Xem hiệu ứng"}
                </button>
                <small>390 × 844</small>
              </div>
            </div>
            <div className="phone-frame">
              <div className="phone-hardware" aria-hidden="true">
                <span />
              </div>
              <div className="phone-screen">
                <WeddingInvitation embedded previewOpeningToken={previewOpeningToken} />
              </div>
            </div>
            <p className={`preview-note ${prefersReducedMotion ? "is-warning" : ""}`}>
              {prefersReducedMotion
                ? "Thiết bị đang ưu tiên giảm chuyển động, nên bản xem dùng hiệu ứng mở rèm rút gọn."
                : "Nội dung cập nhật ngay khi bạn nhập."}
            </p>
          </aside>
        </div>
      </section>

      {resetOpen ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setResetOpen(false)}>
          <section
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setResetOpen(false)}
              aria-label="Đóng hộp thoại"
            >
              ×
            </button>
            <span className="modal-mark" aria-hidden="true">
              ↺
            </span>
            <h2 id="reset-title">Khôi phục nội dung mẫu?</h2>
            <p>
              Toàn bộ nội dung và màu sắc bạn đã thay đổi sẽ trở về mẫu ban đầu. Ảnh trong thư mục và danh sách phản hồi vẫn được giữ nguyên.
            </p>
            <div className="modal-actions">
              <button type="button" className="admin-button is-quiet" onClick={() => setResetOpen(false)} autoFocus>
                Giữ nội dung hiện tại
              </button>
              <button type="button" className="admin-button is-danger" onClick={handleReset}>
                Khôi phục mẫu
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
