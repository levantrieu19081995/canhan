"use client";

import {
  type CSSProperties,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useInvitation } from "@/components/InvitationProvider";
import {
  formatWeddingDate,
  GROOM_INVITATION_SITE,
  getCalendarDays,
  normalizeLunarDate,
  safeExternalUrl,
  type Attendance,
  type GuestInvitation,
  type WeddingSide,
} from "@/lib/invitation";
import "./wedding-invitation.css";

type WeddingInvitationProps = {
  embedded?: boolean;
  previewOpeningToken?: number;
  guest?: GuestInvitation;
};

type ModalName = "rsvp" | "gift" | "photo" | null;
type GatePhase = "closed" | "opening" | "open";

const OPENING_DURATION_MS = 1680;
const PREVIEW_HOLD_MS = 420;
const SHOW_DRESS_CODE_SECTION = false;
const SHOW_RSVP_SECTION = false;

function getOpeningTiming() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    duration: reduceMotion ? 760 : OPENING_DURATION_MS,
    previewHold: reduceMotion ? 120 : PREVIEW_HOLD_MS,
  };
}

const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const safe = new Date(
    Number.isFinite(year) ? year : 2026,
    Number.isFinite(month) ? month - 1 : 0,
    Number.isFinite(day) ? day : 1,
  );

  return {
    date: safe,
    year: safe.getFullYear(),
    month: safe.getMonth() + 1,
    day: safe.getDate(),
  };
}

function flourish() {
  return (
    <svg
      className="invite-flourish reveal-step-2"
      viewBox="0 0 180 24"
      aria-hidden="true"
      data-reveal-item="fade"
    >
      <path d="M1 12h53c13 0 17-9 28-9 5 0 8 3 8 9s3 9 8 9c11 0 15-9 28-9h53" />
      <path d="M69 12c5 0 8 3 8 7M111 12c-5 0-8 3-8 7" />
      <circle cx="90" cy="12" r="2.6" />
    </svg>
  );
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function MusicIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17" cy="16" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {!playing && <path d="M4 4l16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function WeddingInvitation({
  embedded = false,
  previewOpeningToken = 0,
  guest,
}: WeddingInvitationProps) {
  const { site, invitation, loveVideos, addRsvp, isHydrated } = useInvitation();
  const isGroomSite = site === GROOM_INVITATION_SITE;
  const [gatePhase, setGatePhase] = useState<GatePhase>(embedded ? "open" : "closed");
  const [modal, setModal] = useState<ModalName>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSubmittingRsvp, setIsSubmittingRsvp] = useState(false);
  const [guestName, setGuestName] = useState(guest?.name ?? "");
  const [guestSide, setGuestSide] = useState<WeddingSide>(guest?.side ?? "both");
  const [attendance, setAttendance] = useState<Attendance>("yes");
  const [attireColorId, setAttireColorId] = useState("");
  const [selectedLoveVideoId, setSelectedLoveVideoId] = useState("");
  const [message, setMessage] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const activeLoveVideoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const sealRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const gateTimerRef = useRef<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const opened = gatePhase === "open";
  const invitedGuestName = guest
    ? [guest.salutation, guest.name].filter(Boolean).join(" ")
    : "";

  const parsedDate = useMemo(() => parseDate(invitation.weddingDate), [invitation.weddingDate]);
  const calendarDays = useMemo(() => getCalendarDays(invitation.weddingDate, 1), [invitation.weddingDate]);
  const longDate = useMemo(
    () =>
      formatWeddingDate(
        invitation.weddingDate,
        { weekday: "long", day: "numeric", month: "long", year: "numeric" },
        "vi-VN",
      ),
    [invitation.weddingDate],
  );
  const shortDate = `${pad(parsedDate.day)} . ${pad(parsedDate.month)} . ${parsedDate.year}`;
  const lunarDate = normalizeLunarDate(invitation.lunarDate);
  const mapHref = safeExternalUrl(invitation.mapUrl, "#venue");
  const heroImage = invitation.heroImage || "/images/couple-hero-main.jpg";
  const coupleImage = invitation.coupleImage || "/images/couple-announcement.jpg";
  const thankYouImage = invitation.thankYouImage || "/images/couple-window.png";
  const gallery = invitation.gallery;
  const activeLoveVideo =
    loveVideos.find((video) => video.id === selectedLoveVideoId) ?? loveVideos[0];
  const selectedAttireColor =
    invitation.dressCode.colors.find((color) => color.id === attireColorId) ??
    invitation.dressCode.colors[0];
  const revealContentKey = [
    invitation.giftDetails.enabled,
    invitation.dressCode.enabled,
    invitation.schedule.map((item) => item.id).join("|"),
    loveVideos.map((video) => video.id).join("|"),
    gallery.map((photo) => photo.id).join("|"),
  ].join("-");
  const themeStyle = {
    "--invite-wine": invitation.primaryColor,
    "--invite-paper": invitation.paperColor,
    "--invite-gold": invitation.goldColor,
  } as CSSProperties;

  useEffect(() => {
    if (loveVideos.length && !loveVideos.some((video) => video.id === selectedLoveVideoId)) {
      setSelectedLoveVideoId(loveVideos[0].id);
    }
  }, [loveVideos, selectedLoveVideoId]);

  useEffect(() => {
    if (!opened || !activeLoveVideo) return;

    const video = activeLoveVideoRef.current;
    if (!video) return;

    const playVideo = () => {
      void video.play().catch(() => {
        video.muted = true;
        void video.play().catch(() => undefined);
      });
    };

    if (!("IntersectionObserver" in window)) {
      playVideo();
      return () => video.pause();
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && entry.intersectionRatio >= 0.35) {
          playVideo();
        } else {
          video.pause();
        }
      },
      {
        root: embedded ? rootRef.current?.closest<HTMLElement>(".phone-screen") : null,
        threshold: [0, 0.35],
      },
    );

    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [activeLoveVideo, embedded, opened]);

  useEffect(() => {
    const colors = invitation.dressCode.colors;
    if (colors.length && !colors.some((color) => color.id === attireColorId)) {
      setAttireColorId(colors[0].id);
    }
  }, [attireColorId, invitation.dressCode.colors]);

  useEffect(() => {
    if (!isHydrated || !opened) return;

    const root = rootRef.current;
    if (!root) return;

    const nodes = root.querySelectorAll<HTMLElement>("[data-invite-reveal]");
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const isVisible = entry.isIntersecting && entry.intersectionRatio >= 0.1;
          if (isVisible) {
            entry.target.classList.add("is-visible");
          } else {
            entry.target.classList.remove("is-visible");
          }
        });
      },
      {
        root: embedded ? root.closest<HTMLElement>(".phone-screen") : null,
        threshold: [0, 0.1],
        rootMargin: "0px 0px -2%",
      },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [embedded, isHydrated, opened, revealContentKey]);

  useEffect(() => {
    return () => {
      if (gateTimerRef.current) window.clearTimeout(gateTimerRef.current);
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!embedded || previewOpeningToken < 1) return;

    if (gateTimerRef.current) window.clearTimeout(gateTimerRef.current);
    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);

    const root = rootRef.current;
    root
      ?.querySelectorAll<HTMLElement>("[data-invite-reveal]")
      .forEach((node) => node.classList.remove("is-visible"));
    root?.closest<HTMLElement>(".phone-screen")?.scrollTo({ top: 0, behavior: "auto" });

    setGatePhase("closed");
    const timing = getOpeningTiming();
    previewTimerRef.current = window.setTimeout(() => {
      setGatePhase("opening");
      window.requestAnimationFrame(() => {
        rootRef.current
          ?.querySelectorAll<HTMLElement>(".hero-section [data-invite-reveal]")
          .forEach((node) => node.classList.add("is-visible"));
      });
      gateTimerRef.current = window.setTimeout(() => {
        setGatePhase("open");
      }, timing.duration);
    }, timing.previewHold);

    return () => {
      if (gateTimerRef.current) window.clearTimeout(gateTimerRef.current);
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, [embedded, previewOpeningToken]);

  useEffect(() => {
    const shouldLock = (!embedded && gatePhase !== "open") || modal !== null;
    if (!shouldLock) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [embedded, gatePhase, modal]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && modal) {
        setModal(null);
        setSelectedPhoto(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal]);

  useEffect(() => {
    if (!modal) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => modalRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(frame);
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [modal]);

  async function startInvitation() {
    if (gatePhase !== "closed") return;

    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    if (gateTimerRef.current) window.clearTimeout(gateTimerRef.current);

    if (embedded) {
      rootRef.current
        ?.closest<HTMLElement>(".phone-screen")
        ?.scrollTo({ top: 0, behavior: "auto" });
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    sealRef.current?.blur();
    setGatePhase("opening");
    revealHero();
    const { duration } = getOpeningTiming();
    gateTimerRef.current = window.setTimeout(() => {
      setGatePhase("open");
      if (!embedded) {
        window.requestAnimationFrame(() => mainRef.current?.focus({ preventScroll: true }));
      }
    }, duration);

    if (invitation.musicUrl && audioRef.current) {
      try {
        await audioRef.current.play();
        setMusicPlaying(true);
      } catch {
        setMusicPlaying(false);
      }
    }
  }

  async function toggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setMusicPlaying(true);
      } catch {
        setMusicPlaying(false);
      }
    } else {
      audio.pause();
      setMusicPlaying(false);
    }
  }

  async function submitRsvp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRsvp) return;
    const cleanName = guestName.trim();
    if (cleanName.length < 2) {
      setFormError("Bạn cho tụi mình biết tên nhé.");
      return;
    }

    setIsSubmittingRsvp(true);
    setFormError("");
    try {
      await addRsvp({
        name: cleanName,
        side: guestSide,
        attendance,
        message: message.trim(),
        guestSlug: guest?.slug,
        attireColor:
          attendance === "no" || !invitation.dressCode.enabled
            ? undefined
            : selectedAttireColor?.name,
      });
      setModal("rsvp");
      setMessage("");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Chưa thể lưu phản hồi. Bạn vui lòng thử lại nhé.",
      );
    } finally {
      setIsSubmittingRsvp(false);
    }
  }

  function openPhoto(src: string) {
    setSelectedPhoto(src);
    setModal("photo");
  }

  function revealHero() {
    window.requestAnimationFrame(() => {
      rootRef.current
        ?.querySelectorAll<HTMLElement>(".hero-section [data-invite-reveal]")
        .forEach((node) => node.classList.add("is-visible"));
    });
  }

  const paperStyle = themeStyle;

  return (
    <div
      ref={rootRef}
      className={`wedding-invitation ${embedded ? "is-embedded" : ""} is-gate-${gatePhase} ${isHydrated ? "is-hydrated" : ""}`}
      style={paperStyle}
    >
      {invitation.musicUrl && (
        <audio ref={audioRef} src={invitation.musicUrl} loop preload="none" onEnded={() => setMusicPlaying(false)} />
      )}

      {gatePhase !== "open" && (
        <div className="invite-gate" aria-hidden={gatePhase !== "closed"}>
          <span className="gate-light" aria-hidden="true" />
          <div className="curtain curtain-left" />
          <div className="curtain curtain-right" />
          <div className="gate-copy">
            <span className="gate-kicker">Wedding invitation</span>
            <strong>{invitation.groomShortName}</strong>
            <span className="gate-ampersand">&amp;</span>
            <strong>{invitation.brideShortName}</strong>
            <span className="gate-date">{shortDate}</span>
            {guest && <span className="gate-guest">Thân mời {invitedGuestName}</span>}
          </div>
          <button
            ref={sealRef}
            className="gate-seal"
            type="button"
            onClick={startInvitation}
            disabled={gatePhase !== "closed"}
            tabIndex={gatePhase === "closed" ? 0 : -1}
          >
            <span className="seal-mark" aria-hidden="true">囍</span>
            <span className="seal-prompt">Chạm để mở thiệp</span>
          </button>
        </div>
      )}

      <main
        ref={mainRef}
        className="invitation-shell"
        aria-hidden={!opened || modal !== null}
        inert={!opened || modal !== null}
        tabIndex={-1}
      >
        <section className="hero-section invitation-section" aria-label="Thiệp mời cưới">
          <div className="corner-ornament corner-ornament-top" aria-hidden="true" />
          <div className="hero-copy reveal-delay-1" data-invite-reveal="sequence">
            <p className="eyebrow" data-reveal-item="up">Thiệp mời</p>
            <p className="script-title reveal-step-1" data-reveal-item="up">Trăm Năm Duyên Lành</p>
            <span className="double-happiness reveal-step-2" aria-label="Song hỷ" data-reveal-item="zoom">囍</span>
            <p className="hero-together reveal-step-3" data-reveal-item="up">Trân trọng báo tin lễ thành hôn</p>
            <p className="hero-date reveal-step-4" data-reveal-item="up">{shortDate}</p>
          </div>
          <figure className="hero-photo-frame reveal-delay-2" data-invite-reveal="zoom">
            <div className="hero-image-mask">
              <img src={heroImage} alt={`Ảnh cưới ${invitation.groomName} và ${invitation.brideName}`} />
            </div>
          </figure>
          <a className="scroll-cue" href="#our-story" aria-label="Xem tiếp nội dung thiệp">
            <span />
          </a>
        </section>

        <section className="family-section invitation-section" id="our-story">
          <div className="family-announcement" data-invite-reveal="sequence">
            <p className="family-announcement-kicker reveal-step-1" data-reveal-item="up">
              Hai gia đình hân hoan chia sẻ tin vui
            </p>
            <h2
              className="family-announcement-names reveal-step-2"
              data-reveal-item="up"
              aria-label="Xuân Tú và Thu Thảo"
            >
              <span>Xuân Tú</span>
              <span className="family-announcement-ampersand" aria-hidden="true">&amp;</span>
              <span>Thu Thảo</span>
            </h2>
            <span className="family-announcement-heart reveal-step-3" data-reveal-item="zoom" aria-hidden="true">♡</span>
            <h3 className="family-announcement-ceremony reveal-step-3" data-reveal-item="up">
              {isGroomSite ? "Lễ Tân Hôn" : "Lễ Vu Quy"}
            </h3>
            <p className="family-announcement-quote reveal-step-4" data-reveal-item="up">
              Hạnh phúc sẽ thêm trọn vẹn khi niềm vui được sẻ chia.
            </p>
            <p className="family-announcement-invitation reveal-step-4" data-reveal-item="up">
              Trân trọng kính mời <strong>{isGroomSite ? "những người thân thương của Tú" : "những người thân thương của Thảo"}</strong> đến chung vui trong ngày trọng đại của {isGroomSite ? "Xuân Tú & Thu Thảo" : "Thu Thảo & Xuân Tú"}.
            </p>
          </div>
          {guest ? (
            <div className="guest-invitation reveal-delay-1" data-invite-reveal="up">
              <span>Trân trọng kính mời</span>
              <strong>{invitedGuestName}</strong>
              <p>{guest.invitationMessage || invitation.invitationText}</p>
            </div>
          ) : null}
          <div className="family-grid">
            <article data-invite-reveal="left">
              <h2>Nhà trai</h2>
              <p><strong>{invitation.groomFamily.fatherName}</strong></p>
              <p><strong>{invitation.groomFamily.motherName}</strong></p>
              <address>{invitation.groomFamily.address}</address>
            </article>
            <span className="family-divider reveal-delay-1" aria-hidden="true" data-invite-reveal="zoom"><i>囍</i></span>
            <article data-invite-reveal="right">
              <h2>Nhà gái</h2>
              <p><strong>{invitation.brideFamily.fatherName}</strong></p>
              <p><strong>{invitation.brideFamily.motherName}</strong></p>
              <address>{invitation.brideFamily.address}</address>
            </article>
          </div>
          <figure className="couple-portrait reveal-delay-1" data-invite-reveal="zoom">
            <img src={coupleImage} alt={`Chân dung ${invitation.groomName} và ${invitation.brideName}`} />
            <span className="portrait-outline" aria-hidden="true" />
          </figure>
        </section>

        {activeLoveVideo ? (
          <section className="love-section love-video-section invitation-section">
            <div className="section-heading light" data-invite-reveal="sequence">
              <p data-reveal-item="up">Chuyện chúng mình</p>
              <h2 className="reveal-step-1" data-reveal-item="up">Hành trình tình yêu</h2>
            </div>
            <div className="love-video-feature reveal-delay-1" data-invite-reveal="zoom">
              <video
                key={activeLoveVideo.src}
                ref={activeLoveVideoRef}
                controls
                muted
                playsInline
                preload="metadata"
                aria-label={activeLoveVideo.title}
              >
                <source src={activeLoveVideo.src} />
                Trình duyệt của bạn chưa hỗ trợ phát video.
              </video>
              <div className="love-video-caption">
                <span aria-hidden="true">♥</span>
                <p>{activeLoveVideo.title}</p>
              </div>
            </div>
            {loveVideos.length > 1 ? (
              <div className="love-video-list reveal-delay-2" data-invite-reveal="sequence">
                {loveVideos.map((video, index) => (
                  <button
                    type="button"
                    key={video.id}
                    className={video.id === activeLoveVideo.id ? "is-active" : ""}
                    onClick={() => setSelectedLoveVideoId(video.id)}
                    aria-label={`Xem video ${video.title}`}
                    aria-pressed={video.id === activeLoveVideo.id}
                    data-reveal-item="up"
                  >
                    <video src={video.src} muted playsInline preload="metadata" tabIndex={-1} />
                    <span className="love-video-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="love-video-play" aria-hidden="true">▶</span>
                    <strong>{video.title}</strong>
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="event-section invitation-section" id="event">
          <div className="section-heading" data-invite-reveal="sequence">
            <p data-reveal-item="up">Save the date</p>
            <h2 className="reveal-step-1" data-reveal-item="up">Ngày chung đôi</h2>
            {flourish()}
          </div>
          <div className="date-lockup reveal-delay-1" data-invite-reveal="sequence">
            <span className="date-weekday" data-reveal-item="up">{longDate.split(",")[0]}</span>
            <div className="date-row reveal-step-1" data-reveal-item="up">
              <span>{invitation.weddingTime}</span>
              <strong>{pad(parsedDate.day)}</strong>
              <span>Tháng {pad(parsedDate.month)}<br />Năm {parsedDate.year}</span>
            </div>
            {lunarDate && <p className="reveal-step-2" data-reveal-item="up">Nhằm ngày {lunarDate}</p>}
          </div>
          <div className="venue-card reveal-delay-2" id="venue" data-invite-reveal="up">
            <span className="venue-icon" aria-hidden="true" data-reveal-item="fade">
              <svg viewBox="0 0 24 24"><path d="M12 21s7-5.5 7-12a7 7 0 1 0-14 0c0 6.5 7 12 7 12Z" /><circle cx="12" cy="9" r="2.4" /></svg>
            </span>
            <p className="reveal-step-1" data-reveal-item="fade">Buổi tiệc được tổ chức tại</p>
            <h2 className="reveal-step-2" data-reveal-item="fade">{invitation.venueName}</h2>
            <address className="reveal-step-3" data-reveal-item="fade">{invitation.venueAddress}</address>
            <span className="venue-action reveal-step-4" data-reveal-item="fade">
              <a className="primary-button" href={mapHref} target={mapHref === "#venue" ? undefined : "_blank"} rel="noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 1 1 18 0Z" /><circle cx="12" cy="10" r="3" /></svg>
                Xem chỉ đường
              </a>
            </span>
          </div>
        </section>

        {invitation.schedule.length ? (
          <section className="schedule-section invitation-section">
            <div className="section-heading" data-invite-reveal="sequence">
              <p data-reveal-item="up">Wedding timeline</p>
              <h2 className="reveal-step-1" data-reveal-item="up">Lịch trình ngày cưới</h2>
              {flourish()}
            </div>
            <div className="wedding-timeline" data-invite-reveal="sequence">
              {invitation.schedule.map((item, index) => (
                <article
                  key={item.id}
                  className={`reveal-step-${Math.min(index + 1, 4)}`}
                  data-reveal-item={index % 2 === 0 ? "left" : "right"}
                >
                  <time>{item.time || "--:--"}</time>
                  <span className="timeline-dot" aria-hidden="true"><i /></span>
                  <div>
                    <h3>{item.title}</h3>
                    {item.description ? <p>{item.description}</p> : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {SHOW_DRESS_CODE_SECTION && invitation.dressCode.enabled ? (
          <section className="dress-code-section invitation-section">
            <div className="section-heading light" data-invite-reveal="sequence">
              <p data-reveal-item="up">Dress code</p>
              <h2 className="reveal-step-1" data-reveal-item="up">Trang phục &amp; bảng màu</h2>
            </div>
            <div className="dress-code-card reveal-delay-1" data-invite-reveal="zoom">
              <span className="dress-code-mark" aria-hidden="true">✦</span>
              <h3>{invitation.dressCode.title}</h3>
              {invitation.dressCode.description ? <p>{invitation.dressCode.description}</p> : null}
              {invitation.dressCode.colors.length ? (
                <div className="dress-palette" aria-label="Bảng màu trang phục gợi ý">
                  {invitation.dressCode.colors.map((color) => (
                    <div key={color.id}>
                      <span style={{ "--dress-color": color.hex } as CSSProperties} aria-hidden="true" />
                      <small>{color.name}</small>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        <section className="calendar-section invitation-section">
          <div className="calendar-card" data-invite-reveal="up">
            <div className="calendar-title" data-reveal-item="fade">
              <span>Tháng</span>
              <strong>{pad(parsedDate.month)}</strong>
              <i>{parsedDate.year}</i>
            </div>
            <div className="calendar-weekdays reveal-step-1" aria-hidden="true" data-reveal-item="fade">
              {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
            </div>
            <div className="calendar-days" aria-label={`Lịch tháng ${parsedDate.month} năm ${parsedDate.year}`}>
              {calendarDays.map((item, index) => (
                <span
                  key={item.date}
                  className={`${item.isCurrentMonth ? "" : "is-outside"} ${item.isWeddingDay ? "is-wedding" : ""}`}
                  style={{ "--calendar-delay": `${180 + Math.floor(index / 7) * 110}ms` } as CSSProperties}
                  aria-label={item.isWeddingDay ? `Ngày cưới, ${item.day} tháng ${parsedDate.month}` : undefined}
                >
                  {item.isWeddingDay && <HeartIcon filled />}
                  <b>{item.day}</b>
                </span>
              ))}
            </div>
            <div
              className="calendar-note"
              data-reveal-item="fade"
              style={{ "--reveal-item-delay": "820ms" } as CSSProperties}
            >
              <span><HeartIcon filled /></span>
              <p>Hẹn gặp bạn vào ngày đặc biệt của chúng mình!</p>
            </div>
          </div>
        </section>

        {SHOW_RSVP_SECTION ? (
        <section className="rsvp-section invitation-section" id="rsvp">
          <div className="section-heading light" data-invite-reveal="sequence">
            <p data-reveal-item="up">Xác nhận tham dự</p>
            <h2 className="reveal-step-1" data-reveal-item="up">Hẹn gặp bạn nhé!</h2>
            <span className="reveal-step-2" data-reveal-item="up">Vui lòng phản hồi trước ngày cưới để chúng mình đón tiếp bạn thật chu đáo.</span>
          </div>
          <form className="rsvp-form reveal-delay-1" onSubmit={submitRsvp} data-invite-reveal="zoom" noValidate>
            <label data-reveal-item="fade">
              <span>Tên của bạn</span>
              <input
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                placeholder="Nhập họ và tên"
                autoComplete="name"
                readOnly={Boolean(guest)}
                aria-invalid={Boolean(formError)}
              />
            </label>
            <label className="reveal-step-1" data-reveal-item="fade">
              <span>Bạn là khách của</span>
              <select
                value={guestSide}
                onChange={(event) => setGuestSide(event.target.value as WeddingSide)}
                disabled={Boolean(guest)}
              >
                <option value="both">Bạn của cô dâu &amp; chú rể</option>
                <option value="groom">Nhà trai</option>
                <option value="bride">Nhà gái</option>
              </select>
            </label>
            <fieldset className="reveal-step-2" data-reveal-item="fade">
              <legend>Bạn sẽ tham dự chứ?</legend>
              <div className="attendance-options">
                {([
                  ["yes", "Chắc chắn rồi"],
                  ["maybe", "Mình sẽ báo sau"],
                  ["no", "Tiếc quá, mình bận"],
                ] as [Attendance, string][]).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="attendance"
                      value={value}
                      checked={attendance === value}
                      onChange={() => setAttendance(value)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {attendance !== "no" && invitation.dressCode.enabled && invitation.dressCode.colors.length ? (
              <fieldset className="attire-color-field reveal-step-3" data-reveal-item="fade">
                <legend>Màu trang phục dự kiến</legend>
                <div className="attire-color-options">
                  {invitation.dressCode.colors.map((color) => (
                    <label key={color.id} title={color.name}>
                      <input
                        type="radio"
                        name="attireColor"
                        value={color.id}
                        checked={selectedAttireColor?.id === color.id}
                        onChange={() => setAttireColorId(color.id)}
                      />
                      <span style={{ "--dress-color": color.hex } as CSSProperties}>
                        <i aria-hidden="true" />
                        <b>{color.name}</b>
                      </span>
                    </label>
                  ))}
                </div>
                <small>Lựa chọn này sẽ được lưu cùng phản hồi của bạn.</small>
              </fieldset>
            ) : null}
            <label className="reveal-step-4" data-reveal-item="fade">
              <span>Gửi lời chúc tới cô dâu &amp; chú rể</span>
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Lời chúc của bạn..." rows={3} maxLength={1000} />
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <span className="rsvp-action reveal-step-4" data-reveal-item="fade">
              <button type="submit" className="light-button" disabled={isSubmittingRsvp}>
                {isSubmittingRsvp ? "Đang lưu…" : "Gửi xác nhận"} <span aria-hidden="true">→</span>
              </button>
            </span>
          </form>
        </section>
        ) : null}

        {invitation.giftDetails.enabled && (
          <section className="gift-section invitation-section" data-invite-reveal="up">
            <span className="gift-bow" aria-hidden="true" data-reveal-item="fade">✦</span>
            <p className="reveal-step-1" data-reveal-item="fade">Một chút yêu thương</p>
            <h2 className="reveal-step-2" data-reveal-item="fade">Gửi quà mừng cưới</h2>
            <p className="reveal-step-3" data-reveal-item="fade">Sự hiện diện và lời chúc của bạn đã là món quà quý giá nhất với chúng mình.</p>
            <span className="gift-action reveal-step-4" data-reveal-item="fade">
              <button className="outline-button" type="button" onClick={() => setModal("gift")}>
                Mở hộp quà <HeartIcon />
              </button>
            </span>
          </section>
        )}

        {gallery.length > 0 && (
          <section className="gallery-section invitation-section" id="album">
            <div className="section-heading" data-invite-reveal="sequence">
              <p data-reveal-item="up">Những khoảnh khắc</p>
              <h2 className="reveal-step-1" data-reveal-item="up">Album của chúng mình</h2>
              {flourish()}
            </div>
            <div className="masonry-gallery reveal-delay-1">
              {gallery.map((photo, index) => (
                <button
                  type="button"
                  key={photo.id}
                  onClick={() => openPhoto(photo.src)}
                  aria-label={`Xem ảnh: ${photo.alt}`}
                  data-invite-reveal="zoom"
                >
                  <img src={photo.src} alt={photo.alt} loading={index > 2 ? "lazy" : "eager"} />
                  <span aria-hidden="true"><HeartIcon /></span>
                </button>
              ))}
            </div>
          </section>
        )}

        {isGroomSite ? (
          <section className="groom-gift-qr-section invitation-section">
            <div className="section-heading" data-invite-reveal="sequence">
              <p data-reveal-item="up">Wedding gift</p>
              <h2 className="reveal-step-1" data-reveal-item="up">Gửi chút yêu thương</h2>
              <span className="reveal-step-2" data-reveal-item="up">
                Sự hiện diện của bạn là niềm vui lớn nhất. Nếu muốn gửi quà mừng, bạn có thể quét mã QR bên dưới.
              </span>
              {flourish()}
            </div>
            <div className="groom-gift-qr-card" data-invite-reveal="zoom">
              <div className="groom-gift-qr-frame">
                <img
                  src="/qr/groom-gift-qr.png"
                  alt="Mã QR nhận quà mừng cưới của Vũ Xuân Tú"
                  loading="lazy"
                />
              </div>
              <div className="groom-gift-qr-details">
                <span>Thông tin nhận quà mừng</span>
                <strong>Vũ Xuân Tú</strong>
                <p><b>Số tài khoản</b> 9862493178</p>
                <p><b>Chi nhánh</b> Trụ sở CN Cần Thơ</p>
                <small>Quét mã bằng ứng dụng ngân hàng để chuyển khoản nhanh chóng.</small>
              </div>
            </div>
          </section>
        ) : null}

        <section className="final-section invitation-section">
          <img src={thankYouImage} alt={`Khoảnh khắc hạnh phúc của ${invitation.groomName} và ${invitation.brideName}`} loading="lazy" data-invite-reveal="zoom" />
          <div className="final-overlay reveal-delay-1" data-invite-reveal="sequence">
            <span data-reveal-item="up">Thank you</span>
            <h2 className="reveal-step-1" data-reveal-item="up">Cảm ơn bạn đã trở thành một phần trong ngày vui của chúng mình.</h2>
            <p className="reveal-step-2" data-reveal-item="up">{invitation.groomShortName} <i>&amp;</i> {invitation.brideShortName}</p>
            <small className="reveal-step-3" data-reveal-item="up">{shortDate}</small>
          </div>
        </section>
      </main>

      {invitation.musicUrl && opened && (
        <button className={`music-toggle ${musicPlaying ? "is-playing" : ""}`} type="button" onClick={toggleMusic} aria-label={musicPlaying ? "Tắt nhạc" : "Phát nhạc"} disabled={modal !== null}>
          <MusicIcon playing={musicPlaying} />
          <span>{musicPlaying ? "Đang phát" : "Phát nhạc"}</span>
        </button>
      )}

      {modal === "rsvp" && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <div ref={modalRef} className="invite-modal thankyou-modal" role="dialog" aria-modal="true" aria-labelledby="rsvp-thanks-title" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setModal(null)} aria-label="Đóng"><CloseIcon /></button>
            <span className="modal-heart"><HeartIcon filled /></span>
            <p>Đã nhận được phản hồi</p>
            <h2 id="rsvp-thanks-title">Cảm ơn {guestName}!</h2>
            <span>{invitation.thankYouMessage}</span>
            <button type="button" className="primary-button" onClick={() => setModal(null)}>Hẹn gặp bạn ngày vui</button>
          </div>
        </div>
      )}

      {modal === "gift" && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <div ref={modalRef} className="invite-modal gift-modal" role="dialog" aria-modal="true" aria-labelledby="gift-title" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setModal(null)} aria-label="Đóng"><CloseIcon /></button>
            <span className="tiny-seal">囍</span>
            <p>Hộp quà yêu thương</p>
            <h2 id="gift-title">Mừng cưới cô dâu &amp; chú rể</h2>
            {invitation.giftDetails.qrImage ? (
              <img className="gift-qr" src={invitation.giftDetails.qrImage} alt="Mã QR mừng cưới" />
            ) : (
              <span className="gift-placeholder" aria-hidden="true"><HeartIcon filled /></span>
            )}
            <dl>
              <div><dt>Ngân hàng</dt><dd>{invitation.giftDetails.bankName}</dd></div>
              <div><dt>Chủ tài khoản</dt><dd>{invitation.giftDetails.accountName}</dd></div>
              <div><dt>Số tài khoản</dt><dd>{invitation.giftDetails.accountNumber}</dd></div>
            </dl>
            <p className="gift-note">Cảm ơn tình cảm bạn dành cho chúng mình.</p>
          </div>
        </div>
      )}

      {modal === "photo" && selectedPhoto && (
        <div className="modal-backdrop photo-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <div ref={modalRef} className="photo-modal" role="dialog" aria-modal="true" aria-label="Ảnh cưới phóng to" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" onClick={() => setModal(null)} aria-label="Đóng"><CloseIcon /></button>
            <img src={selectedPhoto} alt="Ảnh cưới phóng to" />
          </div>
        </div>
      )}
    </div>
  );
}

export default WeddingInvitation;
