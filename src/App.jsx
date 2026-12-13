import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from "react";
import collegeLogo from "./img/college-logo.jpg";
import principalPhoto from "./img/principal.jpg";
import heroOne from "../media/slideshow 1.jpeg";
import heroTwo from "../media/slideshow 2.jpeg";
import heroThree from "../media/slideshow 3.jpeg";
import heroFour from "../media/slideshow 4.jpeg";
import heroFive from "../media/slideshow 5.jpeg";
/* The quiz carries the whole question bank, so it is split out of the main
   bundle and fetched only when a student actually opens it. */
const QuizPage = lazy(() => import("./quiz/QuizPage"));
const NotesPage = lazy(() => import("./notes/NotesPage"));
const LegalPage = lazy(() => import("./legal/LegalPage"));
const ProjectsPage = lazy(() => import("./projects/ProjectsPage"));
const MyProjectsCard = lazy(() => import("./projects/MyProjectsCard"));
const ProjectsShowcase = lazy(() => import("./projects/ProjectsShowcase"));
const FeedbackSection = lazy(() => import("./feedback/FeedbackSection"));
const FeedbackAdminPage = lazy(() => import("./admin/FeedbackAdminPage"));
import { generateTrackingId } from "./utils/identity";
import { downloadCsv, timestampedName } from "./utils/exportSheet";
import { isBackendConfigured, supabase } from "./lib/supabase";
import { ErrorBoundary, NotFoundPage } from "./lib/errorPages";
import {
  useAuth, acceptTerms, readOAuthIntent, clearOAuthIntent, safeNext, deleteMyAccount,
} from "./lib/auth";
import {
  fetchProfile, updateProfile, listProfiles, adminUpdateProfile, adminDeleteProfile, fetchSignIns,
  markNotesOpened, submitIdProof, listPendingApprovals, adminReviewPending,
} from "./lib/profiles";
import { fetchMyNotes, uploadNote, deleteNote } from "./lib/notes";
import { uploadFile, shrinkPhoto, warmUpload, downloadUrl } from "./lib/cloudinary";
import { fetchAllAttempts } from "./lib/quizProgress";
import { streamById, subjectOf } from "./data/quiz/curriculum.js";
import {
  browserSessionId, claimAdminSession, beatAdminSession, releaseAdminSession,
  watchAdminSession, HEARTBEAT_MS,
} from "./lib/adminSession";
import { NOTE_STREAMS, SEMESTERS, ACCEPTED_NOTE_TYPES, formatBytes } from "./data/notes";
import { SCHOLARSHIP_CATEGORIES } from "./data/resources";
import { cachedSchemes, fetchSchemes, schemeStatus, fetchLiveAnnouncements } from "./lib/siteContent";
import ContentAdminPage, { FacultyAnnouncementsCard } from "./admin/ContentAdminPage.jsx";
import NotificationPrompt from "./lib/NotificationPrompt.jsx";
import CookieConsent, { readConsent } from "./lib/cookieConsent.jsx";
import { GMAIL_ONLY_MESSAGE, isGmail } from "./lib/gmailOnly.js";
import { AvatarCycle, ProfileCover } from "./lib/ProfileArt.jsx";
import PageHero from "./lib/PageHero.jsx";
import { PAPER_SESSIONS, deletePaper, fetchMyPapers, fetchPapers, uploadPaper } from "./lib/papers.js";
import { ensureSiteWorker } from "./lib/sitePush";
import ScholarshipResetPage from "./admin/ScholarshipResetPage.jsx";
import NotificationPanel from "./lib/NotificationPanel.jsx";
import { useNotifications } from "./lib/useNotifications.js";
import {
  AdminShell, BarCard, CalendarCard, PillTabs, StatRow, StatTile, bucketCounts, monthDelta,
} from "./admin/adminKit.jsx";
import { LANG_KEY, LangContext, useLang, makeTr } from "./lib/i18n";
import { isStandalone, markIosStepsSeen, useInstallApp } from "./lib/installPrompt";
import { VisitorCounter } from "./lib/visitCounter.jsx";
import { useLiveRefresh } from "./lib/liveRefresh.js";
import { useFeedbackCount } from "./lib/useFeedbackCount.js";

/* Live refreshes reload the same data every few seconds; keeping the old
   object when nothing changed stops lists, tickers and forms from resetting. */
const sameOr = (next) => (prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
import {
  Mail, Phone, Lock, User, ArrowRight, ArrowLeft, CheckCircle2, Users, Award, Linkedin, GraduationCap,
  Code2, Compass, MessageSquare, LogOut, Home, MapPin, X, Loader2, Target, Shield, ExternalLink,
  FileText, Edit3, Trash2, Ban, Sparkles, BookOpen, ImagePlus, BarChart3,
  Info, Facebook, Instagram, CalendarDays, Search, Droplet, ClipboardList, ListChecks, Coins, HandHeart,
  ScrollText, NotebookPen, FileDown, AlertTriangle, Newspaper, Plus,
  LayoutDashboard, Languages, Menu, Briefcase, ChevronLeft, ChevronRight, Clock, BadgeCheck, IdCard, LogIn, UserCheck, RefreshCw, Download, Share, SquarePlus, Play, Pause,
} from "lucide-react";

/* ============================================================================
   DnyanSetu — Career Readiness & Skills Assessment Platform
   Hackathon 2026-27 · Chhatrapati Shivajiraje Mahavidyalaya, Udgir
   ABC Portal Inspired Color Palette & Multi-Color Animations
   ========================================================================== */

/* -------------------------- Host Institution Identity -------------------------- */

/* Official college social accounts. Paste the real URLs here and the footer
   picks them up — nothing else needs changing. */
const SOCIAL_LINKS = {
  facebook: "https://www.facebook.com/share/17TjVBVUnr/?mibextid=wwXIfr",
  instagram: "https://www.instagram.com/chh.shivajirajemahavidyalaya?igsi=MTJzdms3am1mZWo0bQ==",
  linkedin: "https://www.linkedin.com/school/shivaji-mahavidyalaya-udgir/",
};

/* The single administrator. The database enforces this too — see admin_email()
   in supabase/migrations/0001_core.sql — so changing it here alone grants nothing. */
const ADMIN_EMAIL = "smuiqac@gmail.com";

/* The principal's message on the landing page.

   The photograph is src/img/principal.jpg — cropped square around the face from
   the original in media/, so the circular frame reads as a portrait. If it is
   ever removed, his initials show in its place and the section still looks
   deliberate. */
const PRINCIPAL = {
  name: "Dr. R. M. Manjre",
  title: "Principal",
  titleMr: "प्राचार्य",
  photo: principalPhoto,
  quote:
    "Education underpins all social progress. Our aim is to harness technology to make learning, assessment and skill growth visible to anyone, anywhere — in a way that is practical, explainable and free to access.",
  quoteMr:
    "शिक्षण हा सर्व सामाजिक प्रगतीचा पाया आहे. अध्ययन, मूल्यमापन आणि कौशल्य विकास कोणालाही, कोठूनही, व्यावहारिक, समजण्यास सोप्या आणि मोफत पद्धतीने उपलब्ध करून देण्यासाठी तंत्रज्ञानाचा वापर करणे हे आमचे ध्येय आहे.",
};

/* The college's own question paper archive. It covers UG and PG across every
   semester and is kept up to date by the college, so the app links to it rather
   than mirroring it. */
const PYQ_OFFICIAL_URL = "https://shivajicollegeudgir.in/previous-question-papers/";

/* Notes and practice tests are for enrolled users: notes are faculty material
   and quiz attempts are recorded against an account. Everything else on the
   landing page — question papers, scholarships, RaktSetu — stays open, so a
   prospective student can still see what the college offers. */
const MEMBERS_ONLY_PAGES = new Set(["notes", "quiz"]);

/* Where the reader was, kept across a refresh. The Firebase session already
   survives a reload; the view did not, so a refresh dropped everyone back on
   the landing page and looked like being signed out. Per-tab (sessionStorage)
   rather than shared, so two tabs do not fight over one another's position. */
const VIEW_KEY = "dnyansetu:view";
const FOCUS_NOTE_KEY = "dnyansetu:focus-note";
const HOME_KEY = "dnyansetu:browsing-home";

/* Real addresses for the pages people link to or bookmark directly. Everything
   else keeps the old single-address behaviour and shows "/". /raktsetu is its
   own app (see main.jsx), reached with a normal page load. */
function pathForView(view, authMode, scope, next) {
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  if (view === "auth") {
    if (scope === "staff") return `/staff${query}`;
    return `${authMode === "signup" ? "/signup" : "/login"}${query}`;
  }
  if (view === "accept-terms" || view === "yt-subscribe") return `/login${query}`;
  if (view === "terms") return `/terms${window.location.hash === "#raktsetu" ? "#raktsetu" : ""}`;
  if (view === "privacy") return "/privacy";
  if (view === "scholarships") return "/scholarships";
  if (view === "notfound") return window.location.pathname;
  if (view === "scholarship-reset") return "/scholarship-reset";
  if (view === "notes") return "/notes";
  if (view === "projects") return "/projects";
  return "/";
}

function initialRoute() {
  const path = (window.location.pathname.replace(/\/+$/, "") || "/").toLowerCase();
  if (path === "/login") return { view: "auth", authMode: "login", scope: "student", direct: true };
  if (path === "/signup") return { view: "auth", authMode: "signup", scope: "student", direct: true };
  if (path === "/staff") return { view: "auth", authMode: "login", scope: "staff", direct: true };
  if (path === "/terms") return { view: "terms", direct: true };
  if (path === "/privacy") return { view: "privacy", direct: true };
  if (path === "/scholarships") return { view: "scholarships", direct: true };
  if (path === "/scholarship-reset") return { view: "scholarship-reset", direct: true };
  /* A "new notes" notification opens /notes?note=<id>: that note is shown
     once the reader is signed in (signed out, the login screen comes first). */
  if (path === "/notes") {
    const note = new URLSearchParams(window.location.search).get("note");
    if (note) {
      try { sessionStorage.setItem(FOCUS_NOTE_KEY, note.slice(0, 120)); } catch { /* storage blocked */ }
    }
    return { view: "notes", direct: true };
  }
  if (path === "/projects") return { view: "projects", direct: true };
  if (path === "/" || path === "/index.html") return { view: "landing", direct: false };
  /* Anything else is a wrong address: show the 404 page instead of quietly
     landing on the home page. */
  return { view: "notfound", direct: true };
}

/* Faculty and non-teaching staff share one portal; only faculty publish notes. */
const isStaffRole = (role) => role === "faculty" || role === "staff";

/* Roles the administrator approves once before the account opens: faculty,
   staff, and the scholarship admin (any email; one approved at a time). The
   approval is stored on the profile, so later log-ins need nothing more. */
const needsApproval = (role) => isStaffRole(role) || role === "scholarship";

/* A new faculty/staff/scholarship-admin account waits for the administrator. */
const isAwaitingApproval = (u) =>
  Boolean(u) && needsApproval(u.role) && Boolean(u.approvalStatus) && u.approvalStatus !== "approved";

/* The page a signed-in account treats as "Home" -- never the public landing
   page, which shows Log in / Sign up and looks exactly like being signed out. */
function homeViewFor(u) {
  if (!u) return "landing";
  if (u.role === "admin") return "admin-portal";
  if (isAwaitingApproval(u)) return "pending-approval";
  if (u.role === "scholarship") return "admin-content";
  if (isStaffRole(u.role)) return u.qualification && u.gender ? "faculty-portal" : "faculty-setup";
  /* Asked once after signing in; it also picks the profile avatar and the
     stream whose notes the student sees. */
  return u.gender && u.stream ? "profile" : "student-setup";
}

/* Students pick one stream; the notes library then shows only that stream. */
const STREAM_OPTIONS = [
  { value: "", label: "Select your stream" },
  ...NOTE_STREAMS.map((st) => ({ value: st.id, label: `${st.name} — ${st.full}` })),
];
const streamDegree = (id, fallback = "") => NOTE_STREAMS.find((st) => st.id === id)?.name || fallback;

/* The category on the student's certificate; kept in the profile so the
   Scholarships page can open already filtered. Optional. */
const CATEGORY_OPTIONS = [
  { value: "", label: "Select category (optional)" },
  ...SCHOLARSHIP_CATEGORIES.map((c) => ({ value: c.id, label: c.name })),
];

const GENDER_OPTIONS = [
  { value: "", label: "Select gender" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other / prefer not to say" },
];

/* Notes, papers, quizzes and scholarships are for students and faculty only. */
const STUDY_PAGES = new Set(["notes", "pyq", "quiz", "scholarships"]);

const STAFF_DESIGNATIONS = [
  "Office Superintendent", "Head Clerk", "Clerk", "Accountant", "Librarian",
  "Lab Assistant", "Computer Operator", "Support Staff", "Other",
];
const FACULTY_DESIGNATIONS = ["Professor", "Associate Professor", "Assistant Professor"];

/* A restored view still has to be one this account may actually open — a stale
   entry must never hand out a portal the user has no right to. */
/* The administrator's pages, each its own entry in the header. */
const ADMIN_VIEWS = new Set(["admin-portal", "admin-approvals", "admin-quiz", "admin-content", "admin-projects", "admin-feedback"]);

function mayOpenView(view, profile) {
  if (!view || view === "auth" || view === "accept-terms") return false;
  if (view === "pending-approval") return isAwaitingApproval(profile);
  if (isAwaitingApproval(profile)) return false;
  if (profile?.role === "staff" && STUDY_PAGES.has(view)) return false;
  if (MEMBERS_ONLY_PAGES.has(view)) return Boolean(profile);
  if (view === "profile" || view === "student-setup") return profile?.role === "student";
  if (view === "faculty-portal" || view === "faculty-setup") return isStaffRole(profile?.role);
  if (view === "admin-content") return profile?.role === "admin" || profile?.role === "scholarship";
  if (ADMIN_VIEWS.has(view)) return profile?.role === "admin";
  return true;
}

const INSTITUTION = {
  trust: "Kisan Shikshan Prasarak Mandal's",
  trustMr: "किसान शिक्षण प्रसारक मंडळाचे",
  name: "Chhatrapati Shivajiraje Mahavidyalaya, Udgir",
  nameMr: "छत्रपती शिवाजीराजे महाविद्यालय, उदगीर",
  short: "Chhatrapati Shivajiraje Mahavidyalaya",
  shortMr: "छत्रपती शिवाजीराजे महाविद्यालय",
  formerly: "Formerly Shivaji Mahavidyalaya, Udgir",
  formerlyMr: "पूर्वीचे शिवाजी महाविद्यालय, उदगीर",
  place: "Udgir, Dist. Latur, Maharashtra",
  placeMr: "उदगीर, जि. लातूर, महाराष्ट्र",
  affiliation: "Affiliated to SRTM University",
  affiliationMr: "एस.आर.टी.एम. विद्यापीठाशी संलग्न",
  accreditation: "NAAC A+ (3.27)",
  established: "1968",
  website: "https://shivajicollegeudgir.in/",
};

/* --------------------------- External / Partner Links --------------------------- */

/* RaktSetu blood-donation network — its own full page inside this site, same
   domain and same sign-in (see src/raktsetu). */
const RAKTSETU_APP_URL = "/raktsetu";

/* Same-site paths open in this tab; anything else is an external site. */
const linkTarget = (href) => (href?.startsWith("/") ? {} : { target: "_blank", rel: "noreferrer" });

/* CSM News Desk. Paste the published site link here once it's live and the
   card turns into a live link automatically, same as RaktSetu above. */
/* The printed DnyanSetu user-guide brochure (public/DnyanSetu-Brochure.pdf). */
const BROCHURE_URL = "/DnyanSetu-Brochure.pdf";
const CSM_NEWS_DESK_URL = "https://csmnewsdesk.com/";

/* ---------------------------- Notice Board -----------------------------------
   Homepage "Notices & Announcements" strip, styled like a college/government
   site notice board. status is "live" (green, links to href) or "soon" (amber,
   no link). Add real notices here as they come up. */
const NOTICE_BOARD = [
  {
    id: "csm-news-desk",
    title: "CSM News Desk is live — college announcements, events and press coverage in one feed.",
    titleMr: "सीएसएम न्यूज डेस्क सुरू झाले आहे — महाविद्यालयाच्या सूचना, कार्यक्रम आणि प्रसिद्धी एकाच ठिकाणी.",
    date: "18 Sep 2026",
    status: "live",
    href: CSM_NEWS_DESK_URL,
  },
  {
    id: "raktsetu",
    title: "RaktSetu, our student blood-donation network, is now live.",
    titleMr: "रक्तसेतू, आमचे विद्यार्थी रक्तदान नेटवर्क, आता सुरू झाले आहे.",
    date: "18 Sep 2026",
    status: "live",
    ...(RAKTSETU_APP_URL ? { href: RAKTSETU_APP_URL } : {}),
  },
];

/* ------------------------- Landing Hubs (Study / Career / Social) -------------------------
   One catalog drives three things: the landing hub sections, the nav search index,
   and the deep-link scroll targets. Add an entry here and it shows up in all three. */

const LANDING_HUBS = [
  {
    id: "study",
    label: "Study",
    labelMr: "अभ्यास",
    eyebrow: "Study Hub",
    eyebrowMr: "अभ्यास केंद्र",
    icon: BookOpen,
    title: "Everything you need to actually study, in one place",
    titleMr: "अभ्यासासाठी लागणारे सर्व काही, एकाच ठिकाणी",
    intro:
      "Notes, papers and practice built around your syllabus — so revision starts with the right material instead of a search for it.",
    introMr:
      "तुमच्या अभ्यासक्रमानुसार नोट्स, प्रश्नपत्रिका आणि सराव — त्यामुळे उजळणी शोधण्यात वेळ न घालवता योग्य साहित्यानेच सुरू होते.",
    items: [
      {
        id: "subject-notes",
        name: "Subject-wise Notes",
        nameMr: "विषयनिहाय नोट्स",
        icon: NotebookPen,
        blurb: "Unit-wise notes uploaded by your faculty, sorted by branch, semester and subject.",
        blurbMr: "तुमच्या प्राध्यापकांनी अपलोड केलेल्या युनिटनिहाय नोट्स, शाखा, सत्र आणि विषयानुसार वर्गीकृत.",
        keywords: "notes subject unit chapter syllabus handwritten study material pdf download bsc bca bcom ba",
        page: "notes",
      },
      {
        id: "question-papers",
        name: "Question Papers",
        nameMr: "प्रश्नपत्रिका",
        icon: ScrollText,
        blurb: "Previous-year university papers sorted by subject and semester.",
        blurbMr: "मागील वर्षांच्या विद्यापीठ प्रश्नपत्रिका, विषय आणि सत्रानुसार वर्गीकृत.",
        keywords: "question paper previous year pyq semester exam university srtmun",
        page: "pyq",
      },
      {
        id: "quizzes",
        name: "Quiz & Practice Tests",
        nameMr: "क्विझ आणि सराव चाचण्या",
        icon: ClipboardList,
        blurb:
          "Beginner, Intermediate and Advanced practice sets for your year and branch — clear all three to unlock the final exam.",
        blurbMr:
          "तुमच्या वर्ष आणि शाखेसाठी नवशिक्या, मध्यम आणि प्रगत पातळीचे सराव संच — तिन्ही उत्तीर्ण झाल्यावर अंतिम परीक्षा खुली होते.",
        keywords:
          "quiz quizzes practice test practice set mcq objective multiple choice online test mock exam beginner intermediate advanced level bsc bca bcom computer science",
        page: "quiz",
      },
    ],
  },
  {
    id: "social",
    label: "Social Services",
    labelMr: "सामाजिक सेवा",
    eyebrow: "Social Services",
    eyebrowMr: "सामाजिक सेवा",
    icon: HandHeart,
    title: "Campus support that goes beyond the classroom",
    titleMr: "वर्गाच्या पलीकडे जाणारी विद्यार्थी मदत",
    intro:
      "Student-led service and financial support, so nobody drops off the path for reasons that have nothing to do with ability.",
    introMr:
      "विद्यार्थ्यांनी चालवलेली सेवा आणि आर्थिक मदत, जेणेकरून क्षमतेशिवाय इतर कोणत्याही कारणाने कोणाचीही शिक्षणाची वाट अडू नये.",
    items: [
      {
        id: "raktsetu",
        name: "RaktSetu",
        nameMr: "रक्तसेतू",
        icon: Droplet,
        blurb: "Our student blood-donation network — connect donors to urgent requests.",
        blurbMr: "आमचे विद्यार्थी रक्तदान नेटवर्क — रक्तदात्यांना तातडीच्या गरजांशी जोडते.",
        keywords: "raktsetu blood donation donor rakt setu emergency camp health",
        image: "/services/raktsetu.png",
        accent: "raktsetu",
        href: RAKTSETU_APP_URL,
        cta: "Open RaktSetu",
        ctaMr: "रक्तसेतू उघडा",
        pendingNote: "Live since 18 Sep 2026",
        pendingNoteMr: "१८ सप्टेंबर २०२६ पासून सुरू",
      },
      {
        id: "csm-news-desk",
        name: "CSM News Desk",
        nameMr: "सीएसएम न्यूज डेस्क",
        icon: Newspaper,
        blurb: "College announcements, events and press coverage in one feed.",
        blurbMr: "महाविद्यालयाच्या सूचना, कार्यक्रम आणि प्रसिद्धी एकाच फीडमध्ये.",
        keywords: "csm news desk announcements events press college updates",
        image: "/services/csm-news-desk.png",
        accent: "news",
        href: CSM_NEWS_DESK_URL,
        cta: "Open CSM News Desk",
        ctaMr: "सीएसएम न्यूज डेस्क उघडा",
        pendingNote: "Coming soon",
        pendingNoteMr: "लवकरच उपलब्ध होईल",
      },
      {
        id: "technova",
        name: "Technova 1.0",
        nameMr: "टेकनोव्हा १.०",
        icon: Sparkles,
        blurb: "Our annual college tech festival — projects, coding challenges, idea pitches and prizes.",
        blurbMr: "आमचा वार्षिक महाविद्यालयीन टेक फेस्टिव्हल — प्रकल्प, कोडिंग स्पर्धा, कल्पना सादरीकरण आणि बक्षिसे.",
        keywords: "technova techova tech nova 1.0 festival hackathon coding competition college event winners 2026",
        image: "/services/technova.jpg",
        accent: "technova",
        href: "/devhub/technova",
        cta: "Open Technova 1.0",
        ctaMr: "टेकनोव्हा १.० उघडा",
        pendingNote: "Coming soon · 2026",
        pendingNoteMr: "लवकरच · २०२६",
      },
      {
        id: "devhub",
        name: "Student Dev Hub",
        nameMr: "विद्यार्थी डेव्ह हब",
        icon: Code2,
        blurb: "Our college tech community — learn to code, build projects and meet the Techova winners.",
        blurbMr: "आमच्या महाविद्यालयाची टेक कम्युनिटी — कोडिंग शिका, प्रकल्प बनवा आणि टेकोव्हा विजेत्यांना भेटा.",
        keywords: "dev hub developer coding programming community techova tech nova winners hackathon projects",
        image: "/services/devhub.jpg",
        accent: "devhub",
        href: "/devhub",
        cta: "Open Dev Hub",
        ctaMr: "डेव्ह हब उघडा",
        pendingNote: "New",
        pendingNoteMr: "नवीन",
      },
      {
        id: "scholarships",
        name: "Scholarships",
        nameMr: "शिष्यवृत्ती",
        icon: Coins,
        blurb: "Government and institutional scholarships with eligibility and deadlines.",
        blurbMr: "पात्रता आणि अंतिम तारखांसह शासकीय आणि संस्थात्मक शिष्यवृत्ती.",
        keywords: "scholarship scholarships financial aid fee waiver freeship stipend grant",
        image: "/services/scholarships.svg",
        accent: "scholarship",
        page: "scholarships",
      },
    ],
  },
];

/* Flat index the nav search runs against: the items inside each hub. The hubs
   themselves are deliberately not indexed — "Study" and "Social Services" only
   ever matched as vague section headings and pushed the real destinations down. */
const SEARCH_INDEX = LANDING_HUBS.flatMap((hub) => [
  ...hub.items.map((item) => ({
    key: `${hub.id}-${item.id}`,
    title: item.name,
    subtitle: item.blurb,
    section: hub.label,
    icon: item.icon,
    targetId: `hub-${hub.id}-${item.id}`,
    page: item.page || null,
    haystack: `${item.name} ${item.blurb} ${item.keywords} ${hub.label}`.toLowerCase(),
  })),
]);

function searchLanding(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/);
  return SEARCH_INDEX.filter((entry) => terms.every((term) => entry.haystack.includes(term))).slice(0, 8);
}

/* ---------------------------------- Seed Data ---------------------------------- */

/* Hero slideshow — photographs of the college itself, imported from media/ so
   they are bundled and versioned with the build rather than fetched from a
   third party at page load. To swap one, drop the picture in media/, import it
   at the top of this file, and point the entry at it. */
const HERO_SLIDE_MS = 6500;

const HERO_SLIDES = [
  { id: 1, image: heroOne, alt: "The Shivaji Mahavidyalaya entrance arch, with NCC cadets lined up along a red carpet for a ceremonial welcome" },
  { id: 5, image: heroFive, alt: "The college's main block B building, with palm trees in front and students on the upper corridor", position: "center 60%" },
  { id: 2, image: heroTwo, alt: "Faculty members touring the Botany department museum, its cabinets filled with microscopes and glassware" },
  { id: 3, image: heroThree, alt: "A full college auditorium, with guests seated at the front and students filling the hall behind them" },
  { id: 4, image: heroFour, alt: "A quiet college reading hall with rows of wooden desks and chairs", position: "center 70%" },
];

const SEED_USERS = [
  {
    id: "admin-1",
    role: "admin",
    name: "Omrushikesh Vijaykumar Raiwade",
    email: ADMIN_EMAIL,
    qualification: "Platform Administrator",
    university: "SRTM University, Nanded",
    college: INSTITUTION.name,
    status: "active",
    restricted: false,
    joined: Date.now() - 1000 * 60 * 60 * 24 * 90
  },
  {
    id: "fac-1",
    role: "faculty",
    name: "Prof. Rajesh Sharma",
    email: "dr.sharma@arcsas.edu",
    designation: "Associate Professor",
    department: "Physics & Nanotechnology",
    qualification: "Ph.D. in Applied Physics (IIT Bombay)",
    specialization: "Electromagnetism, Quantum Optics",
    orcid: "0000-0002-1825-0097",
    googleScholar: "https://scholar.google.com/citations?user=sample_sharma",
    linkedin: "https://www.linkedin.com/in/prof-rajesh-sharma",
    pfp: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250",
    university: "SRTM University, Nanded",
    college: "Department of Physics",
    status: "active",
    restricted: false,
    joined: Date.now() - 1000 * 60 * 60 * 24 * 60
  },
  {
    id: "stu-1",
    role: "student",
    name: "Priya Kulkarni",
    email: "student@arcsas.edu",
    degree: "B.Tech",
    branch: "Computer Science & Engineering",
    gradYear: "2026",
    gender: "Female",
    college: INSTITUTION.name,
    university: "SRTM University, Nanded",
    studentIdNum: "CS-2026-104",
    trackingId: "LTR-STU-OM-001",
    status: "active",
    restricted: false,
    achievements: ["DSA Champ", "Fast Thinker"],
    joined: Date.now() - 1000 * 60 * 60 * 24 * 30
  }
];

function normalizeStudentProfile(student = {}) {
  return {
    ...student,
    academicStage: student.academicStage || "Second Year",
    mainGoal: student.mainGoal || "Build technical skills",
    domain: student.domain || "Computer Science",
    interests: Array.isArray(student.interests) ? student.interests : [],
    skills: Array.isArray(student.skills) ? student.skills : [],
    careerDirection: student.careerDirection || "Not sure yet",
    learningPreferences: student.learningPreferences || [],
    onboardingCompleted: Boolean(student.onboardingCompleted),
    awardedActivities: student.awardedActivities || {},
  };
}

function buildProfileSummary(student) {
  const normalized = normalizeStudentProfile(student);
  const parts = [];
  if (normalized.domain) parts.push(normalized.domain);
  if (normalized.academicStage) parts.push(normalized.academicStage);
  if (normalized.careerDirection && normalized.careerDirection !== "Not sure yet") parts.push(normalized.careerDirection);
  if (normalized.mainGoal) parts.push(normalized.mainGoal.toLowerCase());
  const domainText = normalized.domain ? `${normalized.domain} student` : "student";
  const goalText = normalized.mainGoal ? `focused on ${normalized.mainGoal.toLowerCase()}` : "focused on growth";
  const careerText = normalized.careerDirection && normalized.careerDirection !== "Not sure yet"
    ? `and exploring ${normalized.careerDirection.toLowerCase()}`
    : "and building clarity on next steps";
  return `${domainText} ${goalText} ${careerText}.`;
}

function generateStudentRecommendations(student) {
  const normalized = normalizeStudentProfile(student);
  const interestSet = new Set([...normalized.interests, ...normalized.skills]);
  const recommendations = [];

  if (normalized.domain === "Computer Science" || interestSet.has("Programming") || interestSet.has("Web Development")) {
    recommendations.push({ id: "dsa-practice", title: "Data Structures Practice", type: "Practice", reason: "Build core problem-solving confidence for placement preparation." });
    recommendations.push({ id: "web-fundamentals", title: "JavaScript Fundamentals", type: "Learning", reason: "Aligns with your web development and internship goals." });
  }

  if (normalized.mainGoal === "Prepare for placements" || normalized.careerDirection !== "Not sure yet") {
    recommendations.push({ id: "placement-readiness", title: "Placement Readiness Sprint", type: "Assessment", reason: "Improves faster decision-making for interviews and problem-solving rounds." });
  }

  if (normalized.mainGoal === "Build projects" || interestSet.has("Project Management")) {
    recommendations.push({ id: "project-idea", title: "Project Milestone Plan", type: "Project", reason: "Helps turn your interests into a real portfolio-ready outcome." });
  }

  if (normalized.domain === "Physics" || interestSet.has("Research")) {
    recommendations.push({ id: "research-ops", title: "Research Methods Review", type: "Learning", reason: "Supports higher-study and applied science pathways." });
  }

  if (recommendations.length === 0) {
    recommendations.push({ id: "starter-roadmap", title: "Skill Foundations", type: "Practice", reason: "A balanced first step for a strong learning foundation." });
  }

  return recommendations.slice(0, 4);
}

/* Full-screen start-up screen, identical to the one in index.html so the
   hand-over from the static page to the app does not flicker. */
function SplashScreen({ label = "Loading…" }) {
  return (
    <div className="ds-splash" role="status" aria-live="polite">
      <div className="ds-splash-logo"><img src="/dnyansetu-logo.png" alt="" width="96" height="96" /></div>
      <div className="ds-splash-name">Dnyan<span>Setu</span></div>
      <div className="ds-splash-bar" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="ds-splash-label">{label}</div>
    </div>
  );
}

function RoleBadge({ role }) {
  const r = (role || "student").toLowerCase();
  const label = r === "admin" ? "ADMIN" : r === "scholarship" ? "SCHOLARSHIP ADMIN" : r === "faculty" ? "FACULTY" : r === "staff" ? "STAFF" : "STUDENT";
  return <span className={`role-chip role-${r}`}>{label}</span>;
}

function Field({ label, icon: Icon, ...props }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <span className="field-input-wrap">
        {Icon && <Icon size={16} className="field-icon" />}
        <input className="field-input" {...props} />
      </span>
    </label>
  );
}

function SelectField({ label, icon: Icon, options, ...props }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <span className="field-input-wrap">
        {Icon && <Icon size={16} className="field-icon" />}
        <select className="field-input" {...props}>
          {options.map((opt) => (
            <option key={opt.value ?? opt} value={opt.value ?? opt}>
              {opt.label ?? opt}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

/* DnyanSetu mark (brand sheet): the letter ज्ञ on a Setu Indigo tile with a
   marigold bridge arch. The glyph is a baked image, not live text: it is a
   conjunct that needs correct ligature shaping, and phones do not reliably
   have a Devanagari font available (or fast enough to load) for live SVG
   text -- this looked like a missing/wrong letter on some phones. Baking it
   once makes it render identically everywhere. */
const DNYANSETU_GLYPH = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQCAYAAACAvzbMAAAIUElEQVR4nOzdW27bSBBAUSXI/recceAxMs44tnTZpMjuc/4TwIJYt0vU4/sNAILvNwAIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASAREAASAQEgERAAEgEBIBEQABIBASA5MeN6fx8cYODfHtxY0k2EAASAQE2sfGuS0CAzURkTQIyIa9JA0cwaCbmVMjRHF7WYgMBhnFoWYuATMxpENiTAbMAp0KO5vCyBhsIAIlTwiJsIRzNFjI/GwiwC4eW+QnIIpwGgdEMlcU4FXI0h5d52UCAXTm0zEtAFuM0CIximCzKqZCjObzMxwYCQOJEsDBbCEezhczFBgJAIiALcxoEthCQxYkIUBkecEJH3Z9ygGALGwgAiYAAkAgIAImAAJAICACJgACQCAgAiYAAkAgIAImAAJAICACJgACQCAgAiYAAkAgIAImAAJAICACJgACQCAgAyY8bDHbU73kDz2UDASAREAASAQEgERCG+/biBkxPQNiFiMD8BASAREDYjS0E5iYg7EpEYF4Cwu5EBOYkIAAkAsIhbCEwHwHhMCICcxEQABIB4VC2EJiHgHA4EYE5CAhPISJwfQICQCIgPI0tBK5NQHgqEYHrEhAAkh83eLJRW8jPF7cBzrAVjfpbYE82EKYxMkQGOHxNQJjKyO1BROBzAgJAIiBMxxYCxxAQpiQisD8BYVoiAvsSELiTiMB7AsLUfNId9iMg8ABbCPwmIExv9BYiIvBKQABIBAQCWwgICItwMx3GExCIbCGsTkAASAQENrCFsDIBASDxi4Rs9sgp3M1smIeAkNSXbt7+3Uwh+fU3CSMrEhAeNuJ1/xlDAqtxD4SHjL5p7CY0XJeAcLe9hr2IwDUJCHfZe8hf/f+HFQkIp2HIw7UICF86crBfNSLix4q8C4vpGe6wDxsIpzNy4IsH7EdA+NSzBrDBD+fnJSymdWSEfCCSFdlAOK0tAbDBwP5sIExHPOAYAsKpPfJFhcIBxxIQLk844DkEhE/9Ov0/e0D/uYWcLRhuoLMqAeESbBlwPt6FBUBiA4ENvHzFymwgfMmQBD5iA4FIWFmdDYS7GJbAn2wgEAgq2EB4gKH5yuMArwSEhxiewBsB4WErR0RA4Tf3QOBO4gHv2UBIVhum4gH/ZwMhexuqs39PlXjAx2wgbDbzgBUP+DsbCEOc4WvfRxIO+JqAMMwsL2mJB9xHQBjuqiERDniMgLCbq4REOKAREHZ31pAIB2wjIBzmLL9rLhwwhoDwFEfGRDBgHwLC0418C7BYwHEEhGmIBxzLJ9E5hRHDf/avVIGzERCmMktEvv3rBicmIJzGqIHpK1XgGO6BMKW3iMwwgFf51mOuxwbCqYwe+LYR2I8NhOnZRmAfNhBOZ69BbxuBsWwgLMU2AuM4xXBaRwzGWU7y9bGyybCFJw+ndtTpetWQCAhbuAcCt7k+gHiDg3iycXpHD/eVthHBYQtPHi7hWRvC1QfsV4+bgLCFd2HBJ67+ri3v1GJPTh9cxhmG4JVP7B89fjYQtvDk4VLOdJK+6vD972MoIGzhJSwIrjx4RYNRvI2XSzH84DxcjFzSM1/KEjF45ULgsp4REfGA39wDgTuJB7znguDSfFcWPI+LgsvbOyLiAR9zYTCFvSIiHvB3Lg6mMToi4gGfc4EwlVEREQ/4mouE6WyNiHjAfVwoTMlPvML+XCxMy8+7wr58FxbTEgTYlwuM6flpV9iHi4YlfBYR8YDGhcMy/CIfjOXiYSl+jQ/GcQGxnF8REQ/YzkUEQOJtvAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkAiIAAkAgJAIiAAJAICQCIgACQCAkDyDwAAAP//HDdsEAAAAAZJREFUAwD6D7+duQaHHgAAAABJRU5ErkJggg==";

function BrandLogo({ variant = "mark", className = "", alt = "DnyanSetu logo" }) {
  return (
    <span className={`brand-logo-frame brand-logo-frame--${variant} ${className}`.trim()} role="img" aria-label={alt}>
      <svg viewBox="0 0 100 100" className="brand-logo-svg" aria-hidden="true">
        <rect width="100" height="100" rx="22" fill="#1E3A5F" />
        <image x="0" y="0" width="100" height="100" href={DNYANSETU_GLYPH} />
        <path d="M20 82 Q50 66 80 82" fill="none" stroke="#E9B04A" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/* Host-institution emblem. The source crest sits on a white plate, so it is framed
   in a white chip that reads cleanly on both light surfaces and the navy shells. */
function CollegeCrest({ size = 34, className = "" }) {
  return (
    <span
      className={`college-crest ${className}`.trim()}
      style={{ width: size, height: size, flex: `0 0 ${size}px` }}
    >
      <img src={collegeLogo} alt={`${INSTITUTION.name} emblem`} draggable={false} />
    </span>
  );
}

/* Crest + institution name, used in the landing banner, auth panel and footer.
   `tr` is optional — pages outside the three translated views (see lib/i18n.js)
   simply omit it and get the English copy, same as before. */
function InstitutionLockup({ size = 34, tone = "light", showMeta = true, className = "", tr }) {
  const t = tr || ((en) => en);
  return (
    <span className={`institution-lockup institution-lockup--${tone} ${className}`.trim()}>
      <CollegeCrest size={size} />
      <span className="institution-lockup-copy">
        <small className="institution-trust">{t(INSTITUTION.trust, INSTITUTION.trustMr)}</small>
        <strong className="institution-name">{t(INSTITUTION.name, INSTITUTION.nameMr)}</strong>
        {showMeta && (
          <small className="institution-meta">
            {t(INSTITUTION.place, INSTITUTION.placeMr)} · {t(INSTITUTION.affiliation, INSTITUTION.affiliationMr)}
          </small>
        )}
      </span>
    </span>
  );
}

/* =============================== VIEW: Landing Page ============================== */

const NOTICE_CATEGORY = {
  event: { en: "Event", mr: "कार्यक्रम" },
  competition: { en: "Competition", mr: "स्पर्धा" },
  exam: { en: "Exam", mr: "परीक्षा" },
  holiday: { en: "Holiday", mr: "सुट्टी" },
  workshop: { en: "Workshop", mr: "कार्यशाळा" },
};

/* Announcements roll upwards in a slow, endless loop (two or more of them);
   pointing at the list (or tabbing into it) pauses it, and the pause/play
   button stops it for good. The list is drawn twice so the loop has no seam,
   and the window is kept a little shorter than one copy so the same notice
   never shows twice at once. The second copy is hidden from screen readers
   and the keyboard. It rolls even with the system's reduce-motion setting
   (many Windows PCs have it on without knowing) because the pause button
   and hover-to-stop give everyone control over it. */
const NOTICE_TICKER_MAX_PX = 400;

function NoticeTicker({ items, renderItem, tr }) {
  const [paused, setPaused] = useState(false);
  const [listHeight, setListHeight] = useState(0);
  const firstList = useRef(null);
  const rolling = items.length >= 2;

  useEffect(() => {
    const el = firstList.current;
    if (!rolling || !el) return undefined;
    const measure = () => setListHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rolling, items]);

  const list = (hidden) => (
    <ul className="notice-board-list" aria-hidden={hidden || undefined} ref={hidden ? undefined : firstList}>
      {items.map((item) => (
        <li key={item.id} className="notice-row">{renderItem(item, hidden)}</li>
      ))}
    </ul>
  );
  if (!rolling) return <div className="notice-ticker">{list(false)}</div>;
  const windowHeight = listHeight ? Math.min(NOTICE_TICKER_MAX_PX, Math.round(listHeight * 0.8)) : undefined;
  return (
    <div className="notice-ticker-wrap">
      <div className={`notice-ticker is-rolling ${paused ? "is-paused" : ""}`} style={{ height: windowHeight }}>
        <div className="notice-ticker-track" style={{ animationDuration: `${Math.max(12, items.length * 5)}s` }}>
          {list(false)}
          {list(true)}
        </div>
      </div>
      <button type="button" className="notice-ticker-toggle" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
        {paused ? <Play size={13} /> : <Pause size={13} />}
        {paused ? tr("Play", "सुरू करा") : tr("Pause", "थांबवा")}
      </button>
    </div>
  );
}

function Landing({ goAuth, onOpenAbout, onOpenPage, user, onOpenDashboard }) {
  /* Announcements come from the administrator's Scholarships & Notices page;
     the built-in notices show until they load or if the database is unreachable. */
  const [notices, setNotices] = useState(NOTICE_BOARD);
  const aliveRef = useRef(true);
  const loadNotices = useCallback(() => fetchLiveAnnouncements().then((rows) => {
      if (!aliveRef.current || rows === null) return;
      const recent = Date.now() - 14 * 86400000;
      setNotices(sameOr(rows.map((r) => ({
        id: r.id,
        title: r.title,
        titleMr: r.title_mr,
        date: new Date(`${r.notice_date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
        status: new Date(`${r.notice_date}T00:00:00`).getTime() >= recent ? "live" : "",
        href: r.href || undefined,
        category: r.category && r.category !== "notice" ? r.category : "",
        author: r.author_name || "",
        pdf: r.pdf_url || "",
        pdfName: r.pdf_name || "",
      }))));
    }), []);
  useEffect(() => {
    aliveRef.current = true;
    loadNotices();
    return () => { aliveRef.current = false; };
  }, [loadNotices]);
  useLiveRefresh(loadNotices);
  const { lang, setLang } = useLang();
  const tr = makeTr(lang);
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightId, setHighlightId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const searchWrapRef = useRef(null);
  const searchResults = searchLanding(searchQuery);

  /* Social Services plays its phone entrance only once it scrolls into view
     (otherwise it would finish off-screen during page load). */
  const serviceListRef = useRef(null);
  useEffect(() => {
    const el = serviceListRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.classList.add("is-in");
      io.disconnect();
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  /* Site pages menu: a side drawer on laptops/tablets/PCs, and the same
     links at the top of the phone menu panel. */
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [drawerOpen]);
  const closeMenus = () => { setDrawerOpen(false); setMobileMenuOpen(false); };
  const siteLinks = [
    { key: "home", icon: Home, label: tr("Home", "मुख्यपृष्ठ"), run: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
    { key: "about", icon: Info, label: tr("About DnyanSetu", "डायनसेतू विषयी"), run: onOpenAbout },
    { key: "projects", icon: Code2, label: tr("Student Projects", "विद्यार्थी प्रकल्प"), run: () => onOpenPage("projects") },
    { key: "devhub", icon: Code2, label: tr("Student Dev Hub", "विद्यार्थी डेव्ह हब"), href: "/devhub" },
    { key: "raktsetu", icon: Droplet, label: tr("RaktSetu", "रक्तसेतू"), href: "/raktsetu" },
    { key: "csmnews", icon: Newspaper, label: tr("CSM News Desk", "सीएसएम न्यूज डेस्क"), href: CSM_NEWS_DESK_URL, external: true },
    { key: "terms", icon: ScrollText, label: tr("Terms & Conditions", "अटी व शर्ती"), run: () => onOpenPage("terms") },
    { key: "privacy", icon: Shield, label: tr("Privacy Policy", "गोपनीयता धोरण"), run: () => onOpenPage("privacy") },
    { key: "contact", icon: Phone, label: tr("Contact", "संपर्क"), run: () => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
  ];
  const siteLinkList = (className) => (
    <ul className={className}>
      {siteLinks.map(({ key, icon: Icon, label, run, href, external, download }) => (
        <li key={key}>
          {href ? (
            <a href={href} className="site-link" onClick={closeMenus} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...(download ? { download } : {})}><Icon size={17} /> <span>{label}</span></a>
          ) : (
            <button type="button" className="site-link" onClick={() => { closeMenus(); run(); }}><Icon size={17} /> <span>{label}</span></button>
          )}
        </li>
      ))}
    </ul>
  );

  const langSwitch = (className) => (
    <div className={className} role="group" aria-label="Choose language / भाषा निवडा">
      <button type="button" className={`nav-lang-btn ${lang === "en" ? "is-active" : ""}`} onClick={() => setLang("en")}>
        EN
      </button>
      <button type="button" className={`nav-lang-btn ${lang === "mr" ? "is-active" : ""}`} onClick={() => setLang("mr")}>
        मराठी
      </button>
    </div>
  );

  /* Nav floats free of the top edge once the page has scrolled past the
     identity strip, the way ux4g.gov.in's nav condenses on scroll. */
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Jump to a hub card, then flash it so the eye lands in the right place. */
  const scrollToCard = (targetId) => {
    const target = document.getElementById(targetId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightId(targetId);
    window.setTimeout(() => setHighlightId((current) => (current === targetId ? null : current)), 2400);
  };

  const goToSearchResult = (result) => {
    setSearchOpen(false);
    setSearchQuery("");
    /* Items that own a full page open it; everything else scrolls to its card. */
    if (result.page) onOpenPage(result.page);
    else scrollToCard(result.targetId);
  };

  /* Close the suggestion panel on any click outside the search field. */
  useEffect(() => {
    if (!searchOpen) return undefined;
    const onPointerDown = (event) => {
      if (!searchWrapRef.current?.contains(event.target)) setSearchOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [searchOpen]);

  const showHeroSlide = (step) =>
    setActiveHeroSlide((prev) => (prev + step + HERO_SLIDES.length) % HERO_SLIDES.length);

  useEffect(() => {
    const timer = window.setTimeout(() => showHeroSlide(1), HERO_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [activeHeroSlide]);

  const heroTouchX = useRef(null);

  return (
    <div className="alison-landing">
      <div className="landing-bg-mesh" aria-hidden="true">
        <span className="landing-orb landing-orb-1" />
        <span className="landing-orb landing-orb-2" />
        <span className="landing-orb landing-orb-3" />
      </div>

      <div className={`nav-topstrip ${isScrolled ? "is-collapsed" : ""}`}>
        <span className="nav-topstrip-text">
          <span className="nav-topstrip-trust">{tr(INSTITUTION.trust, INSTITUTION.trustMr)}</span>
          <span className="nav-topstrip-dot" aria-hidden="true" />
          <span className="nav-topstrip-name">{tr(INSTITUTION.name, INSTITUTION.nameMr)}</span>
        </span>
      </div>

      <nav className={`nav-marketing anim-nav-enter ${isScrolled ? "is-floating" : ""} ${user ? "has-user" : ""}`}>
        <button type="button" className="site-menu-btn" aria-label="Open site menu" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
          <Menu size={20} />
        </button>
        <div className="nav-gov-brand">
          <CollegeCrest size={38} />
          <span className="landing-brand-divider" aria-hidden="true" />
          <div className="brand brand-logo-inline landing-brand-wrap" aria-label="DnyanSetu brand">
            <BrandLogo variant="nav" />
            <div className="landing-brand-copy">
              <span className="landing-brand-name">DnyanSetu</span>
              <span className="landing-brand-tag" lang="mr">ज्ञानसेतु</span>
            </div>
          </div>
        </div>

        {langSwitch("nav-lang-switch")}

        {/* Signed in, on phones and tablets: "My dashboard" takes the language
            switch's place in the bar, and the switch moves into the menu. */}
        {user && (
          <button type="button" className="btn btn-primary nav-dash-bar" onClick={() => { setMobileMenuOpen(false); onOpenDashboard(); }}>
            <User size={14} />
            <span className="nav-dash-long">{tr("My dashboard", "माझे डॅशबोर्ड")}</span>
            <span className="nav-dash-short">{tr("Dashboard", "डॅशबोर्ड")}</span>
          </button>
        )}

        <button
          type="button"
          className="nav-menu-toggle"
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className={`nav-collapse ${mobileMenuOpen ? "is-open" : ""}`}>
        {user && langSwitch("nav-lang-switch nav-lang-in-menu")}
        {siteLinkList("site-links site-links--panel")}
        <div className="nav-search" ref={searchWrapRef}>
          <div className={`nav-search-field ${searchOpen && searchResults.length ? "is-open" : ""}`}>
            <Search size={16} className="nav-search-icon" />
            <input
              type="text"
              className="nav-search-input"
              placeholder={tr("What do you want to search for?", "तुम्हाला काय शोधायचे आहे?")}
              aria-label="Search notes, papers, careers and services"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearchOpen(false);
                if (e.key === "Enter" && searchResults.length) goToSearchResult(searchResults[0]);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="nav-search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {searchOpen && searchQuery.trim() && (
            <div className="nav-search-panel" role="listbox">
              {searchResults.length ? (
                searchResults.map((result) => {
                  const ResultIcon = result.icon;
                  return (
                    <button
                      key={result.key}
                      type="button"
                      className="nav-search-result"
                      role="option"
                      onClick={() => goToSearchResult(result)}
                    >
                      <span className="nav-search-result-icon"><ResultIcon size={15} /></span>
                      <span className="nav-search-result-copy">
                        <strong>{result.title}</strong>
                        <small>{result.subtitle}</small>
                      </span>
                      <span className="nav-search-result-tag">{result.section}</span>
                    </button>
                  );
                })
              ) : (
                <div className="nav-search-empty">
                  {tr(
                    `No match for "${searchQuery.trim()}". Try notes, PDFs, quizzes, scholarships or exams.`,
                    `"${searchQuery.trim()}" साठी काहीही सापडले नाही. नोट्स, पीडीएफ, क्विझ, शिष्यवृत्ती किंवा परीक्षा शोधून पहा.`,
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="nav-actions">
          <InstallAppButton />
          {user ? (
            <button className="btn btn-primary nav-dash-menu" onClick={() => { setMobileMenuOpen(false); onOpenDashboard(); }}>
              <User size={15} /> {tr("My dashboard", "माझे डॅशबोर्ड")}
            </button>
          ) : (
            <>
              <button type="button" className="nav-staff-link" onClick={() => { setMobileMenuOpen(false); goAuth("login", "staff"); }}>
                <Shield size={13} /> <span>{tr("Staff Login", "कर्मचारी लॉगिन")}</span>
              </button>
              <button className="btn btn-primary" onClick={() => { setMobileMenuOpen(false); goAuth("login"); }}>{tr("Log in", "लॉग इन")}</button>
            </>
          )}
        </div>
        </div>
      </nav>

      {drawerOpen && (
        <div className="site-drawer-wrap" onClick={() => setDrawerOpen(false)}>
          <aside className="site-drawer" role="dialog" aria-modal="true" aria-label="Site menu" onClick={(e) => e.stopPropagation()}>
            <div className="site-drawer-head">
              <div className="site-drawer-brand">
                <BrandLogo variant="nav" />
                <div>
                  <strong>DnyanSetu</strong>
                  <small>{tr(INSTITUTION.short, INSTITUTION.shortMr)}</small>
                </div>
              </div>
              <button type="button" className="site-drawer-close" aria-label="Close menu" onClick={() => setDrawerOpen(false)} autoFocus>
                <X size={20} />
              </button>
            </div>
            {siteLinkList("site-links")}
            <div className="site-drawer-foot">
              <a href="mailto:smuiqac@gmail.com"><Mail size={14} /> smuiqac@gmail.com</a>
              <a href="tel:+919850757663"><Phone size={14} /> +91 98507 57663</a>
            </div>
          </aside>
        </div>
      )}

      {/* Full-width photo hero */}
      <header
        className="hero-full"
        aria-roledescription="carousel"
        aria-label={tr("Photographs of the college", "महाविद्यालयाची छायाचित्रे")}
        onTouchStart={(e) => { heroTouchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (heroTouchX.current === null) return;
          const dx = e.changedTouches[0].clientX - heroTouchX.current;
          heroTouchX.current = null;
          if (Math.abs(dx) > 45) showHeroSlide(dx < 0 ? 1 : -1);
        }}
      >
        <div className="hero-full-slides">
          {HERO_SLIDES.map((slide, index) => (
            <img
              key={slide.id}
              src={slide.image}
              alt={index === activeHeroSlide ? slide.alt : ""}
              aria-hidden={index === activeHeroSlide ? undefined : true}
              className={`hero-full-slide ${index === activeHeroSlide ? "is-active" : ""}`}
              style={slide.position ? { objectPosition: slide.position } : undefined}
              loading={index === 0 ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
            />
          ))}
        </div>
        <div className="hero-full-shade" aria-hidden="true" />

        <div className="hero-full-content">
          <span className="hero-full-eyebrow">
            <Sparkles size={14} /> {tr("Welcome to", "आपले स्वागत आहे —")} <strong>DnyanSetu</strong>
          </span>
          <p className="hero-full-trust">{tr(INSTITUTION.trust, INSTITUTION.trustMr)}</p>
          <h1 className="hero-full-title">{tr(INSTITUTION.name, INSTITUTION.nameMr)}</h1>
          <p className="hero-full-tagline">
            {tr(
              "Your gateway to learning — subject notes, practice tests, question papers, scholarships and campus services, all in one place.",
              "अध्ययनाचे प्रवेशद्वार — विषयनिहाय नोट्स, सराव चाचण्या, प्रश्नपत्रिका, शिष्यवृत्ती आणि महाविद्यालयीन सेवा एकाच ठिकाणी.",
            )}
          </p>
          <div className="hero-full-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => goAuth("signup")}>
              {tr("Get Started", "सुरुवात करा")} <ArrowRight size={18} />
            </button>
            {!user && (
              <button type="button" className="btn btn-lg hero-full-secondary hero-full-staff" onClick={() => goAuth("login", "staff")}>
                <Shield size={17} /> <span className="lbl-full">{tr("Faculty / Staff Sign in", "शिक्षक / कर्मचारी साइन इन")}</span><span className="lbl-short">{tr("Staff Sign in", "कर्मचारी साइन इन")}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-lg hero-full-secondary"
              onClick={() => document.getElementById("hub-social")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              {tr("Explore services", "सेवा पहा")}
            </button>
          </div>
        </div>

        <div className="hero-full-controls hero-full-controls--arrows">
          <div className="hero-full-arrows">
            <button type="button" onClick={() => showHeroSlide(-1)} aria-label={tr("Previous photo", "मागील छायाचित्र")}>
              <ArrowLeft size={18} />
            </button>
            <button type="button" onClick={() => showHeroSlide(1)} aria-label={tr("Next photo", "पुढील छायाचित्र")}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Notice Board — government/college-site style announcements */}
      <section className="section section-notice-board anim-fade-up" id="announcements">
        <div className="notice-board">
          <div className="notice-board-head">
            <h2>{tr("Announcements", "घोषणा")}</h2>
          </div>
          {notices.length === 0 ? (
            <ul className="notice-board-list">
              <li className="notice-empty">{tr("No announcements right now.", "सध्या कोणत्याही घोषणा नाहीत.")}</li>
            </ul>
          ) : (
            <NoticeTicker
              items={notices}
              tr={tr}
              renderItem={(item, hidden) => {
                const Row = item.href ? "a" : "div";
                const [day, month, year] = item.date.split(" ");
                const inApp = item.href === "/scholarships";
                const skip = hidden ? { tabIndex: -1 } : {};
                return (
                  <>
                    <Row
                      className="notice-item"
                      {...(item.href ? { href: item.href, ...linkTarget(item.href), ...skip } : {})}
                      {...(inApp ? { onClick: (e) => { e.preventDefault(); onOpenPage("scholarships"); } } : {})}
                    >
                      <span className="notice-date" aria-label={item.date}>
                        <strong>{day}</strong>
                        <span>{month}</span>
                      </span>
                      <span className="notice-item-body">
                        <span className="notice-item-title">{tr(item.title, item.titleMr || item.title)}</span>
                        <span className="notice-item-meta">
                          {item.status === "live" && <span className="notice-new">{tr("New", "नवीन")}</span>}
                          {item.category && <span className={`notice-cat notice-cat--${item.category}`}>{tr(NOTICE_CATEGORY[item.category]?.en || item.category, NOTICE_CATEGORY[item.category]?.mr || item.category)}</span>}
                          {year}
                          {item.author && <span className="notice-author">· {item.author}</span>}
                        </span>
                      </span>
                      {item.href && (item.href.startsWith("/")
                        ? <ArrowRight size={16} className="notice-item-arrow" />
                        : <ExternalLink size={16} className="notice-item-arrow" />)}
                    </Row>
                    {item.pdf && (
                      <a
                        className="notice-pdf"
                        href={downloadUrl({ url: item.pdf })}
                        target="_blank"
                        rel="noreferrer"
                        title={item.pdfName || tr("Download PDF", "PDF डाउनलोड करा")}
                        {...skip}
                      >
                        <Download size={15} /> <span>{tr("PDF", "PDF")}</span>
                      </a>
                    )}
                  </>
                );
              }}
            />
          )}
        </div>
      </section>

      {/* Study · Career · Social Services hubs — also the targets of the nav search */}
      {[...LANDING_HUBS].sort((a, b) => (a.id === "social" ? -1 : b.id === "social" ? 1 : 0)).map((hub) => {
        const HubIcon = hub.icon;
        const isScheme = hub.id === "social";
        return (
          <section
            className={`section section-hub section-hub--${hub.id} ${highlightId === `hub-${hub.id}` ? "is-highlighted" : ""}`}
            id={`hub-${hub.id}`}
            key={hub.id}
          >
            <div className="hub-header">
              <p className="section-eyebrow"><HubIcon size={14} /> {tr(hub.eyebrow, hub.eyebrowMr)}</p>
              <h2 className="section-title hub-title">{tr(hub.title, hub.titleMr)}</h2>
              <p className="hub-intro">{tr(hub.intro, hub.introMr)}</p>
            </div>

            <div className={isScheme ? "service-cards" : "hub-grid"} ref={isScheme ? serviceListRef : undefined}>
              {hub.items.map((item, index) => {
                const ItemIcon = item.icon;
                const cardId = `hub-${hub.id}-${item.id}`;
                const isLive = Boolean(item.href);
                const btnClass = isScheme ? "service-row-btn" : "hub-card-link";
                const openLabel = tr("Open", "उघडा");
                const action = item.page ? (
                  <button className={btnClass} type="button" onClick={() => onOpenPage(item.page)}>
                    {openLabel} <ArrowRight size={14} />
                  </button>
                ) : item.href !== undefined ? (
                  isLive ? (
                    <a className={btnClass} href={item.href} {...linkTarget(item.href)}>
                      {tr(item.cta, item.ctaMr) || openLabel}
                      {item.href.startsWith("/") ? <ArrowRight size={14} /> : <ExternalLink size={14} />}
                    </a>
                  ) : (
                    <span className={isScheme ? "service-row-pending" : "hub-card-pending"}>
                      {tr(item.pendingNote, item.pendingNoteMr) || tr("Coming soon", "लवकरच")}
                    </span>
                  )
                ) : (
                  <button className={btnClass} type="button" onClick={() => goAuth("signup")}>
                    {openLabel} <ArrowRight size={14} />
                  </button>
                );

                return isScheme ? (
                  <article
                    className={`service-card service-card--${item.accent || "default"} ${highlightId === cardId ? "is-highlighted" : ""}`}
                    id={cardId}
                    key={item.id}
                    style={{ animationDelay: `${index * 0.12}s` }}
                  >
                    <div className="service-card-media">
                      {item.image && <img src={item.image} alt="" loading="lazy" />}
                      <span className="service-card-index">{String(index + 1).padStart(2, "0")}</span>
                      <span className="service-card-icon"><ItemIcon size={20} /></span>
                    </div>
                    <div className="service-card-body">
                      <h3>{tr(item.name, item.nameMr)}</h3>
                      <p>{tr(item.blurb, item.blurbMr)}</p>
                      <div className="service-card-action">{action}</div>
                    </div>
                  </article>
                ) : (
                  <article
                    className={`hub-card ${highlightId === cardId ? "is-highlighted" : ""}`}
                    id={cardId}
                    key={item.id}
                  >
                    <div className="hub-card-icon"><ItemIcon size={20} /></div>
                    <div className="hub-card-body">
                      <h3>{tr(item.name, item.nameMr)}</h3>
                      <p>{tr(item.blurb, item.blurbMr)}</p>
                      {action}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <Suspense fallback={null}>
        <ProjectsShowcase tr={tr} onOpen={() => onOpenPage("projects")} />
      </Suspense>

      {/* Promo film. preload="none" so the 3.7 MB file downloads only on play. */}
      <section className="section section-promo" id="watch">
        <div className="promo-board">
          <div className="promo-frame">
            <video
              className="promo-video"
              src="/media/dnyansetu-promo.mp4?v=2"
              poster="/media/dnyansetu-promo-poster.jpg"
              controls
              preload="none"
              playsInline
              width="1280"
              height="720"
              aria-label={tr("DnyanSetu introduction video", "ज्ञानसेतु परिचय व्हिडिओ")}
            />
          </div>
        </div>
      </section>

      <section className="section section-story">
        <div className="story-shell">
          {/* The photograph leads, with the message beside it. */}
          <figure className="principal-figure">
            {PRINCIPAL.photo ? (
              <img src={PRINCIPAL.photo} alt={`${PRINCIPAL.name}, ${PRINCIPAL.title}`} className="principal-photo" />
            ) : (
              <div className="principal-photo principal-photo-initials" aria-hidden="true">
                {PRINCIPAL.name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("")}
              </div>
            )}
            <figcaption className="principal-caption">
              <strong>{PRINCIPAL.name}</strong>
              <span>{tr(PRINCIPAL.title, PRINCIPAL.titleMr)}</span>
              <small>{tr(INSTITUTION.short, INSTITUTION.shortMr)}</small>
            </figcaption>
          </figure>

          <div className="story-copy">
            <div className="story-badge">
              <Sparkles size={14} /> {tr("From the Principal", "प्राचार्यांकडून")}
            </div>
            <blockquote className="principal-quote">
              <span className="principal-mark" aria-hidden="true">&ldquo;</span>
              <p>{tr(PRINCIPAL.quote, PRINCIPAL.quoteMr)}</p>
            </blockquote>
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <FeedbackSection tr={tr} />
      </Suspense>

      {/* Professional Functional Footer with Social Links */}
      <footer className="site-footer">
        <div className="site-footer-glow" aria-hidden="true" />

        <div className="site-footer-inner">
          {/* Identity: the platform, then the institution behind it. */}
          <div className="footer-identity">
            <div className="footer-brand">
              <BrandLogo variant="footer" />
              <div className="footer-brand-copy">
                <span className="footer-brand-name">DnyanSetu</span>
                <span className="footer-brand-slogan" lang="mr">ज्ञानसेतु</span>
              </div>
            </div>

            <div className="footer-college">
              <CollegeCrest size={46} />
              <div className="footer-college-copy">
                <small>{tr(INSTITUTION.trust, INSTITUTION.trustMr)}</small>
                <strong>{tr(INSTITUTION.name, INSTITUTION.nameMr)}</strong>
                <small>{tr(INSTITUTION.affiliation, INSTITUTION.affiliationMr)} · {INSTITUTION.accreditation}</small>
              </div>
            </div>
          </div>

          <div className="footer-columns">
            <nav className="footer-col" aria-label="Support">
              <h4>{tr("Support", "सहाय्य")}</h4>
              {/* Real links (not buttons) so search engines can follow them to
                  each page; a normal click still opens the page in the app. */}
              <button type="button" className="footer-link" onClick={onOpenAbout}>{tr("About DnyanSetu", "डायनसेतू विषयी")}</button>
              <a href="/privacy" className="footer-link" onClick={(e) => { e.preventDefault(); onOpenPage("privacy"); }}>{tr("Privacy Policy", "गोपनीयता धोरण")}</a>
              <a href="/terms" className="footer-link" onClick={(e) => { e.preventDefault(); onOpenPage("terms"); }}>{tr("Terms of Service", "सेवा अटी")}</a>
              <a href={BROCHURE_URL} className="footer-link" download="DnyanSetu-Brochure.pdf">{tr("Download brochure (PDF)", "माहितीपत्रक डाउनलोड करा (PDF)")}</a>
            </nav>

            <nav className="footer-col" aria-label="Quick links">
              <h4>{tr("Quick links", "महत्त्वाचे दुवे")}</h4>
              <a href="/scholarships" className="footer-link" onClick={(e) => { e.preventDefault(); onOpenPage("scholarships"); }}>{tr("Scholarships", "शिष्यवृत्ती")}</a>
              <a href="/projects" className="footer-link" onClick={(e) => { e.preventDefault(); onOpenPage("projects"); }}>{tr("Student Projects", "विद्यार्थी प्रकल्प")}</a>
              <a href="/raktsetu" className="footer-link">{tr("RaktSetu — blood donors", "रक्तसेतू — रक्तदाते")}</a>
              <a href="/login" className="footer-link" onClick={(e) => { e.preventDefault(); goAuth("login", "student"); }}>{tr("Student login", "विद्यार्थी लॉगिन")}</a>
              <a href="/staff" className="footer-link" onClick={(e) => { e.preventDefault(); goAuth("login", "staff"); }}>{tr("Faculty & staff login", "प्राध्यापक व कर्मचारी लॉगिन")}</a>
            </nav>

            <address className="footer-col" id="contact">
              <h4>{tr("Contact", "संपर्क")}</h4>
              <a href="mailto:smuiqac@gmail.com" className="footer-link">
                <Mail size={14} /> smuiqac@gmail.com
              </a>
              <a href="tel:+919850757663" className="footer-link">
                <Phone size={14} /> +91 98507 57663
              </a>
              <a href={INSTITUTION.website} target="_blank" rel="noopener noreferrer" className="footer-link">
                <ExternalLink size={14} /> shivajicollegeudgir.in
              </a>
              <span className="footer-link is-static">
                <MapPin size={14} /> {tr(INSTITUTION.place, INSTITUTION.placeMr)}
              </span>
            </address>

            <div className="footer-col">
              <h4>{tr("Follow the college", "महाविद्यालयाला फॉलो करा")}</h4>
              {/* Same plain links as the other columns, so the footer reads as one block. */}
              <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noreferrer" className="footer-link">
                <Facebook size={14} /> Facebook
              </a>
              <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noreferrer" className="footer-link">
                <Instagram size={14} /> Instagram
              </a>
              <a href={SOCIAL_LINKS.linkedin} target="_blank" rel="noreferrer" className="footer-link">
                <Linkedin size={14} /> LinkedIn
              </a>
              <a href={YT_CHANNEL.url} target="_blank" rel="noreferrer" className="footer-link">
                <YtLogo size={14} /> YouTube · {YT_CHANNEL.name}
              </a>
            </div>
          </div>
        </div>

        <div className="site-footer-bar">
          <span>{tr(
            `DnyanSetu · ${INSTITUTION.name}. All rights reserved.`,
            `डायनसेतू · ${INSTITUTION.nameMr}. सर्व हक्क राखीव.`,
          )}</span>
          <VisitorCounter site="dnyansetu" label={tr("Total visitors", "एकूण भेटी")} className="footer-visits" />
          <span className="footer-author">
            {tr("Built by", "यांनी तयार केले")}{" "}
            <a
              href="https://www.omrushikeshraiwade.space/"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-author-link"
              title="View portfolio"
            >
              <strong>Omrushikesh Vijaykumar Raiwade</strong> <ExternalLink size={12} className="footer-author-link-icon" />
            </a>
          </span>
        </div>
      </footer>

      {/* Footer Info Modals */}
    </div>
  );
}

/* =============================== VIEW: About Page ============================== */

function AboutPage({ onBack }) {
  const { lang } = useLang();
  const tr = makeTr(lang);
  return (
    <div className="about-page-shell">
      <div className="about-page-hero">
        <button className="btn btn-ghost about-page-back" type="button" onClick={onBack}>
          <ArrowLeft size={16} /> {tr("Back to Home", "मुख्यपृष्ठावर परत जा")}
        </button>

        <div className="about-page-hero-grid">
          <div className="about-page-copy">
            <p className="section-eyebrow"><Info size={14} /> {tr("About DnyanSetu", "डायनसेतू विषयी")}</p>
            <h1>{tr(
              "Everything a student needs to revise, in one place — put there by their own faculty.",
              "विद्यार्थ्याला उजळणीसाठी लागणारे सर्व काही एका ठिकाणी — त्यांच्याच प्राध्यापकांनी तिथे ठेवलेले.",
            )}</h1>
            <p>
              {tr(
                "DnyanSetu brings a college's study material and self-assessment into one place: subject notes uploaded by faculty, previous-year question papers, level-based practice tests, and the scholarship information students most often miss.",
                "डायनसेतू महाविद्यालयाचे अभ्यास साहित्य आणि स्वयं-मूल्यमापन एकाच ठिकाणी आणते: प्राध्यापकांनी अपलोड केलेल्या विषय नोट्स, मागील वर्षांचे प्रश्नपत्रिका, स्तरानुसार सराव चाचण्या, आणि विद्यार्थ्यांना बहुधा चुकणारी शिष्यवृत्तीची माहिती.",
              )}
            </p>
            <div className="about-page-pill-row">
              <span className="badge-pill">{tr("Subject notes", "विषय नोट्स")}</span>
              <span className="badge-pill">{tr("Practice tests", "सराव चाचण्या")}</span>
              <span className="badge-pill">{tr("Question papers", "प्रश्नपत्रिका")}</span>
            </div>
          </div>

          <div className="about-page-visual-card">
            <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&q=80&w=900" alt="Students and faculty using DnyanSetu together" />
            <div className="about-page-visual-caption">
              {tr(
                "Notes, papers and practice built around the SRTM University NEP 2020 syllabus.",
                "एस.आर.टी.एम. विद्यापीठाच्या एनईपी २०२० अभ्यासक्रमाभोवती तयार केलेल्या नोट्स, प्रश्नपत्रिका आणि सराव.",
              )}
            </div>
          </div>
        </div>
      </div>

      <section className="about-page-section">
        <div className="about-page-card-grid">
          <article className="about-page-card">
            <div className="about-page-icon"><GraduationCap size={18} /></div>
            <h3>{tr("For students", "विद्यार्थ्यांसाठी")}</h3>
            <p>{tr(
              "Download notes and past papers for your branch and semester, then test yourself with practice sets that get harder as you clear each level.",
              "तुमच्या शाखा आणि सत्रासाठी नोट्स व मागील प्रश्नपत्रिका डाउनलोड करा, नंतर प्रत्येक स्तर पार केल्यावर अधिक कठीण होणाऱ्या सराव संचांसह स्वतःची चाचणी घ्या.",
            )}</p>
          </article>
          <article className="about-page-card">
            <div className="about-page-icon"><Users size={18} /></div>
            <h3>{tr("For faculty", "प्राध्यापकांसाठी")}</h3>
            <p>{tr(
              "Share notes with your class in a few clicks — PDFs or photographs of handwritten pages — and withdraw anything you upload by mistake.",
              "काही क्लिकमध्ये तुमच्या वर्गासोबत नोट्स शेअर करा — पीडीएफ किंवा हाताने लिहिलेल्या पानांचे फोटो — आणि चुकून अपलोड केलेले काहीही मागे घ्या.",
            )}</p>
          </article>
          <article className="about-page-card">
            <div className="about-page-icon"><BarChart3 size={18} /></div>
            <h3>{tr("For institutions", "संस्थांसाठी")}</h3>
            <p>{tr(
              "See every student and faculty account in one directory, export the register to a spreadsheet, and control access when you need to.",
              "प्रत्येक विद्यार्थी आणि प्राध्यापक खाते एका निर्देशिकेत पहा, नोंदवही स्प्रेडशीटमध्ये निर्यात करा, आणि आवश्यकतेनुसार प्रवेश नियंत्रित करा.",
            )}</p>
          </article>
        </div>
      </section>

      <section className="about-page-section">
        <div className="about-page-flow-card">
          <div className="about-page-flow-head">
            <p className="section-eyebrow"><Compass size={14} /> {tr("How DnyanSetu works", "डायनसेतू कसे कार्य करते")}</p>
            <h2>{tr("From signing up to sitting the exam, in four steps.", "नोंदणीपासून परीक्षा देण्यापर्यंत, चार टप्प्यांत.")}</h2>
          </div>

          <div className="about-page-flow-steps">
            <div className="about-page-flow-step">
              <div className="about-page-flow-icon"><User size={18} /></div>
              <h3>{tr("1. Create your account", "१. तुमचे खाते तयार करा")}</h3>
              <p>{tr(
                "Sign up as a student or as a member of faculty. It takes an email address and a password — nothing else.",
                "विद्यार्थी किंवा प्राध्यापक म्हणून नोंदणी करा. यासाठी फक्त ईमेल पत्ता आणि पासवर्ड लागतो — आणखी काही नाही.",
              )}</p>
            </div>
            <div className="about-page-flow-arrow">→</div>
            <div className="about-page-flow-step">
              <div className="about-page-flow-icon"><BookOpen size={18} /></div>
              <h3>{tr("2. Open your subject", "२. तुमचा विषय उघडा")}</h3>
              <p>{tr(
                "Notes and question papers uploaded by your own teachers, filed by stream, semester and subject.",
                "तुमच्याच शिक्षकांनी अपलोड केलेल्या नोट्स आणि प्रश्नपत्रिका, शाखा, सत्र आणि विषयानुसार वर्गीकृत.",
              )}</p>
            </div>
            <div className="about-page-flow-arrow">→</div>
            <div className="about-page-flow-step">
              <div className="about-page-flow-icon"><Target size={18} /></div>
              <h3>{tr("3. Practise by level", "३. स्तरानुसार सराव करा")}</h3>
              <p>{tr(
                "Work through Beginner, Intermediate and Advanced sets of fifteen questions, then unlock the final exam.",
                "नवशिक्या, मध्यम आणि प्रगत अशा पंधरा प्रश्नांच्या संचांतून जा, नंतर अंतिम परीक्षा अनलॉक करा.",
              )}</p>
            </div>
            <div className="about-page-flow-arrow">→</div>
            <div className="about-page-flow-step">
              <div className="about-page-flow-icon"><CheckCircle2 size={18} /></div>
              <h3>{tr("4. Keep your record", "४. तुमची नोंद जपून ठेवा")}</h3>
              <p>{tr(
                "Every attempt is saved to your profile, so you can see how you did and retake anything as often as you like.",
                "प्रत्येक प्रयत्न तुमच्या प्रोफाइलमध्ये जतन केला जातो, त्यामुळे तुम्ही कसे केले हे पाहू शकता आणि हवे तितक्या वेळा पुन्हा देऊ शकता.",
              )}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="about-page-section">
        <div className="about-page-flow-card">
          <div className="about-page-flow-head">
            <p className="section-eyebrow"><MessageSquare size={14} /> {tr("Frequently asked questions", "वारंवार विचारले जाणारे प्रश्न")}</p>
            <h2>{tr("Everything students and faculty tend to ask.", "विद्यार्थी आणि प्राध्यापक सहसा विचारतात ते सर्व काही.")}</h2>
          </div>

          <div className="faq-list">
            <details className="faq-item">
              <summary>{tr("Is DnyanSetu free to use?", "डायनसेतू वापरण्यासाठी मोफत आहे का?")}</summary>
              <p>{tr(
                "Yes. It is free for students and faculty of the college. There is no payment step and no card is ever asked for.",
                "होय. महाविद्यालयाच्या विद्यार्थी आणि प्राध्यापकांसाठी हे मोफत आहे. कोणतीही पेमेंट पायरी नाही आणि कधीही कार्ड मागितले जात नाही.",
              )}</p>
            </details>
            <details className="faq-item">
              <summary>{tr("Who can use the platform?", "हे व्यासपीठ कोण वापरू शकते?")}</summary>
              <p>{tr(
                "Any student of the college can sign up and start straight away. Faculty accounts can additionally upload notes and question papers, and an administrator looks after accounts.",
                "महाविद्यालयातील कोणताही विद्यार्थी नोंदणी करून लगेच सुरुवात करू शकतो. प्राध्यापक खाती अतिरिक्त नोट्स आणि प्रश्नपत्रिका अपलोड करू शकतात, आणि प्रशासक खात्यांची देखभाल करतो.",
              )}</p>
            </details>
            <details className="faq-item">
              <summary>{tr("Where do the notes and question papers come from?", "नोट्स आणि प्रश्नपत्रिका कोठून येतात?")}</summary>
              <p>{tr(
                "Your own teachers upload them. Nothing here is scraped or bought in — a file appears in the library because a member of the faculty put it there, under their name.",
                "तुमचेच शिक्षक त्या अपलोड करतात. येथे काहीही परस्पर गोळा केलेले किंवा विकत घेतलेले नाही — एखादी फाईल ग्रंथालयात दिसते कारण एका प्राध्यापकाने ती त्यांच्या नावाने तिथे ठेवली आहे.",
              )}</p>
            </details>
            <details className="faq-item">
              <summary>{tr("How do the practice tests work?", "सराव चाचण्या कशा काम करतात?")}</summary>
              <p>{tr(
                "A practice set is fifteen questions and you pass at eight. The final exam is thirty questions and you pass at twelve. Every question is worth one mark, nothing is deducted for a wrong answer, and you can retake as often as you like — the questions are drawn fresh each time.",
                "सराव संचात पंधरा प्रश्न असतात आणि आठ गुणांवर तुम्ही उत्तीर्ण होता. अंतिम परीक्षेत तीस प्रश्न असतात आणि बारा गुणांवर उत्तीर्ण होता. प्रत्येक प्रश्नाला एक गुण असतो, चुकीच्या उत्तरासाठी काहीही वजा केले जात नाही, आणि तुम्ही हवे तितक्या वेळा पुन्हा देऊ शकता — दर वेळी प्रश्न नव्याने निवडले जातात.",
              )}</p>
            </details>
            <details className="faq-item">
              <summary>{tr("Which syllabus are the questions based on?", "प्रश्न कोणत्या अभ्यासक्रमावर आधारित आहेत?")}</summary>
              <p>{tr(
                "The SRTM University NEP 2020 syllabus, organised by year and branch across B.Sc., B.Sc. Computer Science, BCA and B.Com. A few subject banks are still being written, and any that is not ready yet says so on the card rather than showing you an empty test.",
                "एस.आर.टी.एम. विद्यापीठाचा एनईपी २०२० अभ्यासक्रम, बी.एस्सी., बी.एस्सी. कॉम्प्युटर सायन्स, बीसीए आणि बी.कॉम. मध्ये वर्ष व शाखेनुसार वर्गीकृत. काही विषय बँक अजून तयार होत आहेत, आणि जी तयार नाही ती रिकामी चाचणी दाखवण्याऐवजी कार्डवर तसे स्पष्ट सांगते.",
              )}</p>
            </details>
            <details className="faq-item">
              <summary>{tr("Is my work saved if I sign in somewhere else?", "मी दुसरीकडे साइन इन केल्यास माझे काम जतन राहते का?")}</summary>
              <p>{tr(
                "Yes. Attempts are stored against your account, not the device, so your record follows you to any browser you sign in from.",
                "होय. प्रयत्न तुमच्या खात्याविरुद्ध साठवले जातात, डिव्हाइसविरुद्ध नाही, त्यामुळे तुम्ही ज्या कोणत्याही ब्राउझरवरून साइन इन कराल तिथे तुमची नोंद येते.",
              )}</p>
            </details>
          </div>
        </div>
      </section>

      <section className="about-page-section about-page-cta">
        <h2>{tr("Everything for your semester, in one place.", "तुमच्या सत्रासाठी सर्व काही, एका ठिकाणी.")}</h2>
        <p>{tr(
          "Your teachers' notes, the college's past papers, and practice tests for your own syllabus — free, and open to every student here.",
          "तुमच्या शिक्षकांच्या नोट्स, महाविद्यालयाच्या मागील प्रश्नपत्रिका, आणि तुमच्याच अभ्यासक्रमासाठी सराव चाचण्या — मोफत, आणि येथील प्रत्येक विद्यार्थ्यासाठी खुल्या.",
        )}</p>
        <button className="btn btn-primary" type="button" onClick={onBack}>{tr("Return to landing page", "मुख्यपृष्ठावर परत जा")}</button>
      </section>
    </div>
  );
}

/* =============================== VIEW: Auth Screen ============================== */

/* New passwords: at least 8 characters with a letter and a number. Supabase
   enforces the same rule on the server; this just says it first. Existing
   passwords keep working. */
function passwordProblem(pw = "") {
  if (pw.length < 8) return "Password must be at least 8 characters long.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Password must include at least one letter and one number.";
  if (/^(password|12345678|qwerty|dnyansetu)/i.test(pw)) return "That password is too easy to guess. Please choose another.";
  return "";
}

/* The official Google "G", drawn inline so the button needs no image request. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/* Links in the terms line open in a new tab, so a half-filled sign-up form is
   never lost by reading them. */
function TermsLinks() {
  return (
    <>
      I agree to the{" "}
      <a href="/terms" target="_blank" rel="noreferrer">Terms and Conditions</a>
      {" "}(including the{" "}
      <a href="/terms#raktsetu" target="_blank" rel="noreferrer">RaktSetu terms</a>)
      {" "}and the{" "}
      <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
    </>
  );
}

/* Which login tab each kind of account belongs to. An email is one account
   with one role, so signing in from another role's tab is refused with a
   pointer to the right place. Returns "" when the tab and account match. */
const ROLE_LOGIN_NAMES = {
  student: { what: "a student account", where: "the Student login" },
  faculty: { what: "a faculty account", where: "Staff Login → Faculty" },
  staff: { what: "a staff account", where: "Staff Login → Staff" },
  admin: { what: "the administrator account", where: "Staff Login → Admin" },
  scholarship: { what: "the scholarship admin account", where: "Staff Login → Admin → Scholarship" },
};
function roleMismatchMessage(tabRole, accountRole) {
  if (!tabRole || !accountRole || tabRole === accountRole) return "";
  const account = ROLE_LOGIN_NAMES[accountRole];
  if (!account) return "";
  const tabWhat = ROLE_LOGIN_NAMES[tabRole]?.what.replace(/^(a|the) /, "") || tabRole;
  return `This email is registered as ${account.what}, so it cannot sign in as ${tabWhat}. Please sign in from ${account.where}.`;
}

function AuthScreen({ mode, setMode, onSubmit, notice = "", onClearNotice, goLanding, roleScope = "student", next = "", demoMode = false }) {
  const { signInWithGoogle, resetPassword, updatePassword, recovery } = useAuth();
  const isStaffScope = roleScope === "staff";
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordDone, setNewPasswordDone] = useState(false);
  const [selectedRole, setSelectedRole] = useState(isStaffScope ? "faculty" : "student");
  /* Picking another tab (Log in / Sign up, Faculty / Staff / Admin) closes
     the banner about the previous attempt, which otherwise sat over the form. */
  const firstPick = useRef(true);
  const clearMessages = () => {
    onClearNotice?.();
    /* The form's own error belonged to the other tab too. */
    setError("");
    setSuccessMessage("");
  };
  useEffect(() => {
    if (firstPick.current) { firstPick.current = false; return; }
    clearMessages();
  }, [selectedRole]); // eslint-disable-line react-hooks/exhaustive-deps
  /* Switching between Student login and Staff Login keeps this screen
     mounted, so the picked role has to follow the scope — otherwise the
     Staff page could still sign in as "student". */
  useEffect(() => {
    setSelectedRole((role) => {
      if (!isStaffScope) return "student";
      return role === "student" ? "faculty" : role;
    });
  }, [isStaffScope]);
  /* The role actually sent with a sign-in: the student page only ever signs in
     students, the Staff page never does. */
  const loginRole = !isStaffScope ? "student" : (selectedRole === "student" ? "faculty" : selectedRole);
  const roleLabel = selectedRole === "scholarship" ? "SCHOLARSHIP ADMIN" : selectedRole.toUpperCase();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  /* The scholarship admin's and the main admin's email/password change
     links both go to the college inbox (smuiqac@gmail.com). */
  const [scholarshipChangeBusy, setScholarshipChangeBusy] = useState(false);
  const requestScholarshipChange = async (target = "scholarship") => {
    setError("");
    setSuccessMessage("");
    setScholarshipChangeBusy(true);
    try {
      const response = await fetch("/api/scholarship-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", target }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not send the link.");
      const who = target === "admin" ? "main admin" : "scholarship admin";
      setSuccessMessage(`A link to change the ${who} email and password was sent to ${data.sentTo || ADMIN_EMAIL}. It works once, for 1 hour.`);
    } catch (err) {
      setError(err.message || "Could not send the link.");
    } finally {
      setScholarshipChangeBusy(false);
    }
  };
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSent, setResetSent] = useState(false);

  /* Accounts are keyed on the email address alone. Phone sign-in was removed,
     so there is nothing to disambiguate here beyond trimming and casing. */
  const normalizeEmail = (value) => (value || "").trim().toLowerCase();
  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    if (submitting) return;

    if (mode === "signup") {
      if (!termsAccepted) {
        setError("Please tick the box to agree to the Terms and Conditions and Privacy Policy.");
        return;
      }
      const needsName = selectedRole !== "admin";
      if ((needsName && !name.trim()) || !email.trim() || !password || !confirmPassword) {
        setError(needsName
          ? "Please fill in your name, email address, password, and confirm password."
          : "Please fill in your email address, password, and confirm password.");
        return;
      }
      const weak = passwordProblem(password);
      if (weak) {
        setError(weak);
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter them.");
        return;
      }
      const normalizedEmail = normalizeEmail(email);
      if (!isValidEmail(normalizedEmail)) {
        setError("Please enter a valid email address.");
        return;
      }
      if (!isGmail(normalizedEmail)) {
        setError(GMAIL_ONLY_MESSAGE);
        return;
      }
      setSubmitting(true);
      try {
        const result = await onSubmit({
          mode: "signup",
          role: selectedRole,
          name: name.trim(),
          email: normalizedEmail,
          password,
        });
        if (result?.success) {
          setSuccessMessage(result.message || "Sign up successful! Please sign in.");
          setPassword("");
          setConfirmPassword("");
        } else {
          setError(result?.message || "Unable to create account right now.");
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError("Please enter your registered email address and password.");
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!isGmail(normalizedEmail)) {
      setError(GMAIL_ONLY_MESSAGE);
      return;
    }
    /* No fixed-address check here any more: the admin's email can be changed
       (migration 0017). A non-admin account is turned away right after
       sign-in by the role check, with a clear message. */
    setSubmitting(true);
    try {
      const result = await onSubmit({
        mode: "login",
        role: loginRole,
        name: name.trim() || normalizedEmail.split("@")[0] || `${selectedRole} user`,
        email: normalizedEmail,
        password,
      });
      if (!result?.success) {
        setError(result?.message || "No matching account found. Please sign up first.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    if (mode === "signup" && !termsAccepted) {
      setError("Please tick the box to agree to the Terms and Conditions and Privacy Policy.");
      return;
    }
    if (demoMode) {
      setError("Google sign-in needs the Supabase keys in .env.local. See SUPABASE-SETUP.md.");
      return;
    }
    setGoogleBusy(true);
    const result = await signInWithGoogle({
      intent: mode === "signup" ? "signup" : "login",
      role: mode === "signup"
        ? (["faculty", "staff", "admin", "scholarship"].includes(selectedRole) ? selectedRole : "student")
        : loginRole,
      termsAccepted: mode === "signup" && termsAccepted,
      next,
    });
    /* On success the browser is already leaving for Google. */
    if (!result.success) {
      setGoogleBusy(false);
      setError(result.message || "Could not start Google sign-in.");
    }
  };

  const handleNewPassword = async (e) => {
    e.preventDefault();
    setError("");
    const weak = passwordProblem(newPassword);
    if (weak) {
      setError(weak);
      return;
    }
    setSubmitting(true);
    try {
      const result = await updatePassword(newPassword);
      if (result.success) setNewPasswordDone(true);
      else setError(result.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* Works the same way for a student, faculty or admin account — Supabase
     Auth does not care which, so there is nothing role-specific to ask here. */
  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetError("");
    if (resetSubmitting) return;

    const normalizedEmail = normalizeEmail(resetEmail);
    if (!isValidEmail(normalizedEmail)) {
      setResetError("Please enter a valid email address.");
      return;
    }
    if (!isGmail(normalizedEmail)) {
      setResetError(GMAIL_ONLY_MESSAGE);
      return;
    }
    setResetSubmitting(true);
    try {
      const result = await resetPassword({ email: normalizedEmail });
      if (result?.success) {
        setResetSent(true);
      } else {
        setResetError(result?.message || "Could not send the reset email right now.");
      }
    } finally {
      setResetSubmitting(false);
    }
  };

  const closeForgotMode = () => {
    setForgotMode(false);
    setResetError("");
    setResetSent(false);
    setResetEmail("");
  };

  return (
    <div className="auth-screen">
      <div className="auth-brand-panel">
        <div onClick={goLanding} style={{ cursor: "pointer" }}>
          <InstitutionLockup size={64} tone="dark" className="auth-brand-institution" />
        </div>
      </div>

      <div className="auth-form-panel">
        <button type="button" className="auth-back-link" onClick={goLanding}>
          <ArrowLeft size={15} /> Back
        </button>
        {recovery ? (
          <>
            <div className="auth-heading">
              <h2 className="auth-title">Choose a new password</h2>
              <p className="auth-sub">You followed a password-reset link. Set a new password for your account.</p>
            </div>
            {error && <div className="form-error">{error}</div>}
            {newPasswordDone ? (
              <div className="form-success">
                <CheckCircle2 size={15} /> <span>Password updated. You are signed in.</span>
              </div>
            ) : (
              <form onSubmit={handleNewPassword}>
                <Field label="New password" icon={Lock} type="password" autoComplete="new-password" placeholder="8+ characters, a letter and a number" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} disabled={submitting}>
                  {submitting ? <><Loader2 size={16} className="spin" /> Saving…</> : <>Save new password <ArrowRight size={16} /></>}
                </button>
              </form>
            )}
            {newPasswordDone && (
              <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={() => window.location.assign(next || "/")}>
                Continue
              </button>
            )}
          </>
        ) : forgotMode ? (
          <>
            <div className="auth-heading">
              <h2 className="auth-title">Reset your password</h2>
              <p className="auth-sub">
                Works for student, faculty and admin accounts alike — enter the email you signed
                up with and we will send a reset link.
              </p>
            </div>

            {resetError && <div className="form-error">{resetError}</div>}

            {resetSent ? (
              <div className="form-success">
                <CheckCircle2 size={15} />
                <span>If an account exists for <strong>{normalizeEmail(resetEmail)}</strong>, a reset link is on its way. Check your inbox (and spam folder).</span>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit}>
                <Field label="Registered Email" icon={Mail} type="email" autoComplete="off" placeholder="yourname@gmail.com" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} />
                <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} disabled={resetSubmitting}>
                  {resetSubmitting ? (
                    <><Loader2 size={16} className="spin" /> Sending reset link…</>
                  ) : (
                    <>Send reset link <ArrowRight size={16} /></>
                  )}
                </button>
              </form>
            )}

            <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={closeForgotMode}>
              Back to login
            </button>
          </>
        ) : (
          <>
            <div className="auth-tabs">
              <button className={`auth-tab ${mode === "login" ? "auth-tab-active" : ""}`} onClick={() => { clearMessages(); setMode("login"); }}>Log in</button>
              <button className={`auth-tab ${mode === "signup" ? "auth-tab-active" : ""}`} onClick={() => { clearMessages(); setMode("signup"); if (selectedRole === "admin") setSelectedRole(isStaffScope ? "faculty" : "student"); }}>Sign up</button>
            </div>

            <div className="auth-heading">
              {/* On this page the app's notice sits in the form, not floating over it. */}
              {notice && (
                <div className="auth-notice" role="status">
                  <AlertTriangle size={15} />
                  <span>{notice}</span>
                  <button type="button" onClick={onClearNotice} aria-label="Dismiss"><X size={14} /></button>
                </div>
              )}
              <h2 className="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
              <p className="auth-sub">
                {mode === "login"
                  ? "Sign in with your registered email address."
                  : "Register with your name, email address, and password to begin."}
              </p>
              {next.startsWith("/raktsetu") && (
                <p className="auth-host-note">Sign in to continue to <strong>RaktSetu</strong>.</p>
              )}
            </div>

            <div className="role-selector-wrap">
              {isStaffScope ? (
                <>
                  <div className="role-divider"><span>Staff sign-in</span></div>
                  <div className="role-selector-staff">
                    <button type="button" className={`role-tab ${selectedRole === "faculty" ? "role-tab-active" : ""}`} onClick={() => setSelectedRole("faculty")}>
                      <NotebookPen size={16} /> Faculty
                    </button>
                    <button type="button" className={`role-tab ${selectedRole === "staff" ? "role-tab-active" : ""}`} onClick={() => setSelectedRole("staff")}>
                      <Briefcase size={16} /> Staff
                    </button>
                    {/* Admin: the main administrator (one fixed account, log in only)
                        and the scholarship admin (any email; signs up, approved once). */}
                    <button type="button" className={`role-tab ${["admin", "scholarship"].includes(selectedRole) ? "role-tab-active" : ""}`} onClick={() => setSelectedRole(mode === "login" ? "admin" : "scholarship")}>
                      <Shield size={16} /> Admin
                    </button>
                  </div>
                  {["admin", "scholarship"].includes(selectedRole) && (
                    <div className="admin-kind" role="group" aria-label="Which admin">
                      {mode === "login" && (
                        <button type="button" className={selectedRole === "admin" ? "is-on" : ""} onClick={() => setSelectedRole("admin")}>
                          <Shield size={14} /> Main admin
                        </button>
                      )}
                      <button type="button" className={selectedRole === "scholarship" ? "is-on" : ""} onClick={() => setSelectedRole("scholarship")}>
                        <Coins size={14} /> Scholarship admin
                      </button>
                    </div>
                  )}
                  {mode === "signup" && selectedRole !== "scholarship" && (
                    <p className="auth-staff-note">
                      Faculty and staff accounts are checked by the college administrator. After you
                      sign up and log in, upload a photo of your college ID card to get approved.
                    </p>
                  )}
                </>
              ) : (
                <div className="role-current-chip">
                  <GraduationCap size={16} /> Student {mode === "login" ? "sign-in" : "sign-up"}
                </div>
              )}
            </div>

            {error && <div className="form-error">{error}</div>}
            {successMessage && <div className="form-success"><CheckCircle2 size={15} /> <span>{successMessage}</span></div>}

            <form onSubmit={handleSubmit}>
              {mode === "signup" && selectedRole !== "admin" && (
                <Field label="Full Name" icon={User} type="text" placeholder="Enter your full name" value={name} onChange={(e) => setName(e.target.value)} />
              )}
              <Field label={mode === "signup" ? "Email" : "Registered Email"} icon={Mail} type="email" autoComplete="off" placeholder="yourname@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Field label="Password" icon={Lock} type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? "8+ characters, a letter and a number" : "••••••••"} value={password} onChange={(e) => setPassword(e.target.value)} />
              {mode === "signup" && (
                <Field label="Confirm Password" icon={Lock} type={showPassword ? "text" : "password"} placeholder="Re-enter password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              )}

              {mode === "login" && (
                <button
                  type="button"
                  className="auth-forgot-link"
                  onClick={["scholarship", "admin"].includes(selectedRole)
                    ? () => requestScholarshipChange(selectedRole)
                    : () => { setForgotMode(true); setResetEmail(email); }}
                  disabled={scholarshipChangeBusy}
                >
                  {["scholarship", "admin"].includes(selectedRole) ? "Forgot or change email / password?" : "Forgot password?"}
                </button>
              )}

              <div style={{ marginTop: 12, marginBottom: 6, display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  id="show-password-toggle"
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                />
                <label htmlFor="show-password-toggle" style={{ cursor: "pointer", userSelect: "none" }}>
                  Show password
                </label>
              </div>

              {/* Required before either sign-up button works. Not shown on the
                  login tab: an account that signs in with Google without having
                  accepted gets a one-time terms screen instead. */}
              {mode === "signup" && (
                <label className="auth-terms-check" style={{ marginTop: 14 }}>
                  <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} required />
                  <span><TermsLinks /></span>
                </label>
              )}

              <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} disabled={submitting || (mode === "signup" && !termsAccepted)}>
                {submitting ? (
                  <><Loader2 size={16} className="spin" /> {mode === "login" ? "Signing in…" : "Creating account…"}</>
                ) : (
                  <>{mode === "login" ? `Log in as ${roleLabel}` : `Register as ${roleLabel}`} <ArrowRight size={16} /></>
                )}
              </button>

              {(selectedRole !== "admin" || mode === "login") && (
                <>
                  <div className="auth-or"><span>or</span></div>
                  <button
                    type="button"
                    className="btn btn-google btn-block btn-lg"
                    onClick={handleGoogle}
                    disabled={googleBusy || (mode === "signup" && !termsAccepted)}
                  >
                    {googleBusy ? <Loader2 size={16} className="spin" /> : <GoogleMark />}
                    {mode === "signup" ? "Sign up with Google" : "Continue with Google"}
                  </button>
                </>
              )}

              {mode === "signup" ? (
                <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={() => setMode("login")}>
                  Already registered? Go to login
                </button>
              ) : (
                <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={() => setMode("signup")}>
                  New here? Create an account
                </button>
              )}
            </form>
          </>
        )}

      </div>
    </div>
  );
}

/* Shown once to anyone signed in who has not accepted the current terms —
   typically a Google sign-in from /login, or an account moved over from
   Firebase. Nothing else opens until they accept or sign out. */
/* ---------------------- College YouTube channel (students) --------------------- */

const YT_CHANNEL = {
  name: "Oruim_tech",
  handle: "@oruimtech",
  url: "https://www.youtube.com/@oruimtech",
  /* Opens YouTube's own "Subscribe?" confirmation straight away. */
  subscribeUrl: "https://www.youtube.com/@oruimtech?sub_confirmation=1",
  avatar: "/yt-channel.jpg",
};

const IG_CHANNEL = {
  handle: "@oruim.tech",
  url: "https://www.instagram.com/oruim.tech",
};

function IgLogo({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
    </svg>
  );
}

/* Student pages that wait until the channel step is done. */
const YT_GATED_VIEWS = new Set(["profile", "student-setup", "notes", "pyq", "quiz"]);

/* YouTube does not tell other websites who subscribed, so the step is
   recorded once the student has opened the channel and come back. Stored in
   the profile (details.ytSubscribedAt) so it is asked once per account. */
function needsYtStep(u, demoMode = false) {
  return Boolean(u && !demoMode && u.role === "student" && u.termsAcceptedAt && !u.ytSubscribedAt);
}

function YtLogo({ size = 20 }) {
  return (
    <svg width={size} height={Math.round(size * 0.7)} viewBox="0 0 28 20" aria-hidden="true">
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11.2 5.7v8.6L18.6 10z" fill="#fff" />
    </svg>
  );
}

function YtChannelCard() {
  return (
    <section className="profile-card yt-card">
      <img className="yt-card-avatar" src={YT_CHANNEL.avatar} alt="" width="56" height="56" />
      <div className="yt-card-copy">
        <span className="profile-section-kicker"><YtLogo size={16} /> FOLLOW OUR YOUTUBE CHANNEL</span>
        <h2>{YT_CHANNEL.name}</h2>
        <p>Tech videos, tips and DnyanSetu updates. Subscribe on YouTube and follow us on Instagram.</p>
      </div>
      <a className="yt-subscribe-btn" href={YT_CHANNEL.subscribeUrl} target="_blank" rel="noreferrer">
        <YtLogo size={18} /> Subscribe
      </a>
      <a className="yt-subscribe-btn ig-follow-btn" href={IG_CHANNEL.url} target="_blank" rel="noreferrer">
        <IgLogo size={18} /> Follow on Instagram
      </a>
    </section>
  );
}

function YtSubscribeScreen({ user, onDone, onSignOut }) {
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const leftAt = useRef(0);
  const doneRef = useRef(false);

  const finish = useCallback(async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setBusy(true);
    await onDone();
  }, [onDone]);

  /* Coming back from YouTube (the app on a phone, a new tab on a computer)
     carries on by itself. */
  useEffect(() => {
    if (!opened) return undefined;
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - leftAt.current > 2500) finish();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [opened, finish]);

  const openChannel = () => {
    leftAt.current = Date.now();
    setOpened(true);
  };

  return (
    <div className="auth-screen">
      <div className="auth-brand-panel">
        <InstitutionLockup size={64} tone="dark" className="auth-brand-institution" />
      </div>
      <div className="auth-form-panel">
        <div className="yt-gate">
          <p className="yt-gate-step">One last step</p>
          <img className="yt-gate-avatar" src={YT_CHANNEL.avatar} alt="" width="96" height="96" />
          <h2 className="auth-title">Subscribe to {YT_CHANNEL.name}</h2>
          <p className="auth-sub">
            Hi {(user.name || "Student").split(" ")[0]}, subscribe to our YouTube channel and follow us on Instagram to open your
            DnyanSetu profile. Tap the buttons, press <strong>Subscribe</strong> on YouTube and <strong>Follow</strong> on Instagram, then come back here.
          </p>
          <a
            className="yt-subscribe-btn yt-subscribe-btn-lg"
            href={YT_CHANNEL.subscribeUrl}
            target="_blank"
            rel="noreferrer"
            onClick={openChannel}
          >
            <YtLogo size={22} /> Subscribe on YouTube
          </a>
          <p className="yt-gate-handle">{YT_CHANNEL.handle} · youtube.com</p>
          <a
            className="yt-subscribe-btn yt-subscribe-btn-lg ig-follow-btn"
            href={IG_CHANNEL.url}
            target="_blank"
            rel="noreferrer"
            onClick={openChannel}
          >
            <IgLogo size={22} /> Follow on Instagram
          </a>
          <p className="yt-gate-handle">{IG_CHANNEL.handle} · instagram.com</p>
          {opened && (
            <button type="button" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 14 }} onClick={finish} disabled={busy}>
              {busy ? <><Loader2 size={16} className="spin" /> Opening your profile…</> : <>I&apos;ve subscribed — open my profile <ArrowRight size={16} /></>}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={onSignOut}>
            Sign out instead
          </button>
        </div>
      </div>
    </div>
  );
}

function AcceptTermsScreen({ user, onAccept, onSignOut }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!checked || busy) return;
    setBusy(true);
    setError("");
    const result = await onAccept();
    if (!result?.success) {
      setError(result?.message || "Could not save that. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-brand-panel">
        <InstitutionLockup size={64} tone="dark" className="auth-brand-institution" />
      </div>
      <div className="auth-form-panel">
        <div className="auth-heading">
          <h2 className="auth-title">Accept terms to continue</h2>
          <p className="auth-sub">
            Signed in as <strong>{user.email}</strong>. Before you continue, please read and accept
            DnyanSetu&apos;s Terms and Conditions and Privacy Policy.
          </p>
        </div>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={submit}>
          <label className="auth-terms-check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} required />
            <span><TermsLinks /></span>
          </label>
          <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} disabled={!checked || busy}>
            {busy ? <><Loader2 size={16} className="spin" /> Saving…</> : <>Accept and continue <ArrowRight size={16} /></>}
          </button>
          <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={onSignOut}>
            Sign out instead
          </button>
        </form>
      </div>
    </div>
  );
}

/* A new faculty/staff account waits here until the administrator approves it.
   Sending an ID-card photo is how they prove they work at the college. */
function PendingApprovalScreen({ user, onRefresh, onSignOut }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const inputRef = useRef(null);

  const roleLabel = user.role === "staff" ? "Staff" : user.role === "scholarship" ? "Scholarship admin" : "Faculty";
  const rejected = user.approvalStatus === "rejected";
  const hasProof = Boolean(user.idProofUrl);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  /* Picks up the decision on its own while the page is left open. */
  useEffect(() => {
    const timer = setInterval(() => { onRefresh().catch(() => {}); }, 30000);
    return () => clearInterval(timer);
  }, [onRefresh]);

  const pick = async (event) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    setError("");
    try {
      warmUpload("dnyansetu/id-proofs");
      const small = await shrinkPhoto(chosen);
      if (preview) URL.revokeObjectURL(preview);
      setFile(small);
      setPreview(URL.createObjectURL(small));
    } catch (err) {
      setError(err.message);
    }
  };

  const send = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadFile(file, { folder: "dnyansetu/id-proofs" });
      await submitIdProof(uploaded.url);
      setSent(true);
      setFile(null);
      await onRefresh();
    } catch (err) {
      setError(err.message || "Could not send your ID card. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setChecking(true);
    try { await onRefresh(); } finally { setChecking(false); }
  };

  return (
    <div className="auth-screen">
      <div className="auth-brand-panel">
        <InstitutionLockup size={64} tone="dark" className="auth-brand-institution" />
      </div>
      <div className="auth-form-panel">
        <div className="auth-heading">
          <span className={`pending-status ${rejected ? "pending-status--rejected" : ""}`}>
            <Clock size={14} /> {rejected ? "Not approved yet" : "Waiting for approval"}
          </span>
          <h2 className="auth-title">{roleLabel} account under review</h2>
          <p className="auth-sub">
            Signed in as <strong>{user.email}</strong>. The college administrator checks every
            {user.role === "staff" ? " staff" : user.role === "scholarship" ? " scholarship admin" : " faculty"} account before it opens. Upload a clear photo
            of your college ID card (or appointment letter) to help them approve you quickly.
          </p>
        </div>

        {rejected && user.idProofNote && (
          <div className="form-error"><strong>Administrator&apos;s note:</strong> {user.idProofNote}</div>
        )}
        {(hasProof || sent) && !file && !rejected && (
          <div className="form-success">
            <CheckCircle2 size={15} />
            <span>Your ID card has been sent. You will get in as soon as the administrator approves it.</span>
          </div>
        )}
        {error && <div className="form-error">{error}</div>}

        <div className="pending-upload">
          <button type="button" className="pending-drop" onClick={() => inputRef.current?.click()} disabled={busy}>
            {preview || user.idProofUrl ? (
              <img src={preview || user.idProofUrl} alt="Your college ID card" />
            ) : (
              <span className="pending-drop-empty">
                <IdCard size={30} />
                <strong>Add photo of your college ID card</strong>
                <small>JPG, PNG or WebP · shrunk to 300 KB automatically</small>
              </span>
            )}
          </button>
          <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" hidden onChange={pick} />
          {(preview || user.idProofUrl) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => inputRef.current?.click()} disabled={busy}>
              <ImagePlus size={15} /> Choose a different photo
            </button>
          )}
        </div>

        {file && (
          <button type="button" className="btn btn-primary btn-block btn-lg" onClick={send} disabled={busy}>
            {busy ? <><Loader2 size={16} className="spin" /> Sending…</> : <>Send for approval <ArrowRight size={16} /></>}
          </button>
        )}

        <button type="button" className="btn btn-outline btn-block" style={{ marginTop: 10 }} onClick={check} disabled={checking}>
          {checking ? <><Loader2 size={15} className="spin" /> Checking…</> : <><RefreshCw size={15} /> Check approval status</>}
        </button>
        <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 6 }} onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}

/* =============================== VIEW: Faculty Setup ============================== */

/* Asked once after a student signs in: the same details as Edit Profile, plus
   gender (which also picks the profile avatar). */
function StudentProfileSetup({ profile, onComplete, onHome, onSignOut }) {
  const [form, setForm] = useState({
    name: profile.name || "",
    gender: profile.gender || "",
    studentIdNum: profile.studentIdNum || "",
    stream: profile.stream || "",
    branch: profile.branch || "",
    gradYear: profile.gradYear || "",
    college: profile.college || INSTITUTION.short,
    scholarshipCategory: profile.scholarshipCategory || "",
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="wizard-screen">
      <div className="card wizard-card">
        <h2 className="wizard-title"><GraduationCap size={24} /> Complete your profile</h2>
        <p className="wizard-sub">A few details for your student profile. Your stream decides which subject-wise notes you see. You can change these later in Edit Profile.</p>
        <form onSubmit={(e) => { e.preventDefault(); onComplete({ ...form, degree: streamDegree(form.stream, profile.degree) }); }}>
          <div className="two-col">
            <Field label="Full Name" icon={User} value={form.name} onChange={set("name")} required />
            <SelectField label="Gender" value={form.gender} onChange={set("gender")} options={GENDER_OPTIONS} required />
          </div>
          <div className="two-col">
            <SelectField label="Your stream" icon={GraduationCap} value={form.stream} onChange={set("stream")} options={STREAM_OPTIONS} required />
            <Field label="Branch / Main subject" icon={Code2} value={form.branch} onChange={set("branch")} placeholder="e.g. Physics" required />
          </div>
          <div className="two-col">
            <Field label="Student ID / Roll Number (optional)" icon={FileText} value={form.studentIdNum} onChange={set("studentIdNum")} />
            <Field label="Graduation Year" icon={CalendarDays} value={form.gradYear} onChange={set("gradYear")} placeholder="e.g. 2027" inputMode="numeric" maxLength={4} />
          </div>
          <Field label="College" icon={GraduationCap} value={form.college} onChange={set("college")} />
          <SelectField label="Scholarship category" icon={Coins} value={form.scholarshipCategory} onChange={set("scholarshipCategory")} options={CATEGORY_OPTIONS} />
          <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 20 }}>
            Open My Profile <ArrowRight size={16} />
          </button>
        </form>
        <div className="wizard-exit">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}><Home size={15} /> DnyanSetu home</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}><LogOut size={15} /> Sign out</button>
        </div>
      </div>
    </div>
  );
}

function FacultyProfileSetup({ profile, onComplete, onHome, onSignOut }) {
  const isStaff = profile.role === "staff";
  const [form, setForm] = useState({
    name: profile.name || "",
    gender: profile.gender || "",
    designation: profile.designation || (isStaff ? "Clerk" : "Assistant Professor"),
    department: profile.department || "",
    qualification: profile.qualification || "",
    specialization: profile.specialization || "",
    orcid: profile.orcid || "",
    googleScholar: profile.googleScholar || "",
    linkedin: profile.linkedin || "",
    college: profile.college || (isStaff ? INSTITUTION.short : "Department of Physics"),
    university: profile.university || "SRTM University, Nanded",
    city: profile.city || "Udgir"
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onComplete(form);
  };

  return (
    <div className="wizard-screen">
      <div className="card wizard-card">
        <h2 className="wizard-title">
          {isStaff ? <><Briefcase size={24} /> Complete Staff Profile</> : <><NotebookPen size={24} /> Complete Faculty Profile</>}
        </h2>
        <p className="wizard-sub">{isStaff ? "Add your post, section and qualification" : "Add your department, qualification and research links"}</p>

        <form onSubmit={handleSubmit}>
          <div className="two-col">
            <Field label="Full Name" icon={User} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <SelectField label="Gender" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} options={GENDER_OPTIONS} required />
          </div>
          <div className="two-col">
            <SelectField label="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} options={isStaff ? STAFF_DESIGNATIONS : FACULTY_DESIGNATIONS} />
            <Field label={isStaff ? "Section / Office" : "Department"} icon={GraduationCap} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder={isStaff ? "e.g. Administration" : "e.g. Department of Physics"} required />
          </div>
          <Field label={isStaff ? "Highest Qualification" : "Qualifications"} icon={Award} value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder={isStaff ? "e.g. B.Com" : "e.g. M.Sc., Ph.D. (Physics)"} required />
          <Field label={isStaff ? "Responsibilities (optional)" : "Specializations"} icon={Sparkles} value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder={isStaff ? "e.g. Admissions, fee records" : "e.g. Electromagnetism, Quantum Mechanics"} required={!isStaff} />

          {isStaff ? (
            <Field label="LinkedIn Profile URL (optional)" icon={Linkedin} value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} />
          ) : (
            <>
              <div className="two-col">
                <Field label="LinkedIn Profile URL (optional)" icon={Linkedin} value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} />
                <Field label="ORCID iD (optional)" icon={ExternalLink} value={form.orcid} onChange={(e) => setForm({ ...form, orcid: e.target.value })} />
              </div>
              <Field label="Google Scholar Link (optional)" icon={ExternalLink} value={form.googleScholar} onChange={(e) => setForm({ ...form, googleScholar: e.target.value })} />
            </>
          )}
          <SelectField label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} options={["Udgir", "Latur", "Parbhani", "Hingoli", "Nanded"]} />

          <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 20 }}>
            {isStaff ? "Open My Profile" : "Enter Faculty Studio"} <ArrowRight size={16} />
          </button>
        </form>
        {/* Never a dead end: this page has no header, so it carries its own way out. */}
        <div className="wizard-exit">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}><Home size={15} /> DnyanSetu home</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}><LogOut size={15} /> Sign out</button>
        </div>
      </div>
    </div>
  );
}


/* =============================== VIEW: Question Papers ============================== */

/* Stream -> subject -> paper. Kept as one page with three stages so the flow
   reads the same on a phone as on a desktop. */
function PyqPage({ onBack }) {
  return (
    <main className="resource-page pyq-page">
      <div className="resource-head">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </button>
        <PageHero
          icon={ScrollText}
          eyebrow="Previous Year Questions"
          title="Previous year"
          highlight="question papers"
          sub="Every course, year and semester from the college archive, plus papers shared by our faculty."
        />
      </div>

      <a
        className="pyq-official"
        href={PYQ_OFFICIAL_URL}
        target="_blank"
        rel="noreferrer noopener"
      >
        <span className="pyq-official-icon"><ScrollText size={26} /></span>
        <span className="pyq-official-copy">
          <strong>Open the college question paper archive</strong>
          <small>
            B.A., B.Com., B.Sc., M.A., M.Sc. and M.Com. — every semester, on the official
            {" "}{INSTITUTION.short} website.
          </small>
          <span className="pyq-official-host">shivajicollegeudgir.in</span>
        </span>
        <ExternalLink size={18} className="pyq-official-arrow" />
      </a>

      <FacultyPapers />
    </main>
  );
}

/* Papers uploaded by the college's own faculty, by branch, newest year first. */
function FacultyPapers() {
  const [papers, setPapers] = useState(null);
  const [stream, setStream] = useState("all");
  useEffect(() => {
    let alive = true;
    fetchPapers().then((rows) => { if (alive) setPapers(rows); }).catch(() => { if (alive) setPapers([]); });
    return () => { alive = false; };
  }, []);
  useLiveRefresh(() => fetchPapers().then((rows) => setPapers(sameOr(rows))));
  if (!papers || papers.length === 0) return null;

  const streamsWithPapers = NOTE_STREAMS.filter((st) => papers.some((pp) => pp.streamId === st.id));
  const shown = stream === "all" ? papers : papers.filter((pp) => pp.streamId === stream);
  return (
    <section className="pyq-faculty">
      <div className="pyq-faculty-head">
        <h2><ScrollText size={20} /> Uploaded by our faculty</h2>
        <p>Papers shared by teachers of the college. Tap one to download.</p>
      </div>
      <div className="pyq-chips" role="tablist" aria-label="Branch">
        <button type="button" role="tab" aria-selected={stream === "all"} className={stream === "all" ? "is-active" : ""} onClick={() => setStream("all")}>All ({papers.length})</button>
        {streamsWithPapers.map((st) => (
          <button key={st.id} type="button" role="tab" aria-selected={stream === st.id} className={stream === st.id ? "is-active" : ""} onClick={() => setStream(st.id)}>
            {st.name} ({papers.filter((pp) => pp.streamId === st.id).length})
          </button>
        ))}
      </div>
      <ul className="pyq-list">
        {shown.map((pp) => (
          <li key={pp.id} className="pyq-item">
            <span className="pyq-item-year"><strong>{pp.year}</strong><small>{pp.session}</small></span>
            <span className="pyq-item-body">
              <strong>{pp.subject}</strong>
              <small>
                {NOTE_STREAMS.find((st) => st.id === pp.streamId)?.name || pp.streamId}
                {pp.semester && <> · {pp.semester}</>}
                {pp.author && <> · {pp.author}</>}
              </small>
            </span>
            <span className="pyq-item-files">
              {pp.files.map((file, i) => (
                <a key={file.publicId || file.url} href={downloadUrl(file)} target="_blank" rel="noreferrer" className="pyq-dl" title={file.name}>
                  <Download size={15} /> {pp.files.length > 1 ? `Part ${i + 1}` : "Download"}
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* =============================== VIEW: Scholarships ============================== */

function ScholarshipsPage({ onBack, onRegisterBack, profile }) {
  const { lang } = useLang();
  const tr = makeTr(lang);
  const [categoryId, setCategoryId] = useState(null);
  const [openDocs, setOpenDocs] = useState(null);
  const [showAllDocs, setShowAllDocs] = useState(false);

  /* The administrator's current list; the built-in copy shows until it loads
     (and stays if the database cannot be reached). */
  const [schemes, setSchemes] = useState(cachedSchemes);
  useEffect(() => {
    let alive = true;
    fetchSchemes().then((list) => { if (alive) setSchemes(list); });
    return () => { alive = false; };
  }, []);
  useLiveRefresh(() => fetchSchemes({ quiet: true }).then((list) => { if (list) setSchemes(sameOr(list)); }));
  const tx = (en, mr) => tr(en, mr || en);
  const docText = (d) => (typeof d === "string" ? d : tx(d.en, d.mr));

  /* A signed-in student's saved category opens the page already filtered.
     Anyone else (signed out, faculty) picks a chip as before. Once the reader
     taps a chip themselves, their choice wins over the saved one. */
  const savedCategory = profile?.role === "student" && SCHOLARSHIP_CATEGORIES.some((c) => c.id === profile.scholarshipCategory)
    ? profile.scholarshipCategory : null;
  const [picked, setPicked] = useState(false);
  useEffect(() => {
    if (!picked) setCategoryId(savedCategory);
  }, [savedCategory, picked]);
  const loading = schemes === null;
  const list = schemes || [];

  const category = SCHOLARSHIP_CATEGORIES.find((c) => c.id === categoryId) || null;
  const matches = category ? list.filter((sc) => sc.categories.includes(category.id)) : [];
  const allDocs = category ? [...new Set(matches.flatMap((sc) => sc.documents.map(docText)))] : [];

  /* Closes the documents panel first, then the category, and only then
     reports it had nothing left to unwind — true/false rather than calling
     onBack() itself, since this same function is also handed to the
     hardware-back handler, which needs to know whether the gesture was
     actually absorbed before it decides what to do next. */
  const stepBack = () => {
    if (openDocs) { setOpenDocs(null); return true; }
    if (showAllDocs) { setShowAllDocs(false); return true; }
    if (categoryId) { setCategoryId(null); return true; }
    return false;
  };
  const handleBackClick = () => { if (!stepBack()) onBack(); };

  /* Same undo the on-screen Back button does, but for the hardware/gesture
     back too — see the note in App() by registerPageBack. */
  useEffect(() => {
    onRegisterBack?.(() => stepBack());
    return () => onRegisterBack?.(null);
  });

  return (
    <main className="resource-page">
      <div className="resource-head">
        <button type="button" className="btn btn-ghost btn-sm" onClick={handleBackClick}>
          <ArrowLeft size={16} /> {tr("Back", "मागे")}
        </button>
        <PageHero
          icon={Coins}
          eyebrow={tr("Scholarships", "शिष्यवृत्ती")}
          title={tr("Find the scholarships", "तुम्ही अर्ज करू शकता")}
          highlight={tr("you can apply for", "अशा शिष्यवृत्ती शोधा")}
          sub={tr(
            "Choose the category on your certificate to see the schemes open to you, with the documents each one asks for.",
            "तुमच्या प्रमाणपत्रावरील प्रवर्ग निवडा — तुमच्यासाठी खुल्या योजना आणि आवश्यक कागदपत्रे दिसतील.",
          )}
          stats={[
            { icon: Award, value: loading ? "…" : list.length, label: tr("Schemes", "योजना") },
            { icon: Users, value: SCHOLARSHIP_CATEGORIES.length, label: tr("Categories", "प्रवर्ग") },
          ]}
        />
      </div>

      <p className="resource-note">
        <Info size={15} />
        <span>
          {tr(
            "Scheme details are indicative and pending verification against the current government notifications. Always confirm amounts and deadlines on the official portal before applying.",
            "योजनेचा तपशील सूचक असून सध्याच्या शासकीय अधिसूचनांनुसार पडताळणी प्रलंबित आहे. अर्ज करण्यापूर्वी नेहमी अधिकृत पोर्टलवर रक्कम व अंतिम तारखांची खात्री करा.",
          )}
        </span>
      </p>

      <div className="category-row" role="group" aria-label="Select your category">
        {SCHOLARSHIP_CATEGORIES.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`category-chip ${categoryId === item.id ? "is-active" : ""}`}
            onClick={() => { setPicked(true); setCategoryId(item.id); setOpenDocs(null); setShowAllDocs(false); }}
          >
            {tr(item.name, item.nameMr)}
          </button>
        ))}
      </div>

      {profile?.role === "student" && (
        <p className="resource-note">
          <Info size={15} />
          <span>
            {savedCategory
              ? tr(
                  `Showing the category saved in your profile${categoryId === savedCategory ? "" : " — you are viewing another one right now"}. You can change it any time in Edit Profile.`,
                  `तुमच्या प्रोफाइलमध्ये जतन केलेला प्रवर्ग${categoryId === savedCategory ? " दाखवत आहे" : " — सध्या तुम्ही दुसरा पाहत आहात"}. Edit Profile मध्ये केव्हाही बदलता येईल.`,
                )
              : tr(
                  "Save your category in Edit Profile and this page will open with your schemes already shown.",
                  "Edit Profile मध्ये तुमचा प्रवर्ग जतन करा — हे पान तुमच्या योजनांसह थेट उघडेल.",
                )}
          </span>
        </p>
      )}

      {loading && <p className="resource-empty">{tr("Loading scholarships…", "शिष्यवृत्ती लोड होत आहेत…")}</p>}

      {!loading && !category && (
        <p className="resource-empty">{tr("Select your category above to see the schemes open to you.", "तुमच्यासाठी खुल्या असलेल्या योजना पाहण्यासाठी वरील प्रवर्ग निवडा.")}</p>
      )}

      {!loading && category && (
        <>
          <div className="category-summary">
            <div>
              <h2>{tr(category.name, category.nameMr)}</h2>
              <p>{tr(category.note, category.noteMr)}</p>
            </div>
            <span className="category-count">
              {tr(
                `${matches.length} scheme${matches.length === 1 ? "" : "s"} available`,
                `${matches.length} योजना उपलब्ध`,
              )}
            </span>
          </div>

          <p className="scheme-note scheme-note--global">
            <Info size={13} /> {tr(
              "Only one scholarship can be sanctioned by the government — if you have already applied for one, you cannot apply for another.",
              "शासनाकडून फक्त एकच शिष्यवृत्ती मंजूर केली जाऊ शकते — जर तुम्ही आधीच एकासाठी अर्ज केला असेल, तर तुम्ही दुसऱ्यासाठी अर्ज करू शकत नाही.",
            )}
          </p>

          <div className="scheme-list">
            {matches.map((scheme) => {
              const isOpen = openDocs === scheme.id;
              const status = schemeStatus(scheme);
              return (
                <article className="scheme-card" key={scheme.id}>
                  <div className="scheme-head">
                    <h3>{tx(scheme.name, scheme.nameMr)}</h3>
                    {scheme.amount && <span className="scheme-amount">{tx(scheme.amount, scheme.amountMr)}</span>}
                  </div>
                  {status && <p className={`scheme-status scheme-status--${status.tone}`}><CalendarDays size={14} /> {tr(status.en, status.mr)}</p>}
                  {scheme.provider && <p className="scheme-provider">{tx(scheme.provider, scheme.providerMr)}</p>}
                  <p className="scheme-eligibility">{tx(scheme.eligibility, scheme.eligibilityMr)}</p>

                  <div className="scheme-meta">
                    {scheme.window && <span><CalendarDays size={14} /> {tx(scheme.window, scheme.windowMr)}</span>}
                    <span><ListChecks size={14} /> {tr(`${scheme.documents.length} documents`, `${scheme.documents.length} कागदपत्रे`)}</span>
                  </div>

                  <div className="scheme-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-expanded={isOpen}
                      onClick={() => setOpenDocs(isOpen ? null : scheme.id)}
                    >
                      <ListChecks size={15} /> {isOpen
                        ? tr("Click here to hide documents", "कागदपत्रे लपवण्यासाठी येथे क्लिक करा")
                        : tr("Click here for documents required", "आवश्यक कागदपत्रांसाठी येथे क्लिक करा")}
                    </button>
                    {scheme.portal && (
                      <a className="btn btn-primary btn-sm" href={scheme.portal} target="_blank" rel="noreferrer">
                        {tr("Apply on portal", "पोर्टलवर अर्ज करा")} <ExternalLink size={14} />
                      </a>
                    )}
                  </div>

                  {isOpen && (
                    <ul className="doc-list">
                      {scheme.documents.map(docText).map((doc, i) => (
                        <li key={`${i}-${doc}`}><CheckCircle2 size={15} /> {doc}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>

          {allDocs.length > 0 && (
            <section className="doc-summary">
              <h2><FileDown size={18} /> {tr("Everything you may be asked for", "तुम्हाला जे काही विचारले जाऊ शकते")}</h2>
              <p>
                {tr(
                  `Across all ${matches.length} schemes open to ${category.name}. Keep scans of these ready before you start an application.`,
                  `${category.nameMr} साठी खुल्या असलेल्या सर्व ${matches.length} योजनांमध्ये. अर्ज सुरू करण्यापूर्वी यांचे स्कॅन तयार ठेवा.`,
                )}
              </p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                aria-expanded={showAllDocs}
                onClick={() => setShowAllDocs((v) => !v)}
              >
                <ListChecks size={15} /> {showAllDocs
                  ? tr("Click here to hide the full list", "संपूर्ण यादी लपवण्यासाठी येथे क्लिक करा")
                  : tr(`Click here for all ${allDocs.length} documents`, `सर्व ${allDocs.length} कागदपत्रांसाठी येथे क्लिक करा`)}
              </button>
              {showAllDocs && (
                <ul className="doc-list doc-list--two">
                  {allDocs.map((doc) => (
                    <li key={doc}><CheckCircle2 size={15} /> {doc}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}

/* =============================== VIEW: Student Profile ============================== */

/* "Delete my account": the user removes their own account and data. Two steps
   (open, then type DELETE) so it cannot happen by a stray tap. */
const DELETE_ACCOUNT_COPY = {
  student: "Removes your DnyanSetu account for good: your profile, quiz results and RaktSetu details. This cannot be undone.",
  faculty: "Removes your faculty account for good: your profile, academic details and RaktSetu details. Notes you uploaded stay available to students, but without your name. This cannot be undone.",
  staff: "Removes your staff account for good: your profile and RaktSetu details. This cannot be undone.",
};

/* Pill tabs under the profile header (reference layout). */
function ProfileTabs({ tabs, active, onChange, label = "Profile sections" }) {
  return (
    <div className="ptabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={active === t.id} className={`ptab${active === t.id ? " is-on" : ""}`} onClick={() => onChange(t.id)}>
          {t.label}{t.count !== undefined && <em>{t.count}</em>}
        </button>
      ))}
    </div>
  );
}

function DeleteAccountCard({ variant = "student" }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setBusy(true);
    setError("");
    const result = await deleteMyAccount();
    if (!result.success) { setError(result.message); setBusy(false); return; }
    try { sessionStorage.clear(); } catch { /* ignore */ }
    window.location.assign("/");
  };
  return (
    <section className="profile-card delete-account-card">
      <div className="profile-card-heading">
        <div>
          <span className="profile-section-kicker">YOUR DATA</span>
          <h2>Delete my account</h2>
        </div>
        <Trash2 size={18} />
      </div>
      <p className="delete-account-copy">{DELETE_ACCOUNT_COPY[variant] || DELETE_ACCOUNT_COPY.student}</p>
      {!open ? (
        <button type="button" className="btn btn-outline btn-sm delete-account-open" onClick={() => setOpen(true)}>
          <Trash2 size={14} /> Delete my account
        </button>
      ) : (
        <div className="delete-account-confirm">
          <label>
            Type <strong>DELETE</strong> to confirm
            <input className="field-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
          {error && <p className="upload-error">{error}</p>}
          <div className="delete-account-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setOpen(false); setTyped(""); setError(""); }} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={run} disabled={busy || typed.trim() !== "DELETE"}>
              {busy ? <Loader2 size={14} className="spin" /> : <Trash2 size={14} />} Delete for good
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function StudentProfile({ profile, onSaveProfile, onOpenProjects }) {
  const [isEditing, setIsEditing] = useState(false);
  const draftFrom = (p) => ({
    name: p.name || "",
    gender: p.gender || "",
    stream: p.stream || "",
    branch: p.branch || "Computer Science & Engineering",
    college: p.college || "",
    university: p.university || "SRTM University, Nanded",
    gradYear: p.gradYear || "2026",
    studentIdNum: p.studentIdNum || "",
    about: p.about || "",
    scholarshipCategory: p.scholarshipCategory || "",
    skills: (p.skills || []).join(", ")
  });
  const [draft, setDraft] = useState(() => draftFrom(profile));
  const [tab, setTab] = useState("about");

  useEffect(() => {
    setDraft(draftFrom(profile));
  }, [profile]);

  const initials = (profile.name || "Student")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const skills = profile.skills?.length
    ? profile.skills
    : ["Computer Science", "Programming", "Problem Solving", "Python", "C", "Data Structures", "Web Development"];

  return (
    <main className="profile-page">
      <section className="profile-header-card hdr">
        <div className="hdr-cover-wrap">
          <ProfileCover className="profile-cover" />
          <div className="cover-stats">
            <span><b>{profile.achievements?.length || 0}</b><small>achievements</small></span>
            <span><b>{skills.length}</b><small>skills</small></span>
          </div>
        </div>
        <div className="hdr-avatar">
          <div className="profile-avatar profile-avatar-art" title={initials || "Student"}><AvatarCycle gender={profile.gender} seed={profile.id} /></div>
          <span className="profile-online-dot" title="Active" />
        </div>
        <div className="hdr-row">
          <div className="hdr-left">
            <button type="button" className="btn btn-outline hdr-btn" onClick={() => setIsEditing(true)}>
              <Edit3 size={15} /> Edit Profile
            </button>
          </div>
          <div className="hdr-center">
            <div className="profile-name-line">
              <h1>{profile.name || "Student"}</h1>
              <span className="verified-badge"><CheckCircle2 size={14} /> Verified Student</span>
            </div>
            <p className="profile-headline">
              {streamDegree(profile.stream, profile.degree || "Student")} · {profile.branch || "Branch not added"}
            </p>
            <p className="profile-institution">
              <GraduationCap size={15} /> {profile.college || "College not added"} · {profile.university || "SRTM University, Nanded"}
            </p>
          </div>
          <div className="hdr-right">
            <a className="btn btn-outline hdr-btn" href="/devhub">
              <Code2 size={15} /> Student Dev Hub
            </a>
          </div>
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main-column">
          {isEditing && (
            <div className="modal-overlay" onClick={() => setIsEditing(false)}>
            <div className="modal-card upload-modal profile-edit-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Edit profile">
              <div className="upload-modal-head">
                <div>
                  <h3>Update Student Profile</h3>
                  <p>Changes show on your profile straight away.</p>
                </div>
                <button type="button" className="btn btn-ghost upload-modal-close" onClick={() => setIsEditing(false)} aria-label="Close"><X size={18} /></button>
              </div>
              <form className="profile-edit-form" onSubmit={(e) => {
                e.preventDefault();
                const normalizedSkills = draft.skills
                  .split(",")
                  .map((skill) => skill.trim())
                  .filter(Boolean);

                onSaveProfile({
                  ...profile,
                  ...draft,
                  degree: streamDegree(draft.stream, profile.degree),
                  skills: normalizedSkills.length ? normalizedSkills : []
                });
                setIsEditing(false);
              }}>
                <div className="upload-modal-body">
                <div className="two-col">
                  <Field label="Full Name" icon={User} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  <SelectField label="Gender" value={draft.gender} onChange={(e) => setDraft({ ...draft, gender: e.target.value })} options={GENDER_OPTIONS} />
                </div>
                <Field label="Student ID / Roll Number" icon={FileText} value={draft.studentIdNum} onChange={(e) => setDraft({ ...draft, studentIdNum: e.target.value })} />
                <div className="two-col">
                  <SelectField label="Your stream" icon={GraduationCap} value={draft.stream} onChange={(e) => setDraft({ ...draft, stream: e.target.value })} options={STREAM_OPTIONS} required />
                  <Field label="Branch" icon={Code2} value={draft.branch} onChange={(e) => setDraft({ ...draft, branch: e.target.value })} />
                </div>
                <div className="two-col">
                  <Field label="College" icon={GraduationCap} value={draft.college} onChange={(e) => setDraft({ ...draft, college: e.target.value })} />
                  <Field label="University" icon={Compass} value={draft.university} onChange={(e) => setDraft({ ...draft, university: e.target.value })} />
                </div>
                <div className="two-col">
                  <Field label="Graduation Year" icon={CalendarDays} value={draft.gradYear} onChange={(e) => setDraft({ ...draft, gradYear: e.target.value })} />
                  <Field label="Skills (comma separated)" icon={Code2} value={draft.skills} onChange={(e) => setDraft({ ...draft, skills: e.target.value })} />
                </div>
                <SelectField label="Scholarship category" icon={Coins} value={draft.scholarshipCategory} onChange={(e) => setDraft({ ...draft, scholarshipCategory: e.target.value })} options={CATEGORY_OPTIONS} />
                <Field label="About" icon={Info} value={draft.about} onChange={(e) => setDraft({ ...draft, about: e.target.value })} />
                </div>
                <div className="upload-modal-foot">
                  <button type="button" className="btn btn-outline" onClick={() => setIsEditing(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Save Changes</button>
                </div>
              </form>
            </div>
            </div>
          )}

          <ProfileTabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "about", label: "About" },
              { id: "education", label: "Education" },
              { id: "skills", label: "Skills", count: skills.length },
              { id: "projects", label: "Projects" },
            ]}
          />

          {tab === "about" && <section className="profile-card">
            <div className="profile-card-heading">
              <div>
                <span className="profile-section-kicker">PROFILE</span>
                <h2>About</h2>
              </div>
              <Edit3 size={17} />
            </div>
            <p className="profile-about">
              {profile.about || "Computer science student building academic foundations, practical skills, and career readiness through DnyanSetu."}
            </p>
          </section>}

          {tab === "education" && <section className="profile-card">
            <div className="profile-card-heading">
              <div>
                <span className="profile-section-kicker">ACADEMICS</span>
                <h2>Education</h2>
              </div>
              <GraduationCap size={18} />
            </div>

            <div className="education-row">
              <div className="education-logo"><GraduationCap size={22} /></div>
              <div className="education-copy">
                <h3>{profile.college || "College not added"}</h3>
                <p>{streamDegree(profile.stream, profile.degree || "Degree")} · {profile.branch || "Major not added"}</p>
                <span>{profile.university || "SRTM University, Nanded"}</span>
                {profile.gradYear && <small>Expected graduation · {profile.gradYear}</small>}
              </div>
            </div>
          </section>}

          {tab === "skills" && <section className="profile-card">
            <div className="profile-card-heading">
              <div>
                <span className="profile-section-kicker">CAPABILITIES</span>
                <h2>Skills</h2>
              </div>
              <Code2 size={18} />
            </div>
            <div className="skills-list">
              {skills.map((skill) => <span key={skill} className="skill-pill">{skill}</span>)}
            </div>
          </section>}

          {tab === "projects" && (
            <Suspense fallback={null}>
              <MyProjectsCard user={profile} onOpenAll={onOpenProjects} />
            </Suspense>
          )}

        </div>

        <aside className="side-col">
          <YtChannelCard />
          <DeleteAccountCard />
        </aside>
      </div>
    </main>
  );
}

/* =============================== VIEW: Faculty Portal (Redesigned Profile & Videos) ============================== */

function FacultyPortal({ profile, onSaveProfile }) {
  const isStaff = profile.role === "staff";
  const [showNotesModal, setShowNotesModal] = useState(false);

  const facultyInitials = (profile.name || "Faculty")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  /* The teacher's own uploads, so they can withdraw one later. */
  const [myNotes, setMyNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [notesError, setNotesError] = useState("");

  const refreshMyNotes = async () => {
    setNotesLoading(true);
    try {
      setMyNotes(await fetchMyNotes(profile.id));
      setNotesError("");
    } catch (err) {
      setNotesError("Could not load your uploads.");
    } finally {
      setNotesLoading(false);
    }
  };

  const [myPapers, setMyPapers] = useState([]);
  const [papersLoading, setPapersLoading] = useState(true);
  const [papersError, setPapersError] = useState("");
  const refreshMyPapers = async () => {
    setPapersLoading(true);
    try {
      setMyPapers(await fetchMyPapers(profile.id));
      setPapersError("");
    } catch {
      setPapersError("Could not load your question papers.");
    } finally {
      setPapersLoading(false);
    }
  };

  useEffect(() => {
    if (isStaff) { setNotesLoading(false); setPapersLoading(false); return; }
    refreshMyNotes();
    refreshMyPapers();
  }, [profile.id, isStaff]);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [facTab, setFacTab] = useState("notes");

  const [profileForm, setProfileForm] = useState({
    name: profile.name || "",
    gender: profile.gender || "",
    designation: profile.designation || (isStaff ? "Clerk" : "Associate Professor"),
    department: profile.department || (isStaff ? "Administration" : "School of Physical Sciences"),
    qualification: profile.qualification || "",
    specialization: profile.specialization || "",
    about: profile.about || "",
    orcid: profile.orcid || "",
    googleScholar: profile.googleScholar || "",
    linkedin: profile.linkedin || "",
    pfp: profile.pfp || "",
    college: profile.college || "",
    university: profile.university || "SRTM University, Nanded"
  });

  useEffect(() => {
    setProfileForm({
      name: profile.name || "",
      gender: profile.gender || "",
      designation: profile.designation || (isStaff ? "Clerk" : "Associate Professor"),
      department: profile.department || (isStaff ? "Administration" : "School of Physical Sciences"),
      qualification: profile.qualification || "",
      specialization: profile.specialization || "",
      about: profile.about || "",
      orcid: profile.orcid || "",
      googleScholar: profile.googleScholar || "",
      linkedin: profile.linkedin || "",
      pfp: profile.pfp || "",
      college: profile.college || "",
      university: profile.university || "SRTM University, Nanded"
    });
  }, [profile]);


  return (
    <div className="dash-grid">
      {/* Faculty / staff header: buttons left, name centre, links right */}
      <div className="card faculty-profile-hero hdr" style={{ gridColumn: "1 / -1" }}>
        <div className="hdr-cover-wrap">
          <ProfileCover className="fac-hero-cover" />
          {!isStaff && (
            <div className="cover-stats">
              <span><b>{notesLoading ? "…" : myNotes.length}</b><small>notes</small></span>
              <span><b>{papersLoading ? "…" : myPapers.length}</b><small>papers</small></span>
            </div>
          )}
        </div>
        <div className="hdr-avatar">
          <div className="fac-pfp-placeholder fac-pfp-art" title={facultyInitials || "Faculty"}>
            <AvatarCycle gender={profile.gender} seed={profile.id} />
          </div>
        </div>
        <div className="hdr-row">
          <div className="hdr-left">
            {!isStaff && (
              <button className="btn btn-primary hdr-btn" onClick={() => setShowNotesModal(true)}>
                <NotebookPen size={15} /> Upload
              </button>
            )}
            <button className="btn btn-outline hdr-btn" onClick={() => setShowProfileEditor((prev) => !prev)}>
              <Edit3 size={15} /> Edit Profile
            </button>
          </div>
          <div className="hdr-center">
            <div className="fac-name-row">
              <h2 className="dash-name">{profile.name}</h2>
              <RoleBadge role={profile.role} />
            </div>
            <p className="fac-designation-meta">{profile.designation} · {profile.department}</p>
            <p className="fac-institution-meta"><GraduationCap size={14} /> {profile.college || (isStaff ? INSTITUTION.short : "Department of Physics")} · {profile.university || "SRTM University, Nanded"}</p>
            {profile.trackingId && <span className="social-badge social-badge-scholar hdr-id"><Shield size={13} /> ID: {profile.trackingId}</span>}
            {profile.about && <p className="fac-about">{profile.about}</p>}
          </div>
          <div className="hdr-right">
            {profile.email && <a href={`mailto:${profile.email}`} className="hdr-icon" title={profile.email} aria-label={`Email ${profile.email}`}><Mail size={16} /></a>}
            {profile.linkedin && <a href={profile.linkedin} target="_blank" rel="noreferrer" className="hdr-icon" title="LinkedIn" aria-label="LinkedIn"><Linkedin size={16} /></a>}
            {profile.orcid && <a href={`https://orcid.org/${profile.orcid}`} target="_blank" rel="noreferrer" className="hdr-icon" title={`ORCID ${profile.orcid}`} aria-label="ORCID"><ExternalLink size={16} /></a>}
            {profile.googleScholar && <a href={profile.googleScholar} target="_blank" rel="noreferrer" className="hdr-icon" title="Google Scholar" aria-label="Google Scholar"><GraduationCap size={16} /></a>}
          </div>
        </div>
      </div>

      {showProfileEditor && (
        <div className="modal-overlay" onClick={() => setShowProfileEditor(false)}>
        <div className="modal-card upload-modal profile-edit-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Edit profile">
          <div className="upload-modal-head">
            <div>
              <h3>{isStaff ? "Update Staff Profile" : "Update Faculty Profile"}</h3>
              <p>Changes show on your profile straight away.</p>
            </div>
            <button type="button" className="btn btn-ghost upload-modal-close" onClick={() => setShowProfileEditor(false)} aria-label="Close"><X size={18} /></button>
          </div>
          <form className="profile-edit-form" onSubmit={(e) => {
            e.preventDefault();
            onSaveProfile({ ...profile, ...profileForm });
            setShowProfileEditor(false);
          }}>
            <div className="upload-modal-body">
            <div className="two-col">
              <Field label="Full Name" icon={User} value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
              <Field label="Department" icon={GraduationCap} value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} />
            </div>
            <SelectField label="Gender" value={profileForm.gender} onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })} options={GENDER_OPTIONS} />
            <div className="two-col">
              <SelectField label="Designation" value={profileForm.designation} onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })} options={isStaff ? STAFF_DESIGNATIONS : FACULTY_DESIGNATIONS} />
              <Field label="College" icon={GraduationCap} value={profileForm.college} onChange={(e) => setProfileForm({ ...profileForm, college: e.target.value })} />
            </div>
            <Field label="Qualifications" icon={Award} value={profileForm.qualification} onChange={(e) => setProfileForm({ ...profileForm, qualification: e.target.value })} />
            <Field label={isStaff ? "Responsibilities" : "Specializations"} icon={Sparkles} value={profileForm.specialization} onChange={(e) => setProfileForm({ ...profileForm, specialization: e.target.value })} />
            <label className="field-label" style={{ marginTop: 12, display: "block" }}>About</label>
            <textarea
              className="field-input"
              rows={3}
              maxLength={600}
              value={profileForm.about}
              onChange={(e) => setProfileForm({ ...profileForm, about: e.target.value })}
              placeholder="A few lines about yourself and your work at the college"
            />
            <div className="two-col">
              <Field label="LinkedIn Profile URL" icon={Linkedin} value={profileForm.linkedin} onChange={(e) => setProfileForm({ ...profileForm, linkedin: e.target.value })} />
              <Field label="ORCID iD" icon={ExternalLink} value={profileForm.orcid} onChange={(e) => setProfileForm({ ...profileForm, orcid: e.target.value })} />
            </div>
            <div className="two-col">
              <Field label="Google Scholar Link" icon={ExternalLink} value={profileForm.googleScholar} onChange={(e) => setProfileForm({ ...profileForm, googleScholar: e.target.value })} />
              <Field label="University" icon={Compass} value={profileForm.university} onChange={(e) => setProfileForm({ ...profileForm, university: e.target.value })} />
            </div>
            </div>
            <div className="upload-modal-foot">
              <button type="button" className="btn btn-outline" onClick={() => setShowProfileEditor(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">{isStaff ? "Save Staff Profile" : "Save Faculty Profile"}</button>
            </div>
          </form>
        </div>
        </div>
      )}

      <div className="fac-main">
      {!isStaff && (
        <ProfileTabs
          active={facTab}
          onChange={setFacTab}
          tabs={[
            { id: "notes", label: "Notes", count: notesLoading ? "…" : myNotes.length },
            { id: "papers", label: "Question Papers", count: papersLoading ? "…" : myPapers.length },
            { id: "announcements", label: "Announcements" },
          ]}
        />
      )}

      {!isStaff && facTab === "announcements" && (
        <FacultyAnnouncementsCard profile={profile} />
      )}

        <div className="fac-lists">
      {!isStaff && facTab === "notes" && (
        <NotesManageList
          title="My Uploaded Notes"
          subtitle="Notes you have shared with students, newest first."
          onUpload={() => setShowNotesModal("notes")}
          uploadLabel="Upload notes"
          notes={myNotes}
          loading={notesLoading}
          error={notesError}
          emptyText={<><strong>No notes yet.</strong> Upload a PDF or photos of your notes and students in that branch see them straight away.</>}
          onDeleted={(id) => setMyNotes((prev) => prev.filter((n) => n.id !== id))}
        />
      )}

      {!isStaff && facTab === "papers" && (
        <NotesManageList
          title="My Question Papers"
          subtitle="Previous year papers you have shared on the Question Papers page."
          tone="papers"
          onUpload={() => setShowNotesModal("paper")}
          uploadLabel="Upload paper"
          notes={myPapers.map((pp) => ({ ...pp, title: `${pp.subject} — ${pp.session} ${pp.year}`, description: "" }))}
          loading={papersLoading}
          error={papersError}
          noun="paper"
          icon={ScrollText}
          onDelete={deletePaper}
          emptyText={<><strong>No question papers yet.</strong> Add a previous year paper — pick the year and session, attach the PDF or photos.</>}
          onDeleted={(id) => setMyPapers((prev) => prev.filter((pp) => pp.id !== id))}
        />
      )}

        </div>
      </div>
      {showNotesModal && !isStaff && (
        <NoteUploadModal author={profile} initialKind={showNotesModal === "paper" ? "paper" : "notes"} onClose={() => setShowNotesModal(false)} onUploaded={refreshMyNotes} onPaperUploaded={refreshMyPapers} />
      )}

      <aside className="side-col">
        <YtChannelCard />
        <DeleteAccountCard variant={isStaff ? "staff" : "faculty"} />
      </aside>
    </div>
  );
}

/* The upload dialog, shared by the Faculty Studio and the admin desk. One
   dialog for both kinds of upload: subject notes, or a previous year
   question paper. Header and buttons stay put; only the middle scrolls, so
   the form never runs off the screen. */
const PAPER_YEARS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - i));

function NoteUploadModal({ author, onClose, onUploaded, onPaperUploaded, initialKind = "notes" }) {
  const [kind, setKind] = useState(initialKind);
  const isPaper = kind === "paper";
  const [uploadError, setUploadError] = useState("");
  const [nStream, setNStream] = useState("bsc-cs");
  const [nSemester, setNSemester] = useState(SEMESTERS[0]);
  const [nSubject, setNSubject] = useState("");
  const [nTitle, setNTitle] = useState("");
  const [nDesc, setNDesc] = useState("");
  const [pYear, setPYear] = useState(PAPER_YEARS[0]);
  const [pSession, setPSession] = useState(PAPER_SESSIONS[0]);
  const [nFiles, setNFiles] = useState([]);
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState(null);
  /* Get the upload signature while the form is being filled in. */
  useEffect(() => { warmUpload(isPaper ? "dnyansetu/papers" : "dnyansetu/notes"); }, [isPaper]);

  const ready = nSubject.trim() && nFiles.length && (isPaper || nTitle.trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!ready || publishing) return;
    setPublishing(true);
    setUploadError("");
    setProgress({ pct: 0, index: 1, total: nFiles.length });
    const onProgress = (pct, index, total) => setProgress({ pct, index, total });
    try {
      if (isPaper) {
        await uploadPaper({ streamId: nStream, subject: nSubject, semester: nSemester, year: pYear, session: pSession, files: nFiles, author, onProgress });
        onClose();
        await onPaperUploaded?.();
      } else {
        await uploadNote({ streamId: nStream, subject: nSubject, semester: nSemester, title: nTitle, description: nDesc, files: nFiles, author, onProgress });
        onClose();
        await onUploaded?.();
      }
    } catch (err) {
      setUploadError(err.message || "Could not upload these files.");
      setPublishing(false);
      setProgress(null);
    }
  };

  return (
    <div className="modal-overlay">
      <form className="modal-card upload-modal" onSubmit={handleSubmit}>
        <div className="upload-modal-head">
          <div>
            <h3>{isPaper ? "Upload Question Paper" : "Upload Notes"}</h3>
            <p>{isPaper ? "Previous year paper for students to download." : "Notes appear for students in this branch straight away."}</p>
          </div>
          <button type="button" className="btn btn-ghost upload-modal-close" onClick={() => onClose()} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="upload-modal-body">
          <div className="upload-pane">
          <div className="upload-kind" role="tablist" aria-label="What are you uploading?">
            <button type="button" role="tab" aria-selected={!isPaper} className={!isPaper ? "is-active" : ""} onClick={() => setKind("notes")} disabled={publishing}>
              <NotebookPen size={16} /> Notes
            </button>
            <button type="button" role="tab" aria-selected={isPaper} className={isPaper ? "is-active" : ""} onClick={() => setKind("paper")} disabled={publishing}>
              <ScrollText size={16} /> Question Paper
            </button>
          </div>

          <div className="upload-grid">
            <SelectField
              label="Branch / Class"
              value={nStream}
              onChange={(e) => setNStream(e.target.value)}
              options={NOTE_STREAMS.map((st) => ({ value: st.id, label: st.name }))}
            />
            <SelectField label="Semester" value={nSemester} onChange={(e) => setNSemester(e.target.value)} options={SEMESTERS} />
            <div className="upload-span-2">
              <Field
                label="Subject"
                icon={BookOpen}
                value={nSubject}
                maxLength={120}
                onChange={(e) => setNSubject(e.target.value)}
                placeholder="e.g. Database Management Systems"
                required
              />
            </div>
            {isPaper ? (
              <>
                <SelectField label="Exam year" value={pYear} onChange={(e) => setPYear(e.target.value)} options={PAPER_YEARS} />
                <SelectField
                  label="Exam session"
                  value={pSession}
                  onChange={(e) => setPSession(e.target.value)}
                  options={[{ value: "Summer", label: "Summer (Mar–May)" }, { value: "Winter", label: "Winter (Oct–Dec)" }]}
                />
              </>
            ) : (
              <>
                <div className="upload-span-2">
                  <Field
                    label="Title or unit name"
                    value={nTitle}
                    maxLength={150}
                    onChange={(e) => setNTitle(e.target.value)}
                    placeholder="e.g. Unit 3 — Normalisation and Keys"
                    required
                  />
                </div>
                <label className="field upload-span-2">
                  <span className="field-label">Short description <em className="upload-opt">(optional)</em></span>
                  <textarea
                    className="field-input upload-textarea"
                    rows={2}
                    maxLength={400}
                    value={nDesc}
                    onChange={(e) => setNDesc(e.target.value)}
                    placeholder="What these notes cover…"
                  />
                </label>
              </>
            )}
          </div>

          </div>
          <div className="upload-pane upload-pane--files">
          <span className="field-label upload-files-label">{isPaper ? "Paper (PDF or photos)" : "PDF or images"}</span>
          <label className={`note-dropzone upload-drop ${nFiles.length ? "has-files" : ""}`}>
            <span className="upload-drop-icon"><ImagePlus size={20} /></span>
            <span className="upload-drop-text">
              <strong>
                {nFiles.length
                  ? `${nFiles.length} file${nFiles.length === 1 ? "" : "s"} selected — tap to change`
                  : isPaper ? "Choose the question paper" : "Choose PDFs or photos of handwritten notes"}
              </strong>
              <small>PDF, JPG, PNG or WebP · up to 15 MB each</small>
            </span>
            <input
              type="file"
              accept={ACCEPTED_NOTE_TYPES}
              multiple
              hidden
              onChange={(e) => setNFiles(Array.from(e.target.files || []))}
            />
          </label>

          {nFiles.length > 0 && (
            <ul className="note-file-preview">
              {nFiles.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <FileText size={13} /> <span className="upload-file-name">{f.name}</span> <em>{formatBytes(f.size)}</em>
                </li>
              ))}
            </ul>
          )}

          {progress && (
            <div className="upload-progress">
              <div className="upload-progress-bar">
                <span style={{ width: progress.pct + "%" }} />
              </div>
              <small>Uploading file {progress.index} of {progress.total} — {progress.pct}%</small>
            </div>
          )}

          {uploadError && <p className="upload-error" style={{ marginTop: 12 }}>{uploadError}</p>}
          </div>
        </div>

        <div className="upload-modal-foot">
          <button type="button" className="btn btn-outline" onClick={() => onClose()}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={publishing || !ready}>
            {publishing ? <><Loader2 size={15} className="spin" /> Uploading…</> : isPaper ? "Publish Paper" : "Publish Notes"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* Uploaded notes with a delete button on each. Deleting removes the row, so
   the note disappears from the student library as well. */
function NotesManageList({ title, subtitle = "", notes, loading, error, emptyText, onDeleted, onDelete = deleteNote, noun = "note", icon: Icon = NotebookPen, onUpload, uploadLabel = "Upload", tone = "notes" }) {
  const [deletingId, setDeletingId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const handleNoteDelete = async (note) => {
    setDeletingId(note.id);
    setDeleteError("");
    try {
      await onDelete(note);
      onDeleted(note.id);
      setConfirmDelete(null);
    } catch (err) {
      setDeleteError(err.message || `Could not delete that ${noun}.`);
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section className={`dash-modules upl-card upl-card--${tone}`}>
      <header className="upl-head">
        <span className="upl-icon" aria-hidden="true"><Icon size={20} /></span>
        <div className="upl-head-copy">
          <h3>{title} <span className="upl-count">{loading ? "…" : notes.length}</span></h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {onUpload && notes.length > 0 && (
          <button type="button" className="btn btn-outline btn-sm upl-add" onClick={onUpload}>
            <Plus size={15} /> {uploadLabel}
          </button>
        )}
      </header>

      {(error || deleteError) && <p className="upload-error">{error || deleteError}</p>}

      {loading ? (
        <p className="notes-loading"><Loader2 size={18} className="spin" /> Loading…</p>
      ) : notes.length === 0 ? (
        <div className="upl-empty">
          <span className="upl-empty-icon" aria-hidden="true"><Icon size={26} /></span>
          <p>{emptyText}</p>
          {onUpload && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onUpload}>
              <Plus size={15} /> {uploadLabel}
            </button>
          )}
        </div>
      ) : (
        <div className="notes-list">
          {notes.map((note) => (
            <article className="note-card" key={note.id}>
              <div className="note-card-head">
                <h3>{note.title}</h3>
                <span className="note-sem">{note.semester}</span>
              </div>
              {note.description && <p className="note-desc">{note.description}</p>}
              <div className="note-meta">
                <span><BookOpen size={13} /> {note.subject}</span>
                <span className="note-stream-tag">
                  {NOTE_STREAMS.find((st) => st.id === note.streamId)?.name || note.streamId}
                </span>
                <span>{note.files.length} file{note.files.length === 1 ? "" : "s"}</span>
              </div>

              <div className="note-files">
                {note.files.map((file) => (
                  <a key={file.publicId || file.url} className="note-file" href={file.url} target="_blank" rel="noreferrer">
                    <FileText size={15} />
                    <span className="note-file-name">{file.name}</span>
                    <span className="note-file-size">{formatBytes(file.size)}</span>
                  </a>
                ))}
              </div>

              <div className="note-actions">
                {confirmDelete === note.id ? (
                  <>
                    <span className="note-confirm">Delete this {noun} for everyone?</span>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline"
                      onClick={() => setConfirmDelete(null)}
                      disabled={deletingId === note.id}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      onClick={() => handleNoteDelete(note)}
                      disabled={deletingId === note.id}
                    >
                      {deletingId === note.id
                        ? <><Loader2 size={13} className="spin" /> Deleting…</>
                        : <><Trash2 size={13} /> Delete</>}
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-xs btn-outline" onClick={() => setConfirmDelete(note.id)}>
                    <Trash2 size={13} /> Delete
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* =============================== VIEW: Admin Portal ============================== */

/* New faculty/staff accounts waiting for the administrator. Approve works with
   or without an ID-card photo -- the photo only helps the decision. */
function PendingApprovalsPanel({ onChanged }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [zoom, setZoom] = useState("");

  const load = useCallback(async () => {
    try {
      setRows(await listPendingApprovals());
      setError("");
    } catch (err) {
      setError(err.message);
      setRows([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useLiveRefresh(() => listPendingApprovals().then((list) => setRows(sameOr(list))));

  const decide = async (row, approve) => {
    setBusyId(row.id);
    setError("");
    try {
      await adminReviewPending(row.id, approve, approve ? "" : reason.trim());
      setRejecting(null);
      setReason("");
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="card pending-panel" style={{ gridColumn: "1 / -1" }}>
      <div className="pending-panel-head">
        <div>
          <h3><BadgeCheck size={20} /> Pending faculty &amp; staff approvals</h3>
          <p className="dash-meta">Check the ID card, then approve. Approved accounts open their profile straight away.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>

      {error && <p className="upload-error">{error}</p>}
      {rows === null ? (
        <p className="notes-loading"><Loader2 size={18} className="spin" /> Loading…</p>
      ) : rows.length === 0 ? (
        <p className="resource-empty">No one is waiting for approval.</p>
      ) : (
        <div className="pending-list">
          {rows.map((row) => (
            <article className="pending-card" key={row.id}>
              <button
                type="button"
                className="pending-card-proof"
                onClick={() => row.idProofUrl && setZoom(row.idProofUrl)}
                disabled={!row.idProofUrl}
                aria-label={row.idProofUrl ? `View ID card of ${row.name}` : "No ID card uploaded"}
              >
                {row.idProofUrl
                  ? <img src={row.idProofUrl} alt={`ID card of ${row.name}`} />
                  : <span><IdCard size={22} /> No ID card yet</span>}
              </button>
              <div className="pending-card-body">
                <div className="pending-card-name">
                  <strong>{row.name || "Unnamed"}</strong>
                  <RoleBadge role={row.role} />
                </div>
                <p className="pending-card-email"><Mail size={13} /> {row.email}</p>
                {row.joined > 0 && (
                  <p className="pending-card-date">Signed up {new Date(row.joined).toLocaleDateString("en-IN")}</p>
                )}

                {rejecting === row.id ? (
                  <div className="pending-reject">
                    <input
                      className="field-input"
                      value={reason}
                      maxLength={300}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Reason (shown to them), e.g. ID card photo is blurry"
                    />
                    <div className="pending-actions">
                      <button type="button" className="btn btn-xs btn-outline" onClick={() => { setRejecting(null); setReason(""); }} disabled={busyId === row.id}>Cancel</button>
                      <button type="button" className="btn btn-xs btn-danger" onClick={() => decide(row, false)} disabled={busyId === row.id}>
                        {busyId === row.id ? <Loader2 size={13} className="spin" /> : <X size={13} />} Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pending-actions">
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => decide(row, true)} disabled={busyId === row.id}>
                      {busyId === row.id ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />} Approve
                    </button>
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => setRejecting(row.id)} disabled={busyId === row.id}>
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {zoom && (
        <div className="modal-overlay" onClick={() => setZoom("")} role="dialog" aria-label="ID card">
          <div className="modal-card pending-zoom" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>ID card</h3>
              <button type="button" className="btn btn-ghost" onClick={() => setZoom("")}><X size={18} /></button>
            </div>
            <img src={zoom} alt="ID card, full size" />
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Admin tables ------------------------------
   One compact row per account across the admin pages. On phones each row
   folds into a short strip (labels inline) so nothing scrolls sideways. */
function AdminTable({ columns, rows, rowKey = (r) => r.id, empty, renderAfter }) {
  if (!rows.length) return <p className="resource-empty" style={{ margin: 0 }}>{empty}</p>;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>{columns.map((c) => <th key={c.header} scope="col" className={c.className}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const after = renderAfter?.(r);
            return (
              <React.Fragment key={rowKey(r)}>
                <tr>
                  {columns.map((c) => (
                    <td key={c.header} data-label={c.header} className={c.className}>{c.cell(r)}</td>
                  ))}
                </tr>
                {after && <tr className="admin-table-detail"><td colSpan={columns.length}>{after}</td></tr>}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const adminCols = {
  person: (pick = (r) => r) => ({
    header: "Name",
    className: "is-person",
    cell: (r) => {
      const u = pick(r);
      return <><strong>{u.name || "—"}</strong><span>{u.email}</span></>;
    },
  }),
  role: (pick = (r) => r) => ({ header: "Role", className: "no-label", cell: (r) => <RoleBadge role={pick(r).role} /> }),
  status: (pick = (r) => r) => ({
    header: "Status",
    className: "no-label",
    cell: (r) => {
      const u = pick(r);
      return (
        <span className={`status-tag ${u.restricted ? "status-blocked" : "status-active"}`}>
          {u.restricted ? "RESTRICTED" : "ACTIVE"}
        </span>
      );
    },
  }),
  block: (onUpdateUser, pick = (r) => r) => ({
    header: "Access",
    className: "no-label is-actions",
    cell: (r) => {
      const u = pick(r);
      if (u.role === "admin" || !onUpdateUser) return <span className="admin-table-muted">—</span>;
      return (
        <button
          type="button"
          className={`btn btn-xs ${u.restricted ? "btn-primary" : "btn-outline"}`}
          aria-label={u.restricted ? `Unblock ${u.name}` : `Block ${u.name}`}
          onClick={() => onUpdateUser({ ...u, restricted: !u.restricted })}
        >
          {u.restricted ? <><UserCheck size={13} /> Unblock</> : <><Ban size={13} /> Block</>}
        </button>
      );
    },
  }),
};

/* Blocked accounts in one place, each with an Unblock button. A restricted
   account cannot sign in or use anything until it is unblocked here. */
function RestrictedAccountsPanel({ users, onUpdateUser }) {
  const blocked = users.filter((u) => u.restricted && u.role !== "admin");
  return (
    <div className="card" style={{ gridColumn: "1 / -1" }}>
      <div className="admin-section-head">
        <h3><Ban size={18} /> Restricted &amp; blocked accounts ({blocked.length})</h3>
      </div>
      <AdminTable
        rows={blocked}
        empty="No account is restricted right now."
        columns={[adminCols.person(), adminCols.role(), adminCols.status(), adminCols.block(onUpdateUser)]}
      />
    </div>
  );
}

/* Every account's name and email with when it last signed in. The sign-in
   time is read from the server (see fetchSignIns). */
function SignInListPanel({ users, onUpdateUser }) {
  const [signIns, setSignIns] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const load = async () => {
    setBusy(true);
    setError("");
    try {
      setSignIns(await fetchSignIns());
    } catch (err) {
      setError(err?.message || "Could not load the sign-in list.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { load(); }, []);

  const lastOf = (u) => {
    const at = signIns?.[u.id]?.lastSignInAt;
    return at ? Date.parse(at) : 0;
  };
  const formatWhen = (ms) =>
    ms ? new Date(ms).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never signed in";

  const needle = query.trim().toLowerCase();
  const rows = users
    .filter((u) => filter === "all" || (filter === "blocked" ? u.restricted : !u.restricted))
    .filter((u) => !needle || `${u.name || ""} ${u.email || ""}`.toLowerCase().includes(needle))
    .slice()
    .sort((a, b) => lastOf(b) - lastOf(a));

  const exportRows = () =>
    downloadCsv(timestampedName("dnyansetu-sign-ins"), rows, [
      { header: "Name", value: (u) => u.name || "" },
      { header: "Email", value: (u) => u.email },
      { header: "Role", value: (u) => (u.role || "").toUpperCase() },
      { header: "Status", value: (u) => (u.restricted ? "RESTRICTED" : "ACTIVE") },
      { header: "Last signed in", value: (u) => (signIns ? formatWhen(lastOf(u)) : "") },
      { header: "Joined", value: (u) => (u.joined ? new Date(u.joined).toLocaleDateString("en-IN") : "") },
    ]);

  return (
    <div className="card" style={{ gridColumn: "1 / -1" }}>
      <div className="admin-section-head">
        <h3><LogIn size={18} /> Sign-in list ({rows.length})</h3>
        <div className="admin-signin-tools">
          <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={busy}>
            {busy ? <><Loader2 size={15} className="spin" /> Loading…</> : <><RefreshCw size={15} /> Refresh</>}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={exportRows} disabled={rows.length === 0}>
            <FileDown size={15} /> Export to Excel
          </button>
        </div>
      </div>

      <label className="field" style={{ maxWidth: 420, display: "block", marginBottom: 12 }}>
        <span className="field-input-wrap">
          <Search size={16} className="field-icon" />
          <input
            className="field-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search accounts by name or email"
          />
        </span>
      </label>

      <div className="admin-signin-filter" role="group" aria-label="Filter accounts">
        {[["all", "All accounts"], ["active", "Active"], ["blocked", "Restricted"]].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`btn btn-xs ${filter === id ? "btn-primary" : "btn-outline"}`}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="upload-error">{error}</p>}

      <AdminTable
        rows={rows}
        empty="No accounts in this list."
        columns={[
          adminCols.person(),
          adminCols.role(),
          adminCols.status(),
          { header: "Last signed in", cell: (u) => (signIns ? formatWhen(lastOf(u)) : busy ? "Loading…" : "—") },
          adminCols.block(onUpdateUser),
        ]}
      />
    </div>
  );
}

/* Faculty/staff sign-ups: the ones waiting, plus the ones already decided so a
   decision can be reversed (withdraw an approval, or approve after all). */
function AdminApprovalsPage({ users, onRefreshUsers, onUpdateUser }) {
  const [busyId, setBusyId] = useState("");
  const [confirmId, setConfirmId] = useState("");
  const [error, setError] = useState("");

  const staffAccounts = users.filter((u) => needsApproval(u.role));
  const approved = staffAccounts.filter((u) => u.approvalStatus === "approved");
  const rejected = staffAccounts.filter((u) => u.approvalStatus === "rejected");

  const decide = async (u, approve) => {
    setBusyId(u.id);
    setError("");
    try {
      await adminReviewPending(u.id, approve, approve ? "" : "Approval withdrawn by the administrator.");
      setConfirmId("");
      await onRefreshUsers?.();
    } catch (err) {
      setError(err.message || "Could not save that decision.");
    } finally {
      setBusyId("");
    }
  };

  const list = (rows, empty, action) => (
    <AdminTable
      rows={rows}
      empty={empty}
      columns={[
        adminCols.person(),
        adminCols.role(),
        { header: "Designation", cell: (u) => u.designation || "—" },
        adminCols.status(),
        { header: "Approval", className: "no-label is-actions", cell: action },
        adminCols.block(onUpdateUser),
      ]}
    />
  );

  return (
    <div className="dash-grid">
      <PendingApprovalsPanel onChanged={onRefreshUsers} />

      {error && <p className="upload-error" style={{ gridColumn: "1 / -1" }}>{error}</p>}

      <div className="card" style={{ gridColumn: "1 / -1" }}>
        <div className="admin-section-head">
          <h3><CheckCircle2 size={18} /> Approved faculty, staff &amp; scholarship admin ({approved.length})</h3>
        </div>
        {list(approved, "No approved faculty or staff yet.", (u) => (
          confirmId === u.id ? (
            <div className="admin-signin-tools">
              <button type="button" className="btn btn-xs btn-outline" onClick={() => setConfirmId("")} disabled={busyId === u.id}>Cancel</button>
              <button type="button" className="btn btn-xs btn-danger" onClick={() => decide(u, false)} disabled={busyId === u.id}>
                {busyId === u.id ? <Loader2 size={13} className="spin" /> : <X size={13} />} Withdraw
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-xs btn-outline" onClick={() => setConfirmId(u.id)}>
              Withdraw approval
            </button>
          )
        ))}
      </div>

      <div className="card" style={{ gridColumn: "1 / -1" }}>
        <div className="admin-section-head">
          <h3><X size={18} /> Rejected sign-ups ({rejected.length})</h3>
        </div>
        {list(rejected, "No rejected sign-ups.", (u) => (
          <button type="button" className="btn btn-xs btn-primary" onClick={() => decide(u, true)} disabled={busyId === u.id}>
            {busyId === u.id ? <Loader2 size={13} className="spin" /> : <CheckCircle2 size={13} />} Approve now
          </button>
        ))}
      </div>
    </div>
  );
}

/* Quiz results for the administrator: who has taken the practice tests, the
   highest level each student has cleared, and the per-subject detail. */
const QUIZ_RANKS = [
  { rank: 0, id: "none", label: "Not started" },
  { rank: 1, id: "started", label: "Started, nothing cleared" },
  { rank: 2, id: "beginner", label: "Beginner cleared" },
  { rank: 3, id: "intermediate", label: "Intermediate cleared" },
  { rank: 4, id: "advanced", label: "Advanced cleared" },
  { rank: 5, id: "exam", label: "Final exam passed" },
];
const QUIZ_STAGES = [
  { id: "beginner", name: "Beginner" },
  { id: "intermediate", name: "Intermediate" },
  { id: "advanced", name: "Advanced" },
  { id: "exam", name: "Final exam" },
];

function summariseQuiz(rows) {
  const subjects = new Map();
  let last = 0;
  rows.forEach((a) => {
    const key = `${a.streamId}/${a.year}/${a.subjectId}`;
    if (!subjects.has(key)) {
      subjects.set(key, { streamId: a.streamId, year: a.year, subjectId: a.subjectId, stages: {} });
    }
    const subject = subjects.get(key);
    const slot = subject.stages[a.stage] || (subject.stages[a.stage] = { tries: 0, passed: false, best: 0, total: a.total });
    slot.tries += 1;
    slot.passed = slot.passed || a.passed;
    if (a.score >= slot.best) { slot.best = a.score; slot.total = a.total; }
    if (a.at && a.at > last) last = a.at;
  });

  const rankOf = (subject) => {
    const s = subject.stages;
    if (s.exam?.passed) return 5;
    if (s.advanced?.passed) return 4;
    if (s.intermediate?.passed) return 3;
    if (s.beginner?.passed) return 2;
    return 1;
  };
  const list = [...subjects.values()].map((s) => ({ ...s, rank: rankOf(s) }));
  return {
    subjects: list,
    rank: rows.length ? Math.max(...list.map((s) => s.rank)) : 0,
    attempts: rows.length,
    examsPassed: list.filter((s) => s.stages.exam?.passed).length,
    last,
  };
}

function AdminQuizPage({ users, onUpdateUser }) {
  const [attempts, setAttempts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [rankFilter, setRankFilter] = useState("all");
  const [open, setOpen] = useState("");

  const load = async () => {
    setBusy(true);
    setError("");
    try {
      setAttempts(await fetchAllAttempts());
    } catch (err) {
      setError(err?.message || "Could not read quiz attempts.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { load(); }, []);

  const byUser = useMemo(() => {
    const map = new Map();
    (attempts || []).forEach((a) => {
      if (!map.has(a.userId)) map.set(a.userId, []);
      map.get(a.userId).push(a);
    });
    return map;
  }, [attempts]);

  const people = useMemo(() => users
    .filter((u) => u.role !== "admin" && (u.role === "student" || byUser.has(u.id)))
    .map((u) => ({ user: u, ...summariseQuiz(byUser.get(u.id) || []) }))
    .sort((a, b) => b.rank - a.rank || b.last - a.last), [users, byUser]);

  const term = search.trim().toLowerCase();
  const rows = people.filter((p) =>
    (rankFilter === "all" || QUIZ_RANKS[p.rank].id === rankFilter)
    && (!term || `${p.user.name} ${p.user.email}`.toLowerCase().includes(term)));

  const atLeast = (n) => people.filter((p) => p.rank >= n).length;
  const subjectName = (s) => subjectOf(s.streamId, s.year, s.subjectId)?.name || s.subjectId;
  const streamName = (s) => `${streamById(s.streamId)?.name || s.streamId} · Year ${s.year}`;
  const when = (ms) => (ms ? new Date(ms).toLocaleDateString("en-IN") : "—");

  const exportRows = () =>
    downloadCsv(timestampedName("dnyansetu-quiz-results"), rows, [
      { header: "Name", value: (p) => p.user.name || "" },
      { header: "Email", value: (p) => p.user.email },
      { header: "Role", value: (p) => (p.user.role || "").toUpperCase() },
      { header: "Highest level", value: (p) => QUIZ_RANKS[p.rank].label },
      { header: "Subjects tried", value: (p) => p.subjects.length },
      { header: "Final exams passed", value: (p) => p.examsPassed },
      { header: "Total attempts", value: (p) => p.attempts },
      { header: "Last attempt", value: (p) => when(p.last) },
    ]);

  return (
    <div className="dash-grid">
      <div className="card" style={{ gridColumn: "1 / -1" }}>
        <div className="admin-section-head">
          <div>
            <h3><BarChart3 size={20} /> Quiz results</h3>
            <p className="dash-meta">Who has taken the practice tests and the highest level each student has cleared.</p>
          </div>
          <div className="admin-signin-tools">
            <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={busy}>
              {busy ? <><Loader2 size={15} className="spin" /> Loading…</> : <><RefreshCw size={15} /> Refresh</>}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={exportRows} disabled={rows.length === 0}>
              <FileDown size={15} /> Export to Excel
            </button>
          </div>
        </div>

        <div className="admin-stat-row">
          {[
            { label: "Took a test", value: atLeast(1), tone: "total" },
            { label: "Beginner cleared", value: atLeast(2) },
            { label: "Intermediate cleared", value: atLeast(3) },
            { label: "Advanced cleared", value: atLeast(4) },
            { label: "Final exam passed", value: atLeast(5), tone: "ok" },
            { label: "Not started", value: people.filter((p) => p.rank === 0).length, tone: "warn" },
            { label: "Total attempts", value: attempts ? attempts.length : "—" },
          ].map((stat) => (
            <div key={stat.label} className={`admin-stat${stat.tone ? ` admin-stat--${stat.tone}` : ""}`}>
              <span className="admin-stat-label">{stat.label}</span>
              <strong className="admin-stat-value">{attempts ? stat.value : "—"}</strong>
            </div>
          ))}
        </div>

        <label style={{ display: "block", maxWidth: 420, marginTop: 16 }}>
          <span style={{ display: "block", fontSize: 12, marginBottom: 6, color: "var(--muted)" }}>Search students</span>
          <input
            className="field-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search quiz results"
          />
        </label>

        <div className="admin-signin-filter" role="group" aria-label="Filter by level" style={{ marginTop: 12 }}>
          {[{ id: "all", label: "Everyone" }, ...QUIZ_RANKS].map((r) => (
            <button
              key={r.id}
              type="button"
              className={`btn btn-xs ${rankFilter === r.id ? "btn-primary" : "btn-outline"}`}
              aria-pressed={rankFilter === r.id}
              onClick={() => setRankFilter(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>

        {error && <p className="upload-error">{error}</p>}

        {!attempts && busy ? (
          <p className="notes-loading"><Loader2 size={18} className="spin" /> Reading quiz attempts…</p>
        ) : rows.length === 0 ? (
          <p className="resource-empty" style={{ margin: 0 }}>No students in this list.</p>
        ) : (
          <AdminTable
            rows={rows}
            rowKey={(p) => p.user.id}
            empty="No students in this list."
            columns={[
              adminCols.person((p) => p.user),
              {
                header: "Level",
                className: "no-label",
                cell: (p) => <span className={`quiz-rank-tag quiz-rank-${QUIZ_RANKS[p.rank].id}`}>{QUIZ_RANKS[p.rank].label}</span>,
              },
              { header: "Subjects", cell: (p) => p.subjects.length },
              { header: "Attempts", cell: (p) => p.attempts },
              { header: "Last quiz", cell: (p) => when(p.last) },
              adminCols.status((p) => p.user),
              {
                header: "Details",
                className: "no-label is-actions",
                cell: (p) => (p.subjects.length > 0 ? (
                  <button type="button" className="btn btn-xs btn-outline" aria-expanded={open === p.user.id} onClick={() => setOpen(open === p.user.id ? "" : p.user.id)}>
                    {open === p.user.id ? "Hide" : "Details"}
                  </button>
                ) : <span className="admin-table-muted">—</span>),
              },
              adminCols.block(onUpdateUser, (p) => p.user),
            ]}
            renderAfter={(p) => open === p.user.id && (
              <div className="admin-quiz-subjects">
                {p.subjects.map((s) => (
                  <div className="admin-quiz-subject" key={`${s.streamId}/${s.year}/${s.subjectId}`}>
                    <div className="admin-quiz-subject-name">
                      <strong>{subjectName(s)}</strong>
                      <small>{streamName(s)}</small>
                    </div>
                    <div className="admin-quiz-stages">
                      {QUIZ_STAGES.map((st) => {
                        const slot = s.stages[st.id];
                        const state = !slot ? "none" : slot.passed ? "passed" : "tried";
                        return (
                          <span key={st.id} className={`admin-quiz-stage admin-quiz-stage--${state}`}>
                            <b>{st.name}</b>
                            {!slot
                              ? "Not tried"
                              : `${slot.passed ? "Cleared" : "Not cleared"} · best ${slot.best}/${slot.total} · ${slot.tries} tr${slot.tries === 1 ? "y" : "ies"}`}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          />
        )}
      </div>
    </div>
  );
}

function AdminPortal({ users, onUpdateUser, onDeleteUser, search: shellSearch }) {
  const [ownSearch, setOwnSearch] = useState("");
  /* The dashboard's top-bar search drives this list; without it, a box below. */
  const search = shellSearch ?? ownSearch;
  const setSearch = setOwnSearch;
  const [statusFilter, setStatusFilter] = useState("all");

  const term = search.trim().toLowerCase();
  const matches = (u) =>
    (statusFilter === "all" || (statusFilter === "restricted" ? u.restricted : !u.restricted))
    && (!term || `${u.name} ${u.email} ${u.city || ""}`.toLowerCase().includes(term));

  /* Each role gets its own table. Mixing them made it hard to answer the two
     questions an administrator actually has: who are my students, and who are
     my teaching staff. */
  const students = users.filter((u) => u.role === "student" && matches(u));
  const faculty = users.filter((u) => u.role === "faculty" && matches(u));
  const staff = users.filter((u) => u.role === "staff" && matches(u));
  const admins = users.filter((u) => u.role === "admin" && matches(u));

  const activeUsers = users.filter((u) => !u.restricted).length;
  const blockedUsers = users.filter((u) => u.restricted).length;

  const exportColumns = [
    { header: "Name", value: (u) => u.name },
    { header: "Email", value: (u) => u.email },
    { header: "Phone", value: (u) => u.phone || "" },
    { header: "Role", value: (u) => (u.role || "").toUpperCase() },
    { header: "City", value: (u) => u.city || "" },
    { header: "College", value: (u) => u.college || "" },
    { header: "Degree", value: (u) => u.degree || "" },
    { header: "Branch", value: (u) => u.branch || u.department || "" },
    { header: "Status", value: (u) => (u.restricted ? "RESTRICTED" : "ACTIVE") },
    { header: "Joined", value: (u) => (u.joined ? new Date(u.joined).toLocaleDateString("en-IN") : "") },
  ];

  const exportRows = (rows, label) =>
    downloadCsv(timestampedName(`dnyansetu-${label}`), rows, exportColumns);

  /* One compact row per account: name, role, status and the actions side by
     side, so a long list fits on screen. Phones fold each row (see .admin-table). */
  const renderPeople = (rows, label) => (
    <AdminTable
      rows={rows}
      empty={term || statusFilter !== "all" ? `No ${label} match this search.` : `No ${label} yet.`}
      columns={[
        adminCols.person(),
        adminCols.role(),
        adminCols.status(),
        { header: "City", cell: (u) => u.city || "—" },
        {
          header: "Notes",
          cell: (u) => (u.notesLastOpenedAt ? `Opened ${new Date(u.notesLastOpenedAt).toLocaleDateString("en-IN")}` : "Not opened"),
        },
        { header: "Joined", cell: (u) => (u.joined ? new Date(u.joined).toLocaleDateString("en-IN") : "—") },
        {
          header: "Actions",
          className: "no-label is-actions",
          cell: (u) => (u.role === "admin" ? <span className="admin-table-muted">—</span> : (
            <span className="admin-table-actions">
              <button
                type="button"
                className={`btn btn-xs ${u.restricted ? "btn-primary" : "btn-outline"}`}
                aria-label={u.restricted ? `Unblock ${u.name}` : `Block ${u.name}`}
                onClick={() => onUpdateUser({ ...u, restricted: !u.restricted })}
              >
                {u.restricted ? <><UserCheck size={13} /> Unblock</> : <><Ban size={13} /> Block</>}
              </button>
              <button type="button" className="btn btn-xs btn-outline" aria-label={`Delete ${u.name}`} onClick={() => onDeleteUser(u.id)}>
                <Trash2 size={13} /> Delete
              </button>
            </span>
          )),
        },
      ]}
    />
  );

  const section = (title, rows, label, Icon) => (
    <div className="card" style={{ gridColumn: "1 / -1" }}>
      <div className="admin-section-head">
        <h3><Icon size={18} /> {title} ({rows.length})</h3>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => exportRows(rows, label)}
          disabled={rows.length === 0}
        >
          <FileDown size={15} /> Export to Excel
        </button>
      </div>
      {renderPeople(rows, label)}
    </div>
  );

  return (
    <div className="dash-grid">
      <div className="ak-overview" style={{ gridColumn: "1 / -1" }}><AdminOverview users={users} /></div>

      <RestrictedAccountsPanel users={users} onUpdateUser={onUpdateUser} />

      <div style={{ gridColumn: "1 / -1" }} className="card">
        <div>
          <h3><Shield size={20} /> User Directory &amp; Access Control Desk</h3>
          <p className="dash-meta">Monitor accounts and keep the platform secure.</p>
        </div>

        <div className="admin-stat-row">
          {[
            { label: "Total", value: users.length, tone: "total" },
            { label: "Students", value: users.filter((u) => u.role === "student").length },
            { label: "Faculty", value: users.filter((u) => u.role === "faculty").length },
            { label: "Staff", value: users.filter((u) => u.role === "staff").length },
            { label: "Active", value: activeUsers, tone: "ok" },
            { label: "Restricted", value: blockedUsers, tone: blockedUsers ? "warn" : undefined },
          ].map((stat) => (
            <div key={stat.label} className={`admin-stat${stat.tone ? ` admin-stat--${stat.tone}` : ""}`}>
              <span className="admin-stat-label">{stat.label}</span>
              <strong className="admin-stat-value">{stat.value}</strong>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          <label style={{ display: shellSearch === undefined ? "block" : "none", maxWidth: 420 }}>
            <span style={{ display: "block", fontSize: 12, marginBottom: 6, color: "var(--muted)" }}>Search all accounts</span>
            <input
              className="field-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email or city"
              aria-label="Search users"
            />
          </label>
          <div className="admin-signin-filter" role="group" aria-label="Filter by status" style={{ marginTop: 10 }}>
            {[["all", "All"], ["active", `Active (${activeUsers})`], ["restricted", `Restricted (${blockedUsers})`]].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`btn btn-xs ${statusFilter === id ? "btn-primary" : "btn-outline"}`}
                aria-pressed={statusFilter === id}
                onClick={() => setStatusFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <SignInListPanel users={users} onUpdateUser={onUpdateUser} />

      {section("Students", students, "students", GraduationCap)}
      {section("Faculty", faculty, "faculty", NotebookPen)}
      {section("Staff", staff, "staff", Briefcase)}

      {admins.length > 0 && section("Administrator", admins, "administrators", Shield)}
    </div>
  );
}

/* The top of the administrator's dashboard: the headline numbers, a sign-up
   chart with a Day / Week / Month / Year switch, and the active-accounts ring. */
function AdminOverview({ users }) {
  const [range, setRange] = useState("month");
  const joined = users.map((u) => u.joined).filter(Boolean);
  const total = users.length;
  const active = users.filter((u) => !u.restricted).length;
  const blocked = total - active;
  const waiting = users.filter((u) => needsApproval(u.role) && u.approvalStatus === "pending").length;
  const newThisMonth = bucketCounts(joined, "month").at(-1).value;
  const growth = { pct: null, label: newThisMonth === 1 ? "1 joined this month" : `${newThisMonth} joined this month` };
  const pct = total ? Math.round((active / total) * 100) : 0;
  return (
    <>
      <PillTabs value={range} onChange={setRange} options={[["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]]} />
      <StatRow>
        <StatTile dark label="Total accounts" value={total.toLocaleString("en-IN")} delta={growth} />
        <StatTile label="Active accounts" value={active.toLocaleString("en-IN")} note={`${pct}% of all accounts`} />
        <StatTile label="New this month" value={newThisMonth} delta={monthDelta(joined)} />
        <StatTile label="Waiting for approval" value={waiting} note="faculty, staff & scholarship admin" />
      </StatRow>
      <div className="ak-row">
        <BarCard title="New sign-ups" data={bucketCounts(joined, range)} empty="No sign-ups in this period." />
        <CalendarCard ring={{ title: "Active accounts", pct, note: `${blocked} restricted` }} />
      </div>
    </>
  );
}

const ADMIN_TITLES = {
  "admin-portal": "Dashboard",
  "admin-approvals": "Approvals",
  "admin-quiz": "Quiz results",
  "admin-projects": "Student projects",
  "admin-feedback": "Feedback",
  "admin-content": "Scholarships & notices",
};

/* Sidebar + top bar around every admin page (main admin and scholarship admin). */
function AdminFrame({ view, go, user, onHome, onLogout, pendingCount, search, onSearch, children }) {
  const main = user.role === "admin";
  const feedbackNew = useFeedbackCount(main);
  const nav = main ? [
    { id: "admin-portal", label: "Dashboard", icon: LayoutDashboard, onClick: () => go("admin-portal") },
    { id: "admin-approvals", label: "Approvals", icon: BadgeCheck, badge: pendingCount, onClick: () => go("admin-approvals") },
    { id: "admin-quiz", label: "Quiz results", icon: BarChart3, onClick: () => go("admin-quiz") },
    { id: "admin-projects", label: "Student projects", icon: Code2, onClick: () => go("admin-projects") },
    { id: "admin-feedback", label: "Feedback", icon: MessageSquare, badge: feedbackNew, onClick: () => go("admin-feedback") },
    { id: "admin-content", label: "Scholarships & notices", icon: Coins, onClick: () => go("admin-content") },
    { id: "raktsetu", label: "RaktSetu admin", icon: Droplet, href: "/raktsetu/admin" },
  ] : [
    { id: "admin-content", label: "Scholarships & notices", icon: Coins, onClick: () => go("admin-content") },
  ];
  return (
    <AdminShell
      brand="DnyanSetu"
      tag={main ? "Admin" : "Scholarship"}
      nav={nav}
      active={view}
      title={ADMIN_TITLES[view] || "Admin"}
      user={user}
      onLogout={onLogout}
      footer={[{ id: "home", label: "Website home", icon: Home, onClick: onHome }]}
      promo={main ? { title: "RaktSetu admin", text: "Blood requests, reports and the moderation log.", button: "Open", href: "/raktsetu/admin" } : undefined}
      bell={main ? { label: "Approvals waiting", count: pendingCount, onClick: () => go("admin-approvals") } : undefined}
      search={view === "admin-portal" ? search : undefined}
      onSearch={view === "admin-portal" ? onSearch : undefined}
      searchPlaceholder="Search accounts…"
    >
      {children}
    </AdminShell>
  );
}

/* Left sidebar for a signed-in teacher: the same links the top bar offered. */
const FACULTY_TITLES = {
  profile: "My Profile",
  "faculty-portal": "Faculty Studio",
  notes: "Subject Notes",
  quiz: "Quiz & Practice",
  pyq: "Question Papers",
  scholarships: "Scholarships",
  projects: "Projects",
};

function FacultyFrameIf({ on, view, go, user, onHome, onLogout, children }) {
  const [bellOpen, setBellOpen] = useState(false);
  const { items: bellItems, unread, seen, markAllRead } = useNotifications(user, on);
  if (!on) return children;
  const openBellItem = (it) => {
    setBellOpen(false);
    if (it.kind === "note") go("notes");
    else if (it.kind === "blood") window.location.href = RAKTSETU_APP_URL;
    else onHome();
  };
  const role = user.role;
  const home = role === "student"
    ? { id: "profile", label: "My Profile", icon: User, onClick: () => go("profile") }
    : { id: "faculty-portal", label: role === "staff" ? "My Profile" : "Faculty Studio", icon: LayoutDashboard, onClick: () => go("faculty-portal") };
  const nav = [
    home,
    ...(role !== "staff" ? [{ id: "notes", label: "Subject Notes", icon: NotebookPen, onClick: () => go("notes") }] : []),
    ...(role === "student" ? [{ id: "quiz", label: "Quiz & Practice", icon: BarChart3, onClick: () => go("quiz") }] : []),
    ...(role !== "staff" ? [
      { id: "pyq", label: "Question Papers", icon: ScrollText, onClick: () => go("pyq") },
      { id: "scholarships", label: "Scholarships", icon: Coins, onClick: () => go("scholarships") },
      { id: "projects", label: "Projects", icon: Code2, onClick: () => go("projects") },
    ] : []),
    { id: "raktsetu", label: "RaktSetu", icon: Droplet, href: RAKTSETU_APP_URL },
  ];
  return (
    <AdminShell
      brand="DnyanSetu"
      tag={role === "student" ? "Student" : role === "staff" ? "Staff" : "Faculty"}
      nav={nav}
      active={view}
      title={view === "faculty-portal" && role === "staff" ? "My Profile" : (FACULTY_TITLES[view] || "DnyanSetu")}
      user={user}
      onLogout={onLogout}
      footer={[{ id: "home", label: "Website home", icon: Home, onClick: onHome }]}
      bell={{
        label: unread ? `${unread} new notifications` : "Notifications",
        count: unread,
        open: bellOpen,
        onClick: () => setBellOpen((o) => !o),
        panel: <NotificationPanel items={bellItems} seen={seen} onPick={openBellItem} onMarkAll={markAllRead} onClose={() => setBellOpen(false)} />,
      }}
    >
      {children}
    </AdminShell>
  );
}

/* =============================== Top Nav Bar ============================== */

function TopNavApp({ view, go, onHome, onLogout, user, pendingCount = 0 }) {
  const hasFullName = Boolean(user.name && user.name.trim().includes(" "));
  const initials = hasFullName
    ? (user.name || "User")
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const isStudent = user.role === "student";
  const isStaffOnly = user.role === "staff";
  const isScholarshipAdmin = user.role === "scholarship";

  /* When the links do not all fit, a slide bar under them shows there is
     more to the right and can be dragged. Drawn by hand because phones and
     many laptops hide native scrollbars until you are already scrolling.
     A mouse wheel scrolls the links sideways too. */
  const navRef = useRef(null);
  const railRef = useRef(null);
  const [rail, setRail] = useState(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const measure = () => {
      const { scrollWidth: sw, clientWidth: cw, scrollLeft: sl } = nav;
      setRail(sw > cw + 1
        ? { width: (cw / sw) * 100, left: (sl / sw) * 100, atStart: sl <= 1, atEnd: sl + cw >= sw - 1 }
        : null);
    };
    const onWheel = (e) => {
      if (nav.scrollWidth <= nav.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      nav.scrollLeft += e.deltaY;
    };
    measure();
    nav.addEventListener("scroll", measure, { passive: true });
    nav.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => {
      nav.removeEventListener("scroll", measure);
      nav.removeEventListener("wheel", onWheel);
      observer.disconnect();
    };
  }, [user.role]);

  /* The arrows move the links most of a screen at a time. */
  const slideNav = (direction) => {
    const nav = navRef.current;
    if (nav) nav.scrollBy({ left: direction * Math.max(120, nav.clientWidth * 0.6), behavior: "smooth" });
  };

  /* Drag the thumb, or tap the bar to jump there. */
  const onRailPointerDown = (e) => {
    const nav = navRef.current;
    const track = railRef.current;
    if (!nav || !track) return;
    e.preventDefault();
    const ratio = nav.scrollWidth / track.clientWidth;
    if (!e.target.closest(".app-nav-thumb")) {
      const box = track.getBoundingClientRect();
      nav.scrollLeft = (e.clientX - box.left) * ratio - nav.clientWidth / 2;
    }
    const startX = e.clientX;
    const startScroll = nav.scrollLeft;
    const move = (ev) => { nav.scrollLeft = startScroll + (ev.clientX - startX) * ratio; };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  return (
    <header className="app-header">
      <div className="app-header-inner">
        {/* The logo opens the public home page, like the Home link — still signed in. */}
        <button className="app-brand" type="button" onClick={onHome} title="DnyanSetu home">
          <span className="app-brand-mark">
            <BrandLogo variant="mark" />
          </span>
          <span className="app-brand-name">DnyanSetu</span>
          <span className="app-brand-divider" aria-hidden="true" />
          <CollegeCrest size={36} className="app-brand-crest" />
          <span className="app-brand-college">
            <strong>{INSTITUTION.short}</strong>
          </span>
          <span className="app-brand-college-short" aria-hidden="true">CSM</span>
        </button>

        {/* Signing in used to be a one-way door: the header offered nothing but
            the account's own portal, so a student had no route back to the
            notes library, the practice tests or the landing page short of the
            browser's back button. Every destination the account may open is
            listed here instead. */}
        <div className={`app-nav-wrap${rail ? " has-rail" : ""}`}>
        <nav className="app-navigation" aria-label="Application navigation" ref={navRef}>
          {/* The public home page, still signed in (see browsingHome in App). */}
          <button type="button" className="app-nav-item" onClick={onHome}>
            Home
          </button>

          {isStudent && (
            <button type="button" className={`app-nav-item ${view === "profile" ? "active" : ""}`} onClick={() => go("profile")}>
              Profile
            </button>
          )}

          {isStaffRole(user.role) && (
            <button type="button" className={`app-nav-item ${view === "faculty-portal" ? "active" : ""}`} onClick={() => go(homeViewFor(user))}>
              {user.role === "staff" ? "My Profile" : "Faculty Studio"}
            </button>
          )}

          {isScholarshipAdmin && (
            <button type="button" className={`app-nav-item ${view === "admin-content" ? "active" : ""}`} onClick={() => go("admin-content")}>
              Scholarships &amp; Notices
            </button>
          )}

          {user.role === "admin" && (
            <button type="button" className="app-nav-item" onClick={() => go("admin-portal")}>
              Admin dashboard
              {pendingCount > 0 && <span className="app-nav-count" aria-label={`${pendingCount} waiting`}>{pendingCount}</span>}
            </button>
          )}

          {!isStaffOnly && !isScholarshipAdmin && (
            <button type="button" className={`app-nav-item ${view === "notes" ? "active" : ""}`} onClick={() => go("notes")}>
              Subject Notes
            </button>
          )}

          {(isStudent || user.role === "admin") && (
            <button type="button" className={`app-nav-item ${view === "quiz" ? "active" : ""}`} onClick={() => go("quiz")}>
              Quiz &amp; Practice
            </button>
          )}

          {!isStaffOnly && !isScholarshipAdmin && (
            <button type="button" className={`app-nav-item ${view === "pyq" ? "active" : ""}`} onClick={() => go("pyq")}>
              Question Papers
            </button>
          )}

          {!isStaffOnly && (
            <button type="button" className={`app-nav-item ${view === "scholarships" ? "active" : ""}`} onClick={() => go("scholarships")}>
              Scholarships
            </button>
          )}

          {!isScholarshipAdmin && !isStaffOnly && (
            <button type="button" className={`app-nav-item ${view === "projects" ? "active" : ""}`} onClick={() => go("projects")}>
              Projects
            </button>
          )}

          {/* Student Dev Hub: its own page on the same domain. */}
          {(isStudent || user.role === "admin") && (
            <a className="app-nav-item" href="/devhub">
              Dev Hub
            </a>
          )}

          {/* A separate app on the same domain and session, so a plain link
              opens it already signed in. */}
          {!isScholarshipAdmin && (
            <a className="app-nav-item" href={RAKTSETU_APP_URL}>
              RaktSetu
            </a>
          )}
        </nav>
        {rail && (
          <>
            <button
              type="button"
              className="app-nav-arrow app-nav-arrow--left"
              onClick={() => slideNav(-1)}
              disabled={rail.atStart}
              aria-label="Show earlier links"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="app-nav-arrow app-nav-arrow--right"
              onClick={() => slideNav(1)}
              disabled={rail.atEnd}
              aria-label="Show more links"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
        {rail && (
          <div className="app-nav-rail" ref={railRef} onPointerDown={onRailPointerDown} aria-hidden="true">
            <span className="app-nav-thumb" style={{ width: `${rail.width}%`, left: `${rail.left}%` }} />
          </div>
        )}
        </div>

        <div className="app-header-right">
          {/* No menu for any role: the only destination it ever held was the
              user's own space, which the navigation already covers, so the
              avatar is a badge and sign-out sits beside it. */}
          {!isScholarshipAdmin && (
            <button
              type="button"
              className="header-profile-button"
              onClick={() => go(homeViewFor(user))}
              title="Open your profile"
            >
              <span className="header-avatar">
                {hasFullName ? initials : <User size={15} />}
              </span>
              <span className="header-user-info">
                <strong>{user.name || "User"}</strong>
                <small>{user.role}</small>
              </span>
            </button>
          )}

          <InstallAppButton compact />

          <button type="button" className="header-logout" onClick={onLogout} title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}

/* ===================================== App Root ===================================== */

export default function App() {
  /* College notifications' worker, registered quietly (no prompt) so a tap
     on "Get notifications" is quick and tapped notifications open a page. */
  useEffect(() => { ensureSiteWorker(); }, []);
  const auth = useAuth();
  /* The address the page was opened on: /login, /signup, /staff, /terms and
     /privacy open straight onto that page. */
  const [route] = useState(initialRoute);
  const [view, setView] = useState(route.view);
  const [authMode, setAuthMode] = useState(route.authMode || "login");
  /* Which side of the door the auth screen opens on: the header's own Log in /
     Get Started always mean a student, while "Staff Login" in the nav is the
     only way to reach the Faculty / Admin tabs. */
  const [authRoleScope, setAuthRoleScope] = useState(route.scope || "student");
  /* Where to go after signing in, from /login?next=… (used by /raktsetu). */
  /* Set by the header's Home button: a signed-in account may look at the
     public landing page without being bounced back to its portal. Cleared
     when the account returns to its own dashboard, so a fresh visit to "/"
     still lands on the portal. */
  /* Kept per tab like the current page, so refreshing the landing page stays
     on the landing page instead of jumping to the portal. */
  const [browsingHome, setBrowsingHome] = useState(() => {
    try { return sessionStorage.getItem(HOME_KEY) === "1"; } catch { return false; }
  });
  useEffect(() => {
    try {
      if (browsingHome) sessionStorage.setItem(HOME_KEY, "1");
      else sessionStorage.removeItem(HOME_KEY);
    } catch { /* storage blocked — a refresh just returns to the portal */ }
  }, [browsingHome]);
  const [pendingNext, setPendingNext] = useState(
    () => safeNext(new URLSearchParams(window.location.search).get("next") || ""),
  );
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [booting, setBooting] = useState(true);
  /* A Google sign-up the database refused (not a Gmail address) comes back
     with ?error_description=… in the address; say why, then tidy the URL. */
  const [notice, setNotice] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search + "&" + window.location.hash.replace(/^#/, ""));
      const why = params.get("error_description") || "";
      if (!why) return "";
      window.history.replaceState(window.history.state, "", window.location.pathname);
      return /gmail|database error saving new user/i.test(why) ? GMAIL_ONLY_MESSAGE : why;
    } catch {
      return "";
    }
  });
  /* The members-only page a signed-out visitor tried to open, so signing in
     takes them there instead of dumping them on their profile. */
  const [pendingPage, setPendingPage] = useState(null);
  const [adminSearch, setAdminSearch] = useState("");
  /* Faculty/staff picked on the staff page, carried to the terms screen for a
     brand-new Google account. */
  const [pendingRole, setPendingRole] = useState("");
  /* "idle" | "checking" | "held" | "denied" — the administrator desk opens in
     one window at a time. */
  const adminLockIdRef = useRef("current");
  const [adminLock, setAdminLock] = useState("idle");
  /* Bumped to re-run the admin claim: a periodic retry while refused, or an
     explicit "use it here" take-over. */
  const [adminClaimTry, setAdminClaimTry] = useState(0);
  const adminForceRef = useRef(false);
  const adminSessionRef = useRef(null);

  /* Language for the public-facing pages (landing, about, scholarships, and
     RaktSetu's landing page, which shares the same saved choice). The picker
     appears only until a language has been chosen; after that the choice
     sticks — across refreshes, new tabs and links from RaktSetu — until the
     visitor changes it with the EN / मराठी switch. */
  const [lang, setLangState] = useState(() => {
    try { return localStorage.getItem(LANG_KEY) === "mr" ? "mr" : "en"; } catch { return "en"; }
  });
  /* Asked once per visit: a refresh or moving between pages does not ask
     again, but closing the tab and opening the site afresh does. */
  const [cookieAnswered, setCookieAnswered] = useState(() => Boolean(readConsent()));
  const [askLang, setAskLang] = useState(() => {
    try { return sessionStorage.getItem(LANG_ASKED_KEY) !== "1"; } catch { return true; }
  });
  const savedLang = (() => {
    try { const v = localStorage.getItem(LANG_KEY); return v === "en" || v === "mr" ? v : ""; } catch { return ""; }
  })();
  const setLang = (value) => {
    setLangState(value);
    setAskLang(false);
    try { localStorage.setItem(LANG_KEY, value); } catch { /* storage blocked */ }
    try { sessionStorage.setItem(LANG_ASKED_KEY, "1"); } catch { /* storage blocked */ }
  };

  /* With no backend keys the app still runs, on the original seed data, so
     the interface can be worked on before the backend exists. Accounts,
     uploads and cross-device progress are the parts that need the real thing. */
  const demoMode = !isBackendConfigured;

  /* The browser's own history is the single source of truth for navigation —
     no parallel in-app stack to fall out of sync with it. navigateTo pushes a
     real entry, so the hardware/gesture back button and every in-app "Back"
     button (which both funnel through goBack) land on exactly the same
     screen the browser back button would. replaceView is for transitions
     where the previous screen should never come back (auth, after logout,
     after a session gets forced out) — it swaps the current entry instead of
     adding one.

     A page with its own internal drill-down (year -> subject -> level, for
     instance) registers a step-back function via registerPageBack; when one
     is registered it gets first refusal on every back gesture, and the
     top-level view only actually changes once that function has nothing left
     to unwind. */
  const pageBackRef = useRef(null);
  const registerPageBack = useCallback((fn) => { pageBackRef.current = fn; }, []);
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);

  /* Each in-app entry records how deep it is, so goBack knows whether there is
     an in-app page to return to at all. */
  const navigateTo = (next) => {
    window.history.pushState({ view: next, depth: (window.history.state?.depth || 0) + 1 }, "");
    setView(next);
    window.scrollTo(0, 0);
  };
  const replaceView = (next) => {
    window.history.replaceState({ view: next, depth: window.history.state?.depth || 0 }, "");
    setView(next);
  };
  /* This is the onBack a page falls through to once its own stepBack (the
     one registered in pageBackRef) has nothing left to unwind — so it must
     never consult pageBackRef itself, or a page whose stepBack ends by
     calling onBack() would call straight back into itself forever. Hardware
     back is the only caller that needs the pageBackRef check, and it makes
     that check directly in the popstate handler below. */
  const goBack = () => {
    /* Opened straight onto this page (a /terms link in a new tab, a bookmark,
       a refresh): there is nothing in-app behind it, and history.back() would
       either do nothing or leave the site. Go to the home page instead. */
    if ((window.history.state?.depth || 0) > 0) window.history.back();
    else replaceView("landing");
  };

  const redirectUser = (u, next = pendingNext) => {
    if (!u) return;
    /* Students follow the college YouTube channel once, right after the
       terms, before the portal opens. Any ?next= waits until they are done. */
    if (needsYtStep(u, demoMode)) {
      if (next) setPendingNext(next);
      replaceView("yt-subscribe");
      return;
    }
    /* A ?next= path (e.g. /raktsetu) is a separate app, so it gets a real page
       load; the session carries over. */
    if (next) {
      setPendingNext("");
      window.location.assign(next);
      return;
    }
    /* Straight back to whatever they were trying to open before signing in. */
    if (pendingPage && !isAwaitingApproval(u)) {
      const target = pendingPage;
      setPendingPage(null);
      setNotice("");
      replaceView(target);
      return;
    }
    replaceView(homeViewFor(u));
  };

  /* Pulls the signed-in user's profile, and for an admin the user directory
     too. Returns the profile so callers can redirect. */
  const loadForSession = useCallback(async (session) => {
    if (!session?.user) {
      setCurrentUser(null);
      setUsers([]);
      return null;
    }
    try {
      const profile = await fetchProfile(session.user.id);
      if (!profile) return null;

      if (profile.restricted || profile.status === "deleted") {
        await auth.signOut();
        setCurrentUser(null);
        setNotice("This account has been restricted. Please contact the administrator.");
        return null;
      }

      const full = normalizeStudentProfile(profile);
      setCurrentUser(full);
      if (full.role === "admin") {
        /* A denied directory read used to be swallowed here, so a broken admin
           profile looked identical to a platform with no users on it. Say what
           actually happened instead. */
        try {
          setUsers(await listProfiles());
        } catch (e) {
          console.error(e);
          setUsers([]);
          setNotice(
            "Signed in as administrator, but the user directory could not be read. " +
            "Check that this account's profile document has status 'active' and restricted 'false'.",
          );
        }
      }
      return full;
    } catch (err) {
      console.error("Could not load profile", err);
      return null;
    }
  }, [auth.signOut]);

  /* Runs once a user has just signed in (email, Google, or arriving at /login
     already signed in). Finishes a Google sign-up started on /signup, holds
     anyone who has not accepted the current terms at the terms screen, and
     otherwise sends them on. */
  const completeSignIn = async (profile) => {
    let current = profile;
    const intent = readOAuthIntent();
    clearOAuthIntent();
    const next = pendingNext || safeNext(intent?.next || "");

    /* Gmail addresses only — a work or school Google account is turned away
       (the database refuses new ones too, see migration 0020). */
    if (!isGmail(current.email)) {
      await auth.signOut();
      setCurrentUser(null);
      setAuthMode("login");
      setNotice(GMAIL_ONLY_MESSAGE);
      replaceView("auth");
      return;
    }

    /* The Admin tab's Google button is only for the one administrator
       address; any other Google account used there is signed straight out. */
    if (intent?.role === "admin" && current.role !== "admin") {
      await auth.signOut();
      setCurrentUser(null);
      setNotice("This Google account is not the administrator account. Use the Admin tab only with the administrator email.");
      replaceView("landing");
      return;
    }

    /* Same rule for Google: the tab the button was pressed on must match the
       account's role. A brand-new account has no role yet (it is picked when
       the terms are accepted), so it is left alone. */
    const googleMismatch = intent?.role && intent.role !== "admin" && current.termsAcceptedAt
      ? roleMismatchMessage(intent.role, current.role) : "";
    if (googleMismatch) {
      await auth.signOut();
      setCurrentUser(null);
      setUsers([]);
      setAuthMode("login");
      setAuthRoleScope(["faculty", "staff"].includes(intent.role) ? "staff" : "student");
      setNotice(googleMismatch);
      replaceView("auth");
      return;
    }

    if (!current.termsAcceptedAt && intent?.intent === "signup" && intent.termsAccepted) {
      const accepted = await acceptTerms(intent.role);
      if (accepted.success) {
        current = normalizeStudentProfile(await fetchProfile(current.id)) || current;
        setCurrentUser(current);
      }
    }

    if (!current.termsAcceptedAt) {
      if (next) setPendingNext(next);
      setPendingRole(needsApproval(intent?.role) ? intent.role : "");
      replaceView("accept-terms");
      return;
    }

    if (!current.trackingId) await seedNewProfile(current);
    redirectUser(current, next);
  };

  /* Boot: wait for Supabase to restore any saved session (or finish a Google
     redirect), then load the profile. */
  const bootedRef = useRef(false);
  const savingProfileRef = useRef(0);
  const lastProfileSaveRef = useRef(0);
  /* Wraps every save of the signed-in account so the live refresh knows. */
  const trackSave = async (job) => {
    savingProfileRef.current += 1;
    try { return await job(); } finally {
      savingProfileRef.current -= 1;
      lastProfileSaveRef.current = Date.now();
    }
  };
  useEffect(() => {
    if (bootedRef.current) return undefined;
    if (demoMode) {
      bootedRef.current = true;
      setUsers(SEED_USERS);
      setBooting(false);
      return undefined;
    }
    if (auth.loading) return undefined;
    bootedRef.current = true;

    (async () => {
      const profile = await loadForSession(auth.session);
      const intent = readOAuthIntent();
      /* A password-reset link also signs the user in; they stay on the auth
         screen until they have chosen the new password. */
      if (profile && !auth.recovery && (!profile.termsAcceptedAt || intent || route.view === "auth")) {
        /* Just back from Google, on /login while already signed in, or still
           owing the terms acceptance. */
        await completeSignIn(profile);
      } else if (!route.direct) {
        try {
          const saved = sessionStorage.getItem(VIEW_KEY);
          if (mayOpenView(saved, profile)) replaceView(saved);
        } catch { /* storage blocked — start on the landing page */ }
      }
      setBooting(false);
    })();
    return undefined;
  }, [demoMode, auth.loading, loadForSession]);

  /* Remembers the current page so a refresh returns to it. The auth screen is
     never stored: coming back to a login form you already completed is worse
     than coming back to the landing page. */
  useEffect(() => {
    if (booting) return;
    try {
      /* A 404 is never "where the reader was": remembering it made the home
         page itself show "Page not found" after one wrong address. */
      if (view === "auth" || view === "accept-terms" || view === "notfound") sessionStorage.removeItem(VIEW_KEY);
      else sessionStorage.setItem(VIEW_KEY, view);
    } catch { /* private mode or storage disabled — refresh just loses the spot */ }
  }, [view, booting]);

  /* Changes the administrator makes reach open tabs too, not only the next
     sign-in: this account is re-read every few seconds and whenever the tab
     comes back. A block signs the user out; anything else (an approval, a
     role change) updates the page in place. The admin's user list follows
     the same way. */
  const signedInId = currentUser?.id;
  const signedInRole = currentUser?.role;
  useLiveRefresh(async () => {
    const startedAt = Date.now();
    const latest = await fetchProfile(signedInId);
    if (!latest) return;
    /* A save made while this read was in flight (the faculty setup form, a
       profile edit) would be overwritten by the older copy just fetched, and
       the avatar/details would flicker back to blank. Skip; the next tick
       reads the saved copy. */
    if (savingProfileRef.current > 0 || lastProfileSaveRef.current >= startedAt) return;
    if (latest.restricted || latest.status === "deleted") {
      await auth.signOut();
      setCurrentUser(null);
      setUsers([]);
      replaceView("landing");
      setNotice("This account has been restricted. Please contact the administrator.");
      return;
    }
    setCurrentUser((prev) => (prev?.id === signedInId ? sameOr(normalizeStudentProfile(latest))(prev) : prev));
    if (signedInRole === "admin") setUsers(sameOr(await listProfiles()));
  }, !demoMode && Boolean(signedInId));

  /* Establishes the very first history entry once, then answers every
     hardware/gesture/browser back press from here on. A page's own
     registered step-back (see pageBackRef above) gets first refusal — it
     returns true if it unwound something locally and false once it has
     nothing left, so this never has to guess whether the gesture was
     actually handled. When it has nothing left, the entry the browser landed
     on names the view to show — read from event.state rather than
     re-deriving it, so this never needs to re-subscribe (and never
     re-pushes) on every view change. */
  /* Keeps the address bar on the real path for pages that have one. */
  useEffect(() => {
    const path = pathForView(view, authMode, authRoleScope, pendingNext);
    const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (path !== here) window.history.replaceState(window.history.state, "", path);
  }, [view, authMode, authRoleScope, pendingNext]);

  useEffect(() => {
    window.history.replaceState({ view: viewRef.current, depth: 0 }, "");
    const onPop = (e) => {
      if (pageBackRef.current?.()) {
        /* The physical back was absorbed by the page's own drill-down, so put
           the entry back — the browser's stack depth still has to match, and
           the top-level view never actually changed. */
        window.history.pushState({ view: viewRef.current, depth: (e.state?.depth || 0) + 1 }, "");
        return;
      }
      setView(e.state?.view || "landing");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /* Keeps this tab honest when the session ends elsewhere (a sign-out in
     another tab clears it here too) or a token expires. */
  const hadSessionRef = useRef(false);
  useEffect(() => {
    if (demoMode || booting) return;
    if (auth.session) {
      hadSessionRef.current = true;
      /* Another tab signed in as someone else: follow that account instead of
         showing this one's pages with the wrong session underneath. */
      const sid = auth.session.user?.id;
      if (sid && currentUser && currentUser.id !== sid) {
        loadForSession(auth.session).then((p) => replaceView(p ? homeViewFor(p) : "landing"));
      }
      return;
    }
    /* Only an actual sign-out, not a visitor who was never signed in. */
    if (!hadSessionRef.current) return;
    hadSessionRef.current = false;
    setCurrentUser(null);
    setUsers([]);
    if (!["auth", "terms", "privacy"].includes(viewRef.current)) replaceView("landing");
  }, [demoMode, booting, auth.session]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Claims the single administrator session for this window, and keeps it while
     the account stays signed in. A second window finds the lock held and is
     refused; if this one dies without releasing, the heartbeat stops and the
     lock goes stale so the next window can take over. */
  useEffect(() => {
    /* The main admin and the (approved) scholarship admin each open in one
       place at a time, on their own lock row. */
    const lockRole = currentUser?.role === "admin"
      || (currentUser?.role === "scholarship" && currentUser?.approvalStatus === "approved");
    if (demoMode || !lockRole) {
      setAdminLock("idle");
      return undefined;
    }
    const lockId = currentUser.role === "scholarship" ? "scholarship" : "current";
    adminLockIdRef.current = lockId;

    let cancelled = false;
    const sessionId = browserSessionId();
    adminSessionRef.current = sessionId;
    const force = adminForceRef.current;
    adminForceRef.current = false;
    if (adminClaimTry === 0) setAdminLock("checking");

    let beat;
    let retry;
    let unwatch = () => {};

    (async () => {
      const result = await claimAdminSession(currentUser.id, sessionId, { force, lockId });
      if (cancelled) return;

      if (!result.ok) {
        setAdminLock("denied");
        /* The other window may close any moment; look again shortly. */
        retry = setTimeout(() => setAdminClaimTry((n) => n + 1), 8000);
        return;
      }

      setAdminLock("held");
      beat = setInterval(() => beatAdminSession(currentUser.id, sessionId, lockId), HEARTBEAT_MS);
      /* Covers the race where two windows both saw an empty lock and both wrote:
         whichever write landed second owns it, and the other steps down. */
      unwatch = watchAdminSession(sessionId, () => {
        if (!cancelled) setAdminLock("denied");
      }, lockId);
    })();

    /* A closed tab releases immediately rather than waiting out the TTL. */
    const onLeave = () => releaseAdminSession(sessionId, lockId);
    window.addEventListener("pagehide", onLeave);

    return () => {
      cancelled = true;
      clearInterval(beat);
      clearTimeout(retry);
      unwatch();
      window.removeEventListener("pagehide", onLeave);
      releaseAdminSession(sessionId, lockId);
      adminSessionRef.current = null;
    };
  }, [currentUser?.role, currentUser?.id, currentUser?.approvalStatus, demoMode, adminClaimTry]);

  const takeOverAdminDesk = () => {
    adminForceRef.current = true;
    setAdminLock("checking");
    setAdminClaimTry((n) => n + 1);
  };

  /* Stamps the account when it opens the notes library, so the admin desk can
     show who has actually used it. Fire-and-forget; failure never blocks reading. */
  useEffect(() => {
    if (demoMode || view !== "notes" || !currentUser?.id) return;
    markNotesOpened(currentUser.id);
  }, [view, currentUser?.id, demoMode]);

  useEffect(() => {
    if (booting || !currentUser) return;
    const awaiting = isAwaitingApproval(currentUser);
    if ((view === "landing" && !browsingHome)
      || (awaiting && !["pending-approval", "terms", "privacy", "about", "notfound"].includes(view))
      || (!awaiting && view === "pending-approval")
      || (currentUser.role === "staff" && STUDY_PAGES.has(view))
      || (needsYtStep(currentUser, demoMode) && YT_GATED_VIEWS.has(view))
      || (view === "yt-subscribe" && !needsYtStep(currentUser, demoMode))
      || (!awaiting && currentUser.role === "scholarship" && !["admin-content", "landing", "about", "scholarships", "scholarship-reset", "auth", "accept-terms", "terms", "privacy", "notfound"].includes(view))) {
      replaceView(homeViewFor(currentUser));
    }
  }, [view, currentUser, booting, browsingHome, demoMode]);

  /* The administrator manages projects inside the dashboard ("Student
     projects"), never on the public page with the website header. */
  useEffect(() => {
    if (!booting && currentUser?.role === "admin" && view === "projects") replaceView("admin-projects");
  }, [view, booting, currentUser?.role]);

  /* Going back to one's own dashboard ends "browsing home"; visiting Notes or
     About from the landing page and pressing Back returns to the landing page. */
  useEffect(() => {
    if (!booting && currentUser && view === homeViewFor(currentUser)) setBrowsingHome(false);
  }, [view, booting, currentUser]);

  /* Re-reads the account so an approval shows up without signing in again. */
  const refreshApproval = useCallback(async () => {
    if (!currentUser?.id) return null;
    /* The offline demo has no administrator, so "Check approval status"
       approves at once there. Never reached on the live site. */
    if (demoMode) {
      const approved = { ...currentUser, approvalStatus: "approved" };
      setCurrentUser(approved);
      return approved;
    }
    const fresh = await fetchProfile(currentUser.id);
    if (!fresh) return null;
    const full = normalizeStudentProfile(fresh);
    setCurrentUser(sameOr(full));
    return full;
  }, [currentUser, demoMode]);

  const refreshUsers = async () => {
    try { setUsers(await listProfiles()); } catch (e) { console.error(e); }
  };

  /* Catches the cases the click guard cannot: a session that expired while the
     page was open, or the back button landing on a members-only view. */
  useEffect(() => {
    if (booting) return;
    if (MEMBERS_ONLY_PAGES.has(view) && !currentUser) {
      setPendingPage(view);
      setAuthMode("login");
      setNotice(view === "notes"
        ? "Please log in to download these notes. You will be taken straight to them after logging in."
        : "Please sign in with your registered email and password to open this.");
      replaceView("auth");
    }
  }, [view, currentUser, booting]);

  /* First-run setup for a new account: tracking id and profile summary. */
  const seedNewProfile = async (profile) => {
    const trackingId = profile.trackingId
      || generateTrackingId({ name: profile.name, city: profile.city, role: profile.role, existingUsers: [] });
    const patch = { ...profile, trackingId };
    if (profile.role === "student") {
      patch.summary = buildProfileSummary(patch);
      patch.recommendations = generateStudentRecommendations(patch);
    }
    try { await updateProfile(profile.id, patch); } catch (e) { console.error(e); }
  };

  const handleAuthSubmit = async (creds) => {
    const email = (creds.email || "").trim().toLowerCase();
    /* A fresh attempt: the banner from the last one must not linger over it. */
    setNotice("");

    /* Without the backend there are no accounts at all: the offline demo
       has no sign-in or sign-up (no demo passwords exist anywhere). */
    if (demoMode) {
      return { success: false, message: "Signing in needs the live site. The offline demo has no accounts." };
    }

    if (!email) {
      return { success: false, message: "Please use your registered email address to continue." };
    }

    if (creds.mode === "signup") {
      const result = await auth.signUpWithEmail({
        name: creds.name, email, password: creds.password, role: creds.role,
      });
      if (!result.success) return result;
      if (result.needsConfirmation) {
        setAuthMode("login");
        return result;
      }
      /* Seed the new profile while the sign-up session is live, then end it:
         logging in is a deliberate second step, so the new account lands on
         the Log in tab with a confirmation instead of going straight in.
         (Google sign-in stays one step.) */
      const profile = await loadForSession(result.session);
      if (profile) await seedNewProfile(profile);
      /* Faculty / staff stay signed in and go straight to the ID-card upload
         and "waiting for approval" screen. Logging in again later lands on
         the same screen until the administrator approves. */
      if (profile && isAwaitingApproval(profile)) {
        const full = normalizeStudentProfile((await fetchProfile(profile.id).catch(() => null)) || profile);
        setCurrentUser(full);
        setPendingPage(null);
        replaceView("pending-approval");
        return { success: true, message: "Account created. Upload your college ID card to finish." };
      }
      await auth.signOut();
      setCurrentUser(null);
      setUsers([]);
      setAuthMode("login");
      return {
        success: true,
        message: "Account created! Now log in with your email and password to continue.",
      };
    }

    const result = await auth.signInWithEmail({ email, password: creds.password });
    if (!result.success) return result;
    /* Each login tab opens only its own kind of account: a student email used
       on the Faculty tab is turned away instead of quietly opening as a student. */
    const peek = await fetchProfile(result.session.user.id).catch(() => null);
    const mismatch = peek?.termsAcceptedAt ? roleMismatchMessage(creds.role, peek.role) : "";
    if (mismatch) {
      await auth.signOut();
      setCurrentUser(null);
      setUsers([]);
      return { success: false, message: mismatch };
    }
    const profile = await loadForSession(result.session);
    if (!profile) return { success: false, message: "Signed in, but your profile could not be loaded. Please try again." };
    /* This was an email login, not a Google one: drop any Google choice left
       over from an earlier, unfinished "Continue with Google". */
    clearOAuthIntent();
    await completeSignIn(profile);
    return { success: true, message: "Login successful." };
  };

  const handleAcceptTerms = async () => {
    const result = await acceptTerms(pendingRole || currentUser?.role);
    if (!result.success) return result;
    const refreshed = normalizeStudentProfile(await fetchProfile(currentUser.id));
    setCurrentUser(refreshed);
    if (!refreshed.trackingId) await seedNewProfile(refreshed);
    redirectUser(refreshed);
    return { success: true };
  };

  const handleYtSubscribed = async () => {
    const updated = { ...currentUser, ytSubscribedAt: new Date().toISOString() };
    await handleProfileEdit(updated);
    redirectUser(updated);
  };

  const handleFacultySetupComplete = async (data) => {
    const trackingId = currentUser?.trackingId
      || generateTrackingId({ name: data.name, city: data.city, role: currentUser?.role || "faculty", existingUsers: [] });
    const updated = { ...currentUser, ...data, trackingId };
    setCurrentUser(updated);
    if (!demoMode) {
      try {
        await trackSave(() => updateProfile(updated.id, updated));
      } catch (e) {
        /* Stay on the form: moving on would let the next refresh bring the
           blank profile back and the details would look lost. */
        console.error(e);
        setNotice("Could not save your details. Please check your connection and press the button again.");
        return;
      }
    }
    replaceView("faculty-portal");
  };

  const handleProfileEdit = async (updatedU) => {
    setCurrentUser(updatedU);
    if (demoMode) {
      setUsers(users.map((u) => (u.id === updatedU.id ? updatedU : u)));
      return;
    }
    try {
      const saved = await trackSave(() => updateProfile(updatedU.id, updatedU));
      if (saved) {
        setCurrentUser(normalizeStudentProfile(saved));
      }
    } catch (err) {
      setNotice("Could not save your profile changes.");
    }
  };

  const handleUpdateUser = async (updatedU) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedU.id ? updatedU : u)));
    if (demoMode) return;
    try {
      await adminUpdateProfile(updatedU);
      setUsers(await listProfiles());
    } catch (err) {
      setNotice("Could not update that account.");
    }
  };

  const handleDeleteUser = async (userId) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (demoMode) return;
    try {
      await adminDeleteProfile(userId);
    } catch (err) {
      setNotice("Could not remove that account.");
      try { setUsers(await listProfiles()); } catch (e) { console.error(e); }
    }
  };

  const logout = async () => {
    /* Free the admin desk while still signed in — afterwards the database
       refuses the release and another device waits out the timeout. */
    if (adminSessionRef.current) await releaseAdminSession(adminSessionRef.current, adminLockIdRef.current).catch(() => {});
    if (!demoMode) await auth.signOut().catch(() => {});
    setCurrentUser(null);
    setUsers([]);
    setPendingPage(null);
    try { sessionStorage.removeItem(VIEW_KEY); } catch { /* ignore */ }
    try { sessionStorage.removeItem(HOME_KEY); } catch { /* ignore */ }
    setBrowsingHome(false);
    replaceView("landing");
  };

  /* Members-only pages bounce to the login tab instead of opening. Checked here
     rather than only on the card, so a deep link or a back-button jump lands in
     the same place. */
  const openPage = (page) => {
    if (MEMBERS_ONLY_PAGES.has(page) && !currentUser) {
      setPendingPage(page);
      setAuthMode("login");
      setNotice("Please sign in with your registered email and password to open this.");
      navigateTo("auth");
      return;
    }
    navigateTo(page);
  };

  if (booting) {
    return (
      <div className="arcsas">
        <Styles />
        <SplashScreen />
      </div>
    );
  }

  /* The header carries the only navigation a signed-in account has, so it rides
     along on every page reached from it — not just the three portals. It needs
     a user to render, so a signed-out visitor on an open page still sees none. */
  const isAppView = Boolean(currentUser)
    && ["profile", "faculty-portal", "notes", "quiz", "pyq", "scholarships", "projects"].includes(view);
  /* The administrator and the scholarship admin work inside the dashboard
     shell (sidebar + top bar) instead of the public header. */
  const inAdminShell = Boolean(currentUser) && ADMIN_VIEWS.has(view)
    && (currentUser.role === "admin" || currentUser.role === "scholarship");
  /* Students, teachers and staff get the same left sidebar instead of the top links. */
  const inFacultyShell = isAppView && ["student", "faculty", "staff"].includes(currentUser.role);

  return (
    <LangContext.Provider value={{ lang, setLang }}>
    <div className="arcsas">
      <Styles />

      {askLang && <LanguagePicker onChoose={setLang} current={savedLang} />}
      {/* Asked once per device, after signing in or when opened as the installed app. */}
      {/* Cookie / storage notice: once per device, after the language is chosen. */}
      {!askLang && !cookieAnswered && (
        <CookieConsent tr={makeTr(lang)} onAnswer={() => setCookieAnswered(true)} onOpenPrivacy={() => openPage("privacy")} />
      )}
      {!askLang && cookieAnswered && (currentUser || isStandalone()) && <NotificationPrompt tr={makeTr(lang)} signedIn={Boolean(currentUser)} />}
      {/* The install strip belongs to the landing page only; the header's
          download icon covers every other page. */}
      {!askLang && view === "landing" && <InstallAppButton variant="banner" />}

      {/* Without backend keys the app runs on seed data, which is easy to miss
          until a signup silently fails to persist. Say so plainly. */}
      {demoMode && view === "landing" && (
        <div className="app-notice app-notice--setup" role="status">
          <AlertTriangle size={15} />
          <span>
            Running on offline demo data — accounts and uploads are not saved yet.
            Add your Supabase and Cloudinary keys to <code>.env.local</code> to switch it on. See SUPABASE-SETUP.md.
          </span>
        </div>
      )}

      {/* Backend problems surface here rather than in a silent console log. */}
      {notice && view !== "auth" && (
        <div className="app-notice" role="status">
          <AlertTriangle size={15} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}

      {isAppView && !inFacultyShell && (
        <TopNavApp
          view={view}
          go={navigateTo}
          onHome={() => { setBrowsingHome(true); navigateTo("landing"); }}
          onLogout={logout}
          user={currentUser}
          pendingCount={currentUser.role === "admin"
            ? users.filter((u) => needsApproval(u.role) && u.approvalStatus === "pending").length
            : 0}
        />
      )}

      {/* A crash in one page shows a "try again" card there; the header and
          the rest of the site keep working. Changing page clears it. */}
      <FacultyFrameIf
        on={inFacultyShell}
        view={view}
        go={navigateTo}
        user={currentUser}
        onHome={() => { setBrowsingHome(true); navigateTo("landing"); }}
        onLogout={logout}
      >
      <ErrorBoundary resetKey={view} inline>
        {view === "landing" && (
          <Landing
            goAuth={(m, scope) => {
              if (currentUser) { navigateTo(homeViewFor(currentUser)); return; }
              setAuthMode(m); setAuthRoleScope(scope || "student"); navigateTo("auth");
            }}
            onOpenAbout={() => navigateTo("about")}
            onOpenPage={openPage}
            user={currentUser}
            onOpenDashboard={() => navigateTo(homeViewFor(currentUser))}
          />
        )}
        {view === "about" && <AboutPage onBack={goBack} />}
        {view === "pyq" && <PyqPage onBack={goBack} />}
        {(view === "privacy" || view === "terms") && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading…</div>}>
            <LegalPage kind={view} onBack={goBack} />
          </Suspense>
        )}
        {view === "notes" && currentUser?.role === "student" && !currentUser.stream && (
          <StudentProfileSetup
            profile={currentUser}
            onComplete={async (data) => { await handleProfileEdit({ ...currentUser, ...data }); }}
            onHome={() => { setBrowsingHome(true); navigateTo("landing"); }}
            onSignOut={logout}
          />
        )}
        {view === "notes" && currentUser && !(currentUser.role === "student" && !currentUser.stream) && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading notes…</div>}>
            <NotesPage
              onBack={goBack}
              onRegisterBack={registerPageBack}
              user={currentUser}
              UploadModal={currentUser?.role === "admin" ? NoteUploadModal : null}
            />
          </Suspense>
        )}
        {view === "quiz" && currentUser && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading practice tests…</div>}>
            <QuizPage onBack={goBack} onRegisterBack={registerPageBack} user={currentUser} />
          </Suspense>
        )}
        {view === "scholarships" && <ScholarshipsPage onBack={goBack} onRegisterBack={registerPageBack} profile={currentUser} />}
        {view === "auth" && (
          <AuthScreen
            mode={authMode}
            setMode={setAuthMode}
            roleScope={authRoleScope}
            onSubmit={handleAuthSubmit}
            notice={notice}
            onClearNotice={() => setNotice("")}
            goLanding={() => { setPendingNext(""); replaceView("landing"); }}
            next={pendingNext}
            demoMode={demoMode}
          />
        )}
        {view === "accept-terms" && currentUser && (
          <AcceptTermsScreen user={currentUser} onAccept={handleAcceptTerms} onSignOut={logout} />
        )}
        {view === "yt-subscribe" && currentUser && (
          <YtSubscribeScreen user={currentUser} onDone={handleYtSubscribed} onSignOut={logout} />
        )}
        {view === "pending-approval" && currentUser && (
          <PendingApprovalScreen user={currentUser} onRefresh={refreshApproval} onSignOut={logout} />
        )}
        {view === "student-setup" && currentUser && (
          <StudentProfileSetup
            profile={currentUser}
            onComplete={async (data) => { await handleProfileEdit({ ...currentUser, ...data }); replaceView("profile"); }}
            onHome={() => { setBrowsingHome(true); navigateTo("landing"); }}
            onSignOut={logout}
          />
        )}
        {view === "faculty-setup" && currentUser && <FacultyProfileSetup profile={currentUser} onComplete={handleFacultySetupComplete} onHome={() => { setBrowsingHome(true); navigateTo("landing"); }} onSignOut={logout} />}
        {view === "profile" && currentUser?.role === "student" && (
          <StudentProfile profile={currentUser} onSaveProfile={handleProfileEdit} onOpenProjects={() => navigateTo("projects")} />
        )}
        {view === "faculty-portal" && currentUser && (
          <FacultyPortal profile={currentUser} onSaveProfile={handleProfileEdit} />
        )}
        {ADMIN_VIEWS.has(view) && (inAdminShell ? (
          <AdminFrame
            view={view}
            go={navigateTo}
            user={currentUser}
            onHome={() => { setBrowsingHome(true); navigateTo("landing"); }}
            onLogout={logout}
            pendingCount={users.filter((u) => needsApproval(u.role) && u.approvalStatus === "pending").length}
            search={adminSearch}
            onSearch={setAdminSearch}
          >
            <>
        {ADMIN_VIEWS.has(view) && adminLock === "denied" && (
          <main className="resource-page pyq-page">
            <div className="resource-head">
              <div className="resource-head-copy">
                <p className="section-eyebrow"><Shield size={14} /> Access denied</p>
                <h1 className="resource-title">The administrator desk is open on another device</h1>
                <p className="resource-sub">
                  The admin account can be used on one device or browser at a time. This page
                  checks again every few seconds and opens by itself once the other one is closed —
                  or move the desk here now.
                </p>
              </div>
            </div>
            <div className="admin-denied">
              <button type="button" className="btn btn-primary" onClick={takeOverAdminDesk}>
                Use the admin desk here
              </button>
              <button type="button" className="btn btn-ghost" onClick={logout}>
                Sign out
              </button>
            </div>
          </main>
        )}
        {ADMIN_VIEWS.has(view) && adminLock === "checking" && (
          <div className="boot-screen"><Loader2 size={20} className="spin" /> Checking administrator session…</div>
        )}
        {view === "admin-portal" && (adminLock === "held" || adminLock === "idle") && (
          <AdminPortal users={users} onUpdateUser={handleUpdateUser} onDeleteUser={handleDeleteUser} search={inAdminShell ? adminSearch : undefined} />
        )}
        {view === "admin-approvals" && (adminLock === "held" || adminLock === "idle") && (
          <AdminApprovalsPage users={users} onRefreshUsers={refreshUsers} onUpdateUser={handleUpdateUser} />
        )}
        {view === "admin-quiz" && (adminLock === "held" || adminLock === "idle") && (
          <AdminQuizPage users={users} onUpdateUser={handleUpdateUser} />
        )}
        {view === "admin-content" && (adminLock === "held" || adminLock === "idle") && (
          <ContentAdminPage />
        )}
        {view === "admin-projects" && (adminLock === "held" || adminLock === "idle") && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading projects…</div>}>
            <ProjectsPage user={currentUser} embedded />
          </Suspense>
        )}
        {view === "admin-feedback" && (adminLock === "held" || adminLock === "idle") && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading feedback…</div>}>
            <FeedbackAdminPage />
          </Suspense>
        )}
            </>
          </AdminFrame>
        ) : (
          <>
        {ADMIN_VIEWS.has(view) && adminLock === "denied" && (
          <main className="resource-page pyq-page">
            <div className="resource-head">
              <div className="resource-head-copy">
                <p className="section-eyebrow"><Shield size={14} /> Access denied</p>
                <h1 className="resource-title">The administrator desk is open on another device</h1>
                <p className="resource-sub">
                  The admin account can be used on one device or browser at a time. This page
                  checks again every few seconds and opens by itself once the other one is closed —
                  or move the desk here now.
                </p>
              </div>
            </div>
            <div className="admin-denied">
              <button type="button" className="btn btn-primary" onClick={takeOverAdminDesk}>
                Use the admin desk here
              </button>
              <button type="button" className="btn btn-ghost" onClick={logout}>
                Sign out
              </button>
            </div>
          </main>
        )}
        {ADMIN_VIEWS.has(view) && adminLock === "checking" && (
          <div className="boot-screen"><Loader2 size={20} className="spin" /> Checking administrator session…</div>
        )}
        {view === "admin-portal" && (adminLock === "held" || adminLock === "idle") && (
          <AdminPortal users={users} onUpdateUser={handleUpdateUser} onDeleteUser={handleDeleteUser} search={inAdminShell ? adminSearch : undefined} />
        )}
        {view === "admin-approvals" && (adminLock === "held" || adminLock === "idle") && (
          <AdminApprovalsPage users={users} onRefreshUsers={refreshUsers} onUpdateUser={handleUpdateUser} />
        )}
        {view === "admin-quiz" && (adminLock === "held" || adminLock === "idle") && (
          <AdminQuizPage users={users} onUpdateUser={handleUpdateUser} />
        )}
        {view === "admin-content" && (adminLock === "held" || adminLock === "idle") && (
          <ContentAdminPage />
        )}
        {view === "admin-projects" && (adminLock === "held" || adminLock === "idle") && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading projects…</div>}>
            <ProjectsPage user={currentUser} embedded />
          </Suspense>
        )}
        {view === "admin-feedback" && (adminLock === "held" || adminLock === "idle") && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading feedback…</div>}>
            <FeedbackAdminPage />
          </Suspense>
        )}
          </>
        ))}
        {view === "projects" && (
          <Suspense fallback={<div className="boot-screen"><Loader2 size={20} className="spin" /> Loading projects…</div>}>
            <ProjectsPage
              user={currentUser}
              onBack={goBack}
              onSignIn={() => { setPendingPage("projects"); setAuthMode("login"); setAuthRoleScope("student"); navigateTo("auth"); }}
              onOpenProfile={() => navigateTo("profile")}
            />
          </Suspense>
        )}
        {view === "scholarship-reset" && (
          <ScholarshipResetPage onDone={() => { setAuthMode("login"); setAuthRoleScope("staff"); replaceView("auth"); }} />
        )}
      {view === "notfound" && <NotFoundPage />}
      </ErrorBoundary>
      </FacultyFrameIf>
    </div>
    </LangContext.Provider>
  );
}

/* =============================== Language Picker ============================== */

/* Shown only where installing is possible: opens the browser's install dialog
   on Android/desktop Chrome, or the Add to Home Screen steps on iPhone. Hidden
   once the site is running as an installed app. */
function InstallAppButton({ compact = false, variant = compact ? "compact" : "button" }) {
  const { lang } = useLang();
  const tr = makeTr(lang);
  const { mode, install } = useInstallApp();
  const [showSteps, setShowSteps] = useState(false);
  /* The strip lives on the landing page only. Closing it lasts until the page
     is loaded again: every visit or refresh brings it back until the app is
     installed. */
  const [bannerClosed, setBannerClosed] = useState(false);
  const closeBanner = () => setBannerClosed(true);
  if (variant === "banner" && bannerClosed && !showSteps) return null;
  /* Kept mounted while the steps are open: "Got it" retires the button on
     iPhone, and that must not unmount the dialog mid-click. */
  if (!mode && !showSteps) return null;

  const onClick = () => (mode === "ios" ? setShowSteps(true) : install());
  const label = tr("Install app", "ॲप इन्स्टॉल करा");

  return (
    <>
      {variant === "banner" ? (!bannerClosed && mode && (
        <div className="install-banner" role="region" aria-label={label}>
          <img className="install-banner-icon" src="/icon-192.png" alt="" width="60" height="60" />
          <span className="install-banner-text">
            <strong>{tr("Install DnyanSetu - Student Portal", "DnyanSetu इन्स्टॉल करा - विद्यार्थी पोर्टल")}</strong>
            <small>www.dnyansetu.online</small>
          </span>
          <button type="button" className="install-banner-cta" onClick={onClick}>
            {tr("Install", "इन्स्टॉल")}
          </button>
          <button type="button" className="install-banner-close" onClick={closeBanner} aria-label={tr("Close", "बंद करा")}>
            <X size={13} />
          </button>
        </div>
      )) : variant === "compact" ? (
        <button type="button" className="header-install" onClick={onClick} title={label} aria-label={label}>
          <span className="header-install-icon"><Download size={15} /></span>
          <span className="header-install-label">{label}</span>
        </button>
      ) : (
        <button type="button" className="btn btn-outline install-app-btn" onClick={onClick} aria-label={label} title={label}>
          <Download size={15} /> <span className="install-app-label">{label}</span>
        </button>
      )}

      {showSteps && (
        <div className="lang-picker-overlay" role="dialog" aria-modal="true" aria-label={label} onClick={() => setShowSteps(false)}>
          <div className="lang-picker-card install-steps-card" onClick={(e) => e.stopPropagation()}>
            <div className="lang-picker-icon"><Download size={22} /></div>
            <h2 className="lang-picker-title">{tr("Install DnyanSetu on your iPhone", "आयफोनवर DnyanSetu इन्स्टॉल करा")}</h2>
            <ol className="install-steps">
              <li>
                <span className="install-step-icon"><Share size={18} /></span>
                <span>{tr("Tap the Share button in Safari's toolbar.", "Safari च्या टूलबारमधील Share बटणावर टॅप करा.")}</span>
              </li>
              <li>
                <span className="install-step-icon"><SquarePlus size={18} /></span>
                <span>{tr("Scroll down and tap “Add to Home Screen”.", "खाली स्क्रोल करून “Add to Home Screen” वर टॅप करा.")}</span>
              </li>
              <li>
                <span className="install-step-icon"><CheckCircle2 size={18} /></span>
                <span>{tr("Tap “Add”. DnyanSetu now opens from your home screen like an app.", "“Add” वर टॅप करा. आता DnyanSetu होम स्क्रीनवरून ॲपसारखे उघडेल.")}</span>
              </li>
            </ol>
            <button type="button" className="btn btn-primary btn-block" onClick={() => { setShowSteps(false); markIosStepsSeen(); }}>
              {tr("Got it", "समजले")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const LANG_ASKED_KEY = "dnyansetu:lang-asked";

/* Shown once per visit, right after the loading screen. The last choice is
   marked so a returning visitor can confirm it with one tap. */
function LanguagePicker({ onChoose, current = "" }) {
  const options = [
    { id: "en", glyph: "A", name: "English", hint: "Continue in English", lang: "en" },
    { id: "mr", glyph: "अ", name: "मराठी", hint: "मराठीत पुढे चला", lang: "mr" },
  ];
  return (
    <div className="lp-overlay" role="dialog" aria-modal="true" aria-labelledby="lp-title">
      <div className="lp-card">
        <div className="lp-tricolour" aria-hidden="true" />
        <div className="lp-head">
          <CollegeCrest size={44} />
          <span className="lp-head-divider" aria-hidden="true" />
          <BrandLogo variant="nav" />
          <div className="lp-head-copy">
            <strong>DnyanSetu</strong>
            <small lang="mr">ज्ञानसेतु</small>
          </div>
        </div>
        <div className="lp-body">
          <p className="lp-eyebrow"><Languages size={14} /> Language · भाषा</p>
          <h2 id="lp-title" className="lp-title">
            Choose your language
            <span lang="mr">आपली भाषा निवडा</span>
          </h2>
          <div className="lp-options" role="group" aria-label="Languages">
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                lang={o.lang}
                className={`lp-option ${current === o.id ? "is-last" : ""}`}
                onClick={() => onChoose(o.id)}
              >
                <span className="lp-glyph" aria-hidden="true">{o.glyph}</span>
                <span className="lp-option-copy">
                  <strong>{o.name}</strong>
                  <small>{o.hint}</small>
                </span>
                {current === o.id
                  ? <span className="lp-last"><CheckCircle2 size={14} /> {o.id === "mr" ? "मागील निवड" : "Last used"}</span>
                  : <ChevronRight size={18} className="lp-arrow" />}
              </button>
            ))}
          </div>
          <p className="lp-note">
            You can change this anytime with the EN / मराठी switch in the top bar.
            <span lang="mr">वरच्या पट्टीतील EN / मराठी बटणाने ही भाषा केव्हाही बदलता येते.</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* =================================== Styles =================================== */

function Styles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Serif:wght@700&family=Noto+Serif+Devanagari:wght@600;700&display=swap');

      .arcsas {
        --abc-navy: #0B1E2E;
        --abc-navy-light: #162E44;
        --abc-saffron: #E65100;
        --abc-saffron-hover: #D84315;
        --abc-saffron-bg: #FFF7ED;
        --abc-blue: #1D4ED8;
        --abc-cyan: #0284C7;
        --abc-emerald: #059669;
        --abc-purple: #8B5CF6;
        --abc-rose: #DC2626;

        --bg-canvas: #F8FAFC;
        --bg-card: #FFFFFF;
        --bg-card-hover: #F8FAFC;
        --border-light: #E2E8F0;
        --border-strong: #CBD5E1;

        --text-dark: #0F172A;
        --text-subtle: #334155;
        --text-muted: #64748B;

        --radius: 12px;
        --radius-sm: 8px;
        --shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.05);
        --shadow-md: 0 4px 12px -2px rgba(15, 23, 42, 0.08);
        --shadow-lg: 0 12px 28px -6px rgba(15, 23, 42, 0.12);

        background: var(--bg-canvas);
        color: var(--text-dark);
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        min-height: 100vh;
        font-size: 15px;
        line-height: 1.5;
      }
      .arcsas * { box-sizing: border-box; }
      .arcsas h1, .arcsas h2, .arcsas h3, .arcsas h4 { font-family: 'Space Grotesk', system-ui, sans-serif; margin: 0; letter-spacing: -0.02em; color: var(--text-dark); }
      .arcsas p { margin: 0; }
      .arcsas button { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; cursor: pointer; }

      /* ================= Multi-Color Animations ================= */

      @keyframes gradientShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }

      @keyframes textGradientWave {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }

      @keyframes multiColorGlowIcon {
        0% { color: #E65100; filter: drop-shadow(0 0 6px rgba(230, 81, 0, 0.5)); }
        25% { color: #0284C7; filter: drop-shadow(0 0 6px rgba(2, 132, 199, 0.5)); }
        50% { color: #059669; filter: drop-shadow(0 0 6px rgba(5, 150, 105, 0.5)); }
        75% { color: #8B5CF6; filter: drop-shadow(0 0 6px rgba(139, 92, 246, 0.5)); }
        100% { color: #E65100; filter: drop-shadow(0 0 6px rgba(230, 81, 0, 0.5)); }
      }

      @keyframes multiColorBorderCycle {
        0% { border-color: #E65100; box-shadow: 0 4px 15px rgba(230, 81, 0, 0.18); }
        25% { border-color: #0284C7; box-shadow: 0 4px 15px rgba(2, 132, 199, 0.18); }
        50% { border-color: #059669; box-shadow: 0 4px 15px rgba(5, 150, 105, 0.18); }
        75% { border-color: #8B5CF6; box-shadow: 0 4px 15px rgba(139, 92, 246, 0.18); }
        100% { border-color: #E65100; box-shadow: 0 4px 15px rgba(230, 81, 0, 0.18); }
      }

      @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

      @keyframes fadeUpIn {
        from { opacity: 0; transform: translateY(28px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes navEnter {
        from { opacity: 0; transform: translateY(-14px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes floatSoft {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-10px); }
      }

      @keyframes orbDrift {
        0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.55; }
        50% { transform: translate(18px, -22px) scale(1.08); opacity: 0.75; }
      }

      @keyframes sectionReveal {
        from { opacity: 0; transform: translateY(24px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes bannerShimmer {
        0% { background-position: 0% 50%; }
        100% { background-position: 200% 50%; }
      }

      .anim-fade-up { animation: fadeUpIn 0.75s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .anim-delay-1 { animation-delay: 0.08s; }
      .anim-delay-3 { animation-delay: 0.24s; }
      .anim-nav-enter { animation: navEnter 0.65s cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: 0.05s; }

      @media (prefers-reduced-motion: reduce) {
        .anim-fade-up, .anim-nav-enter, .brand-logo-frame, .landing-orb, .landing-brand-tag {
          animation: none !important;
        }
      }
      .spin { animation: spin 1s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }


      .alison-landing {
        position: relative;
        /* NOT overflow:hidden — that establishes this as .nav-marketing's
           nearest scrolling ancestor and silently breaks position:sticky
           (the nav stops pinning and just scrolls away with the page).
           .landing-bg-mesh below already clips the decorative orbs on its
           own, so nothing here actually needs the clipping. */
      }
      .landing-bg-mesh {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 0;
        overflow: hidden;
      }
      .landing-orb {
        position: absolute;
        border-radius: 50%;
        filter: blur(60px);
        animation: orbDrift 14s ease-in-out infinite;
      }
      .landing-orb-1 {
        width: 420px;
        height: 420px;
        top: -120px;
        right: -80px;
        background: radial-gradient(circle, rgba(29, 78, 216, 0.18), transparent 70%);
      }
      .landing-orb-2 {
        width: 360px;
        height: 360px;
        bottom: 10%;
        left: -100px;
        background: radial-gradient(circle, rgba(230, 81, 0, 0.12), transparent 70%);
        animation-delay: -4s;
      }
      .landing-orb-3 {
        width: 280px;
        height: 280px;
        top: 42%;
        left: 45%;
        background: radial-gradient(circle, rgba(5, 150, 105, 0.10), transparent 70%);
        animation-delay: -8s;
      }
      .alison-landing > *:not(.landing-bg-mesh) {
        position: relative;
        z-index: 1;
      }
      /* The rule above outranks .nav-marketing on specificity, which would drop the
         nav (and its search dropdown) behind the hero AND silently downgrade its
         position:sticky back to relative — the actual reason the nav never
         stuck to the top while scrolling. Restore both here. */
      .alison-landing > .nav-marketing { position: sticky; z-index: 60; }
      /* The site drawer is a child of the landing too; keep it a full-screen overlay. */
      .alison-landing > .site-drawer-wrap { position: fixed; z-index: 1200; }
      
      .nav-marketing {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        padding: 10px 28px;
        background: #FFFFFF;
        position: sticky;
        top: 0;
        z-index: 50;
        border-bottom: 3px solid var(--abc-navy, #0B1E2E);
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
        margin: 0;
        border-radius: 0;
        transition: box-shadow 0.3s ease, top 0.3s ease, margin 0.3s ease, border-radius 0.3s ease;
      }
      /* Once the identity strip above has folded away on scroll, the nav
         detaches from the very top edge and reads as a floating bar. */
      .nav-marketing.is-floating {
        top: 12px;
        margin: 0 16px;
        border-radius: 14px;
        border-bottom: none;
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.18);
      }
      .nav-gov-brand {
        display: inline-flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
        flex: 0 1 auto;
      }
      /* Slim identity strip above the main nav — carries the college's full
         legal name, the way a government site's top bar carries "Government
         of India", so the crest in the row below doesn't have to. A tricolor
         hairline on top gives it the same civic, official read as the rest
         of the government-style header. */
      .nav-topstrip {
        position: relative;
        display: flex; align-items: center; justify-content: center; gap: 10px;
        background: linear-gradient(90deg, #0B1E2E 0%, #143753 50%, #0B1E2E 100%);
        padding: 7px 20px;
        text-align: center;
        overflow: hidden;
        max-height: 40px;
        opacity: 1;
        transition: max-height 0.32s ease, padding 0.32s ease, opacity 0.24s ease;
      }
      /* Folds away once the page scrolls, so the nav below can float free of
         the top edge the way ux4g.gov.in's condenses on scroll. */
      .nav-topstrip.is-collapsed {
        max-height: 0;
        padding-top: 0;
        padding-bottom: 0;
        opacity: 0;
      }
      .nav-topstrip::before {
        content: "";
        position: absolute; top: 0; left: 0; right: 0; height: 3px;
        background: linear-gradient(90deg, #E65100 0%, #E65100 33%, #FFFFFF 33%, #FFFFFF 66%, #059669 66%, #059669 100%);
      }
      .nav-topstrip-text {
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: 0.01em;
      }
      .nav-topstrip-trust { color: #FFB74D; }
      .nav-topstrip-name { color: #FFFFFF; font-weight: 700; margin-left: 6px; }
      .nav-topstrip-dot {
        display: inline-block;
        width: 4px; height: 4px; margin: 0 2px;
        border-radius: 50%;
        background: #4CAF7D;
        vertical-align: middle;
      }
      .nav-marketing .brand {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        font-family: 'Space Grotesk', 'Segoe UI', sans-serif;
        font-weight: 800;
        font-size: 22px;
        cursor: pointer;
        color: var(--abc-navy);
        letter-spacing: -0.03em;
        line-height: 1;
      }
      .brand-logo-inline { display: inline-flex; align-items: center; gap: 12px; }
      .landing-brand-wrap {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }

      .brand-logo-frame {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        border-radius: 22%;
        box-shadow: 0 4px 14px rgba(30, 58, 95, 0.22);
      }
      .brand-logo-svg { display: block; width: 100%; height: 100%; }
      .brand-logo-frame--mark,
      .brand-logo-frame--nav,
      .brand-logo-frame--footer {
        width: 46px;
        height: 46px;
        animation: none;
      }


      /* This page is one short message and one link, so it is centred on the
         page rather than hugging the left edge like the multi-column resource
         pages. Scoped to .pyq-page: Notes and Scholarships share these classes
         and must stay left-aligned. */
      .pyq-page .resource-head { align-items: stretch; }
      .pyq-page .resource-head > .btn { align-self: flex-start; }
      .pyq-page .resource-head-copy { max-width: 720px; margin-inline: auto; text-align: center; }
      .pyq-page .resource-head .section-eyebrow { justify-content: center; }

      /* The question paper page is a single outbound link, so it is given the
         weight of a card rather than a line of blue text. */
      .pyq-official {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 14px;
        max-width: 560px;
        margin: 32px auto 0;
        padding: 30px 28px;
        border: 1px solid var(--border-light);
        border-radius: var(--radius-md);
        background: #FFFFFF;
        box-shadow: 0 10px 26px rgba(15, 23, 42, 0.07);
        text-decoration: none;
        color: inherit;
        transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
      }
      .pyq-official:hover {
        border-color: var(--abc-blue);
        box-shadow: 0 14px 32px rgba(15, 23, 42, 0.12);
        transform: translateY(-2px);
      }
      .pyq-official-icon {
        flex: 0 0 52px;
        width: 52px;
        height: 52px;
        border-radius: 14px;
        display: grid;
        place-items: center;
        background: #EFF6FF;
        color: var(--abc-blue);
      }
      .pyq-official-copy { display: flex; flex-direction: column; align-items: center; gap: 7px; min-width: 0; }
      .pyq-official-copy strong { font-size: 16px; color: var(--text-strong); }
      .pyq-official-copy small { font-size: 13px; line-height: 1.6; color: var(--text-muted); }
      .pyq-official-host {
        font-size: 12px;
        font-weight: 600;
        color: var(--abc-blue);
        letter-spacing: 0.01em;
      }
      .pyq-official-arrow { flex: 0 0 auto; color: var(--text-muted); }
      .pyq-official:hover .pyq-official-arrow { color: var(--abc-blue); }
      @media (max-width: 640px) {
        .pyq-official { padding: 24px 20px; }
      }

      /* ---------------------- Admin control desk ---------------------- */
      .admin-stat-row {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        margin-top: 18px;
      }
      .admin-stat {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 14px 16px;
        border: 1px solid var(--border-light);
        border-left: 3px solid var(--border-strong);
        border-radius: var(--radius-sm);
        background: #FFFFFF;
      }
      .admin-stat--total { border-left-color: var(--abc-blue); background: #F8FAFF; }
      .admin-stat--ok { border-left-color: #16A34A; }
      .admin-stat--warn { border-left-color: #DC2626; }
      .admin-stat-label {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--text-muted);
      }
      .admin-stat-value {
        font-size: 26px;
        font-weight: 700;
        line-height: 1;
        color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif;
      }

      .admin-denied { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 26px; }


      /* One column of account cards. Deliberately not a table: the desk is read
         top-to-bottom on a phone and on a desktop alike, and each account needs
         room for its notes and quiz figures. */



      /* Waiting-approval count on the admin's Approvals link. */
      .app-nav-count {
        margin-left: 6px;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        border-radius: 9px;
        background: #B91C1C;
        color: #FFFFFF;
        font-size: 11px;
        font-weight: 700;
        line-height: 18px;
        text-align: center;
      }

      /* Admin quiz results. */
      .quiz-rank-tag {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
        background: #F1F5F9;
        color: #475569;
        border: 1px solid #E2E8F0;
      }
      .quiz-rank-started { background: #FFF7ED; color: #9A3412; border-color: #FED7AA; }
      .quiz-rank-beginner { background: #EFF6FF; color: #1D4ED8; border-color: #BFDBFE; }
      .quiz-rank-intermediate { background: #EEF2FF; color: #4338CA; border-color: #C7D2FE; }
      .quiz-rank-advanced { background: #F5F3FF; color: #6D28D9; border-color: #DDD6FE; }
      .quiz-rank-exam { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }
      .admin-quiz-subjects { display: flex; flex-direction: column; gap: 10px; padding: 4px 14px 14px; background: #FFFFFF; }
      .admin-quiz-subject { border: 1px solid var(--border-light); border-radius: var(--radius-sm); padding: 10px 12px; background: #F8FAFC; }
      .admin-quiz-subject-name { display: flex; flex-direction: column; gap: 2px; margin-bottom: 8px; }
      .admin-quiz-subject-name small { color: var(--text-muted); font-size: 12px; }
      .admin-quiz-stages { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
      .admin-quiz-stage {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 7px 10px;
        border-radius: 6px;
        font-size: 12.5px;
        background: #FFFFFF;
        border: 1px solid var(--border-light);
        color: var(--text-muted);
      }
      .admin-quiz-stage b { color: var(--text-strong); font-size: 12.5px; }
      .admin-quiz-stage--passed { border-color: #A7F3D0; background: #ECFDF5; color: #047857; }
      .admin-quiz-stage--tried { border-color: #FED7AA; background: #FFF7ED; color: #9A3412; }

      /* Sign-in list and restricted accounts: one compact row per account. */
      .admin-signin-tools { display: flex; gap: 8px; flex-wrap: wrap; }
      .admin-signin-filter { display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 12px; }
      /* Admin tables (Desk, Approvals, Quiz results) */
      .admin-table-wrap { border: 1px solid var(--border-light); border-radius: var(--radius-sm); overflow-x: auto; background: #fff; }
      .admin-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
      .admin-table th {
        text-align: left; padding: 9px 12px; background: #F1F5F9; color: var(--text-muted);
        font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; white-space: nowrap;
        border-bottom: 1px solid var(--border-light);
      }
      .admin-table td { padding: 8px 12px; vertical-align: middle; color: var(--text-subtle); border-bottom: 1px solid var(--border-light); white-space: nowrap; }
      .admin-table tbody tr:last-child td { border-bottom: 0; }
      .admin-table tbody tr:not(.admin-table-detail):hover td { background: #F8FAFC; }
      .admin-table td.is-person { white-space: normal; min-width: 180px; }
      .admin-table td.is-person strong { display: block; color: var(--text-dark); font-size: 14px; line-height: 1.3; }
      .admin-table td.is-person span { display: block; font-size: 12.5px; color: var(--text-muted); word-break: break-all; }
      .admin-table td.is-actions { text-align: right; }
      .admin-table th.is-actions { text-align: right; }
      .admin-table-actions { display: inline-flex; gap: 6px; }
      .admin-table-muted { color: var(--text-muted); }
      .admin-table-detail td { white-space: normal; background: #F8FAFC; padding: 4px 12px 12px; }
      @media (max-width: 700px) {
        .admin-table-wrap { overflow: visible; }
        .admin-table thead { display: none; }
        .admin-table, .admin-table tbody { display: block; }
        .admin-table tr {
          display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px;
          padding: 10px 12px; border-bottom: 1px solid var(--border-light);
        }
        .admin-table tbody tr:last-child { border-bottom: 0; }
        .admin-table td { display: block; padding: 0; border: 0; font-size: 12.5px; }
        .admin-table td.is-person { flex: 1 1 100%; min-width: 0; }
        .admin-table td:not(.no-label):not(.is-person)::before { content: attr(data-label) ": "; font-weight: 600; color: var(--text-muted); }
        .admin-table td.is-actions { margin-left: auto; }
        .admin-table td.is-actions + td.is-actions { margin-left: 0; }
        .admin-table .btn-xs { min-height: 34px; }
        .admin-table-detail td { flex: 1 1 100%; padding: 0; background: none; }
      }

      @media (max-width: 640px) {
        .admin-signin-tools { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
      }

      /* ================= Host Institution Crest & Lockup ================= */
      .college-crest {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        border-radius: 50%;
        background: #FFFFFF;
        border: 1px solid rgba(11, 30, 46, 0.12);
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.14);
      }
      .college-crest img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
        user-select: none;
      }

      .institution-lockup {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .institution-lockup-copy {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .institution-trust {
        font-family: 'JetBrains Mono', monospace;
        font-size: 9px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        opacity: 0.72;
      }
      .institution-name {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.35;
      }
      .institution-meta {
        font-size: 10px;
        line-height: 1.45;
        opacity: 0.68;
      }
      .institution-lockup--light { color: var(--abc-navy); }
      .institution-lockup--dark { color: rgba(255, 255, 255, 0.94); }

      .landing-brand-divider,
      .app-brand-divider {
        width: 1px;
        align-self: stretch;
        min-height: 26px;
        margin: 0 2px;
        background: rgba(11, 30, 46, 0.14);
      }
      /* Signed-in header: college crest, then the college name in the same
         serif as the wordmark. */
      .app-brand-crest { border-radius: 50%; box-shadow: 0 0 0 1px rgba(11, 30, 46, 0.12), 0 2px 6px rgba(11, 30, 46, 0.12); }
      .app-brand-college {
        display: flex; flex-direction: column; gap: 2px;
        max-width: 280px;
        text-align: left;
      }
      .app-brand-college strong {
        font-size: 15px; font-weight: 700; line-height: 1.2;
        letter-spacing: -0.005em;
        color: var(--abc-navy);
      }

      /* Sole brand element on the login panel now, so it centres itself. */
      .auth-brand-institution {
        flex-direction: column;
        justify-content: center;
        text-align: center;
      }
      .auth-brand-institution .institution-lockup-copy { align-items: center; }
      .app-brand-mark .brand-logo-frame {
        width: 100%;
        height: 100%;
        animation: none;
        box-shadow: none;
      }

      .landing-brand-copy {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        line-height: 1;
        gap: 5px;
      }
      .landing-brand-name {
        font-size: clamp(1.25rem, 2vw, 2rem);
        font-weight: 700;
        letter-spacing: -0.01em;
        color: #16202E;
        font-family: 'Noto Serif', Georgia, serif;
      }
      .landing-brand-tag {
        font-size: 0.95rem;
        color: #5A6576;
        font-weight: 600;
        font-family: 'Noto Serif Devanagari', 'Noto Sans Devanagari', serif;
      }

      /* Hero Section */
      /* Full-width photo hero: slow zoom + crossfade, college name over it. */
      .hero-full {
        position: relative;
        width: 100%;
        height: clamp(520px, calc(100svh - var(--hero-offset, 102px)), 860px);
        overflow: hidden;
        background: #081421;
        isolation: isolate;
        color: #FFFFFF;
        touch-action: pan-y;
      }
      .hero-full-slides { position: absolute; inset: 0; z-index: 0; }
      .hero-full-slide {
        position: absolute; inset: 0;
        width: 100%; height: 100%;
        object-fit: cover;
        opacity: 0;
        transform: scale(1.1);
        transition: opacity 1.3s ease;
        will-change: opacity, transform;
        user-select: none;
      }
      .hero-full-slide.is-active { opacity: 1; animation: heroKenBurns 8s ease-out both; }
      @keyframes heroKenBurns {
        from { transform: scale(1.14) translate3d(1%, 1%, 0); }
        to { transform: scale(1.02) translate3d(0, 0, 0); }
      }
      .hero-full-shade {
        position: absolute; inset: 0; z-index: 1;
        background:
          linear-gradient(90deg, rgba(8,20,33,0.9) 0%, rgba(8,20,33,0.62) 42%, rgba(8,20,33,0.18) 100%),
          linear-gradient(0deg, rgba(8,20,33,0.75) 0%, rgba(8,20,33,0) 42%);
      }
      .hero-full-content {
        position: relative; z-index: 2;
        height: 100%;
        max-width: 1240px;
        margin: 0 auto;
        padding: 0 48px 110px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: flex-start;
        gap: 14px;
      }
      .hero-full-content > * { animation: heroRise 0.9s cubic-bezier(0.22, 1, 0.36, 1) both; }
      .hero-full-content > :nth-child(2) { animation-delay: 0.08s; }
      .hero-full-content > :nth-child(3) { animation-delay: 0.16s; }
      .hero-full-content > :nth-child(4) { animation-delay: 0.26s; }
      .hero-full-content > :nth-child(5) { animation-delay: 0.36s; }
      @keyframes heroRise {
        from { opacity: 0; transform: translateY(26px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .hero-full .hero-full-eyebrow {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 7px 14px;
        border-radius: 999px;
        background: rgba(255,255,255,0.12);
        border: 1px solid rgba(255,255,255,0.28);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        font-size: 13px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
        color: #FFFFFF;
      }
      .hero-full .hero-full-eyebrow svg { color: #F4B860; }
      .hero-full .hero-full-eyebrow strong { color: #F4B860; font-weight: 800; }
      .hero-full .hero-full-trust { margin: 6px 0 0; font-size: 14px; font-weight: 600; letter-spacing: 0.04em; color: rgba(255,255,255,0.8); }
      .hero-full .hero-full-title {
        margin: 0;
        max-width: 900px;
        font-size: clamp(32px, 5vw, 64px);
        line-height: 1.07;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #FFFFFF;
        text-shadow: 0 4px 30px rgba(0,0,0,0.35);
      }
      .hero-full .hero-full-tagline { margin: 4px 0 0; max-width: 620px; font-size: 17px; line-height: 1.6; color: rgba(255,255,255,0.88); }
      .hero-full-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
      .hero-full-actions .lbl-short { display: none; }
      @media (max-width: 640px) { .hero-full-actions .lbl-short { display: inline; } }
      .hero-full-secondary { background: #FFFFFF; color: var(--abc-navy); border: 1px solid #FFFFFF; }
      .hero-full-staff { gap: 8px; }
      .hero-full-secondary:hover { background: #F1F5F9; color: var(--abc-navy); }

      .hero-full-controls {
        position: absolute; z-index: 3;
        left: 0; right: 0; bottom: 30px;
        max-width: 1240px;
        margin: 0 auto;
        padding: 0 48px;
        display: flex; align-items: center; gap: 18px;
      }
      .hero-full-arrows { display: flex; gap: 10px; margin-left: auto; }
      .hero-full-arrows button {
        width: 46px; height: 46px; border-radius: 50%;
        display: inline-flex; align-items: center; justify-content: center;
        background: rgba(255,255,255,0.12);
        border: 1px solid rgba(255,255,255,0.35);
        color: #FFFFFF; cursor: pointer;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        transition: background 0.2s ease, transform 0.2s ease, border-color 0.2s ease;
      }
      .hero-full-arrows button:hover { background: var(--abc-saffron); border-color: var(--abc-saffron); transform: translateY(-1px); }
      .hero-full button:focus-visible { outline: 3px solid #F4B860; outline-offset: 3px; }

      @media (max-width: 900px) {
        .hero-full-content { padding: 0 28px 110px; }
        .hero-full-controls { padding: 0 28px; }
      }
      /* Phones: the photo keeps the same wide 16:10 frame as on a laptop, so the
         whole picture shows instead of a tall, zoomed-in crop; the text sits
         on navy right under it. The hero spans the full viewport width, so
         62.5vw is exactly the photo's height. */
      @media (max-width: 640px) {
        .hero-full { height: auto; }
        .hero-full-slides { position: relative; inset: auto; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; }
        .hero-full-shade {
          inset: 0 0 auto 0; height: 62.5vw;
          background: linear-gradient(0deg, rgba(8,20,33,0.72) 0%, rgba(8,20,33,0) 45%);
        }
        .hero-full-content { height: auto; justify-content: flex-start; padding: 20px 18px 26px; gap: 10px; background: #081421; }
        .hero-full .hero-full-eyebrow { font-size: 11.5px; padding: 6px 12px; }
        .hero-full .hero-full-trust { font-size: 12.5px; margin-top: 2px; }
        .hero-full .hero-full-title { font-size: clamp(27px, 8.2vw, 36px); }
        .hero-full .hero-full-tagline { font-size: 14.5px; line-height: 1.55; }
        .hero-full-actions { width: 100%; gap: 10px; margin-top: 8px; }
        .hero-full-actions .btn { flex: 1 1 140px; justify-content: center; }
        /* a compact block: one wide primary button, two small ones beneath */
        .hero-full-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .hero-full-actions .btn-primary { grid-column: 1 / -1; min-height: 46px; padding-block: 10px; font-size: 15px; }
        .hero-full-actions .hero-full-secondary { min-height: 42px; padding: 8px 10px; font-size: 13px; white-space: nowrap; }
        .hero-full-actions .lbl-full { display: none; }
        .hero-full-controls { top: calc(62.5vw - 50px); bottom: auto; padding: 0 14px; gap: 12px; }
        .hero-full-arrows button { width: 36px; height: 36px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .hero-full-slide { transition: opacity 0.4s ease; transform: none; }
        .hero-full-slide.is-active, .hero-full-content > *, .hero-full-bar.is-active span::after { animation: none; }
      }

      .about-page-shell { padding: 32px 24px 64px; max-width: 1200px; margin: 0 auto; }
      .about-page-hero {
        background: linear-gradient(135deg, rgba(255,255,255,0.98), rgba(241,245,249,0.97));
        border: 1px solid rgba(15,23,42,0.08);
        border-radius: 28px;
        padding: 28px;
        box-shadow: 0 18px 45px rgba(15, 23, 42, 0.08);
        margin-bottom: 24px;
      }
      .about-page-back { margin-bottom: 20px; }
      .about-page-hero-grid { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 24px; align-items: center; }
      .about-page-copy h1 { font-size: 34px; line-height: 1.2; margin: 0 0 12px; color: var(--abc-navy); font-family: 'Space Grotesk', sans-serif; }
      .about-page-copy p { color: var(--text-subtle); font-size: 15px; line-height: 1.75; margin: 0 0 16px; }
      .about-page-pill-row { display: flex; flex-wrap: wrap; gap: 10px; }
      .about-page-visual-card { border-radius: 20px; overflow: hidden; border: 1px solid rgba(15,23,42,0.08); box-shadow: var(--shadow-md); background: #FFFFFF; }
      .about-page-visual-card img { width: 100%; height: 320px; object-fit: cover; display: block; }
      .about-page-visual-caption { padding: 12px 14px; font-size: 13px; color: var(--text-subtle); background: #FFFFFF; }
      .about-page-section { margin-bottom: 24px; }
      .about-page-card-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
      .about-page-card {
        background: #FFFFFF;
        border: 1px solid rgba(15,23,42,0.08);
        border-radius: 18px;
        padding: 20px;
        box-shadow: var(--shadow-sm);
      }
      .about-page-icon {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        display: grid;
        place-items: center;
        color: #FFFFFF;
        background: linear-gradient(135deg, #1D4ED8, #E65100);
        margin-bottom: 12px;
      }
      .about-page-card h3 { margin: 0 0 8px; font-size: 18px; color: var(--abc-navy); }
      .about-page-card p { margin: 0; font-size: 13px; line-height: 1.7; color: var(--text-subtle); }
      .about-page-flow-card {
        background: #FFFFFF;
        border: 1px solid rgba(15,23,42,0.08);
        border-radius: 24px;
        padding: 24px;
        box-shadow: var(--shadow-sm);
      }
      .about-page-flow-head { margin-bottom: 18px; }
      .about-page-flow-head h2 { font-size: 24px; margin: 6px 0 0; color: var(--abc-navy); }
      .about-page-flow-steps { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; align-items: center; }
      .about-page-flow-step {
        background: linear-gradient(180deg, #F8FBFF 0%, #FFFFFF 100%);
        border: 1px solid rgba(15,23,42,0.08);
        border-radius: 16px;
        padding: 14px;
        min-height: 150px;
      }
      .about-page-flow-icon { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; color: #FFFFFF; background: linear-gradient(135deg, #0F766E, #2563EB); margin-bottom: 10px; }
      .about-page-flow-step h3 { margin: 0 0 6px; font-size: 15px; color: var(--abc-navy); }
      .about-page-flow-step p { margin: 0; font-size: 12px; line-height: 1.6; color: var(--text-subtle); }
      .about-page-flow-arrow { font-size: 22px; color: var(--abc-blue); text-align: center; font-weight: 700; }
      .faq-list { display: grid; gap: 14px; }
      .faq-item {
        border: 1px solid rgba(15,23,42,0.08);
        border-radius: 16px;
        padding: 16px 18px;
        background: linear-gradient(180deg, #F8FBFF 0%, #FFFFFF 100%);
        box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
      }
      .faq-item summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        cursor: pointer;
        font-weight: 700;
        color: var(--abc-navy);
        list-style: none;
        font-size: 15px;
        line-height: 1.5;
      }
      .faq-item summary::after {
        content: "+";
        font-size: 18px;
        color: var(--abc-blue);
        font-weight: 700;
        flex-shrink: 0;
      }
      .faq-item[open] summary::after {
        content: "–";
      }
      .faq-item summary::-webkit-details-marker { display: none; }
      .faq-item p {
        margin: 10px 0 0;
        font-size: 14px;
        line-height: 1.8;
        color: var(--text-subtle);
        padding-right: 8px;
      }
      .about-page-cta {
        background: linear-gradient(135deg, #0B1E2E 0%, #162E44 100%);
        border-radius: 24px;
        padding: 24px;
        text-align: center;
        color: #FFFFFF;
      }
      .about-page-cta h2 { margin: 0 0 8px; font-size: 24px; }
      .about-page-cta p { margin: 0 0 16px; color: rgba(255,255,255,0.8); }

      /* Specialization Cards (3-column layout) */
      .section { padding: 56px 48px; max-width: 1200px; margin: 0 auto; text-align: center; }
      .section-eyebrow { font-family: 'JetBrains Mono', monospace; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--abc-blue); margin-bottom: 10px; display: flex; align-items: center; justify-content: center; gap: 6px; font-weight: 600; }
      .section-title { font-size: 28px; font-weight: 700; margin-bottom: 24px; color: var(--abc-navy); text-align: center; font-family: 'Space Grotesk', sans-serif; letter-spacing: -0.02em; }
      /* Notice Board — GIGW/UX4G-style official announcement strip: flat,
         bordered, square-cornered, with a tricolor-style saffron rule under
         the navy header instead of soft shadows and pill badges. */
      /* Announcements: accent-bar heading, date block + title rows. */
      .section-notice-board { padding-top: 40px; padding-bottom: 16px; }
      .notice-board { max-width: 1100px; margin: 0 auto; }
      .notice-board-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
      .notice-board-head h2 {
        margin: 0; padding-left: 16px; border-left: 5px solid #C62828;
        font-size: clamp(24px, 3vw, 34px); line-height: 1.15; color: var(--abc-navy);
      }
      .notice-board-list { list-style: none; margin: 0; padding: 0; }
      /* Promo video: just the player, plain frame. */
      .section-promo { padding-top: 24px; padding-bottom: 24px; }
      .promo-board { max-width: 960px; margin: 0 auto; }
      .promo-frame { border: 1px solid var(--border-light); border-radius: 10px; overflow: hidden; background: #F4F6FA; }
      .promo-video { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; background: #F4F6FA; }
      .notice-empty { padding: 18px 4px; color: var(--text-muted); font-size: 14px; }
      .scheme-status { display: inline-flex; align-items: center; gap: 6px; margin: 8px 0 2px; padding: 4px 10px; border-radius: 4px; font-size: 13px; font-weight: 700; }
      .scheme-status--open { background: #E7F5EF; color: #0F7B5A; }
      .scheme-status--soon { background: #FFF4E0; color: #9A5B00; }
      .scheme-status--closed { background: #F1F3F6; color: #5A6675; }
      .notice-board-list li { border-bottom: 1px solid var(--border-light); }
      .notice-row { display: flex; align-items: center; gap: 10px; }
      .notice-row > .notice-item { flex: 1; min-width: 0; }
      .notice-pdf {
        flex: none; display: inline-flex; align-items: center; gap: 6px; margin-right: 6px;
        padding: 7px 12px; border-radius: 6px; border: 1px solid #F3C4C4; background: #FFF5F5;
        color: #B42318; font-size: 13px; font-weight: 700; text-decoration: none;
        transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
      }
      .notice-pdf:hover, .notice-pdf:focus-visible { background: #C62828; border-color: #C62828; color: #fff; }
      /* Rolling list: a fixed window with soft fades top and bottom. */
      .notice-ticker-wrap { position: relative; }
      .notice-ticker.is-rolling {
        max-height: 400px; overflow: hidden; position: relative;
        -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%);
        mask-image: linear-gradient(180deg, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%);
      }
      .notice-ticker-track { animation: notice-roll linear infinite; will-change: transform; }
      .notice-ticker.is-rolling:hover .notice-ticker-track,
      .notice-ticker.is-rolling:focus-within .notice-ticker-track,
      .notice-ticker.is-paused .notice-ticker-track { animation-play-state: paused; }
      @keyframes notice-roll { from { transform: translateY(0); } to { transform: translateY(-50%); } }
      .notice-ticker-toggle {
        position: absolute; right: 0; bottom: -34px;
        display: inline-flex; align-items: center; gap: 5px;
        padding: 4px 10px; border: 1px solid var(--border-light); border-radius: 999px;
        background: #fff; color: var(--abc-navy); font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .notice-ticker-toggle:hover { border-color: #C62828; color: #C62828; }
      .notice-ticker-wrap { margin-bottom: 34px; }
      .notice-item {
        display: flex; align-items: center; gap: 20px;
        padding: 18px 8px; text-decoration: none; color: inherit;
        border-radius: 8px; transition: background 0.2s ease;
      }
      a.notice-item:hover { background: #FFF5F5; }
      a.notice-item:hover .notice-item-title { color: #C62828; }
      .notice-date {
        flex: 0 0 64px; display: flex; flex-direction: column; align-items: center;
        padding-right: 18px; border-right: 2px solid #CBD5E1;
        color: #C62828; line-height: 1.05;
      }
      .notice-date strong { font-size: 22px; font-weight: 600; }
      .notice-date span { font-size: 19px; font-weight: 800; }
      .notice-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; text-align: left; }
      .notice-item-title { font-size: 16.5px; line-height: 1.5; color: var(--abc-navy); font-weight: 600; transition: color 0.2s ease; }
      .notice-item-meta { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--text-muted); font-weight: 600; }
      .notice-cat { padding: 2px 8px; border-radius: 999px; background: #E0E7FF; color: #3730A3; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .notice-cat--competition { background: #FEF3C7; color: #92400E; }
      .notice-cat--exam { background: #FEE2E2; color: #991B1B; }
      .notice-cat--holiday { background: #DCFCE7; color: #166534; }
      .notice-author { font-weight: 600; color: var(--text-muted); }
      .site-alerts { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
      .site-alerts--card { flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding: 14px 16px; border: 1px solid var(--border, #D9E0E8); border-left: 4px solid var(--abc-saffron, #E65100); border-radius: 6px; background: #fff; }
      .site-alerts--card.is-on { border-left-color: #15803D; }
      .site-alerts-copy { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 220px; }
      .site-alerts-copy strong { display: inline-flex; align-items: center; gap: 6px; color: var(--abc-navy, #1E3A5F); font-size: 15px; }
      .site-alerts-copy span { font-size: 13.5px; color: var(--text-muted); line-height: 1.45; }
      .site-alerts-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 4px; border: 1px solid var(--abc-navy, #1E3A5F); background: var(--abc-navy, #1E3A5F); color: #fff; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
      .site-alerts-btn.is-on { background: #fff; color: var(--abc-navy, #1E3A5F); }
      .site-alerts-btn:disabled { opacity: .6; cursor: default; }
      .site-alerts-msg { margin: 0; font-size: 12.5px; color: #15803D; font-weight: 600; max-width: 340px; text-align: right; }
      .site-alerts--card .site-alerts-msg { flex-basis: 100%; text-align: left; max-width: none; }
      .site-alerts-msg.is-err { color: #B42318; }
      @media (max-width: 560px) {
        .notice-board-head { flex-wrap: wrap; }
        .site-alerts--inline { align-items: flex-start; width: 100%; }
        .site-alerts--inline .site-alerts-msg { text-align: left; }
      }
      .note-card.is-focus { outline: 3px solid var(--abc-saffron, #E65100); outline-offset: 2px; animation: noteFocus 1.6s ease-out 2; }
      @keyframes noteFocus { 0% { box-shadow: 0 0 0 0 rgba(230,81,0,.45); } 100% { box-shadow: 0 0 0 14px rgba(230,81,0,0); } }
      .notice-new { padding: 2px 8px; border-radius: 999px; background: #DCFCE7; color: #15803D; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
      .notice-item-arrow { flex: 0 0 auto; color: #C62828; }

      /* Social Services — official numbered service list (renamed service-*
         to avoid clashing with the Scholarships page's own .scheme-list). */
      /* Social Services: one card per service, each with its own colour,
         a picture, and a gentle rise-in. */
      .service-cards {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 24px;
        text-align: left;
      }
      .service-card {
        --svc: #1E3A5F;
        --svc-soft: #E8EFF9;
        display: flex;
        flex-direction: column;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.1);
        border-top: 4px solid var(--svc);
        border-radius: 14px;
        overflow: hidden;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
        transition: transform 0.25s ease, box-shadow 0.25s ease;
        animation: serviceRise 0.6s ease-out both;
        scroll-margin-top: 110px;
      }
      .service-card--raktsetu { --svc: #A51C24; --svc-soft: #FCEBEC; }
      .service-card--news { --svc: #1E3A5F; --svc-soft: #E8EFF9; }
      .service-card--devhub { --svc: #1F5FD6; --svc-soft: #E6F0FF; }
      .service-card--technova { --svc: #2447FF; --svc-soft: #E8EDFF; }
      .service-card--scholarship { --svc: #C98A1B; --svc-soft: #FFF4E0; }
      .service-card:hover { transform: translateY(-6px); box-shadow: 0 18px 36px rgba(15, 23, 42, 0.14); }
      .service-card-media {
        position: relative;
        aspect-ratio: 16 / 10;
        background: var(--svc-soft);
        overflow: hidden;
      }
      .service-card-media img {
        width: 100%; height: 100%; object-fit: cover; object-position: top; display: block;
        transition: transform 0.5s ease;
      }
      .service-card:hover .service-card-media img { transform: scale(1.05); }
      .service-card-media::after {
        content: ""; position: absolute; inset: 0;
        background: linear-gradient(180deg, transparent 55%, rgba(15, 23, 42, 0.28) 100%);
        pointer-events: none;
      }
      .service-card-index {
        position: absolute; top: 12px; left: 12px; z-index: 1;
        padding: 4px 10px; border-radius: 999px;
        background: var(--svc); color: #FFFFFF;
        font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700;
      }
      .service-card-icon {
        position: absolute; right: 14px; bottom: -22px; z-index: 1;
        width: 48px; height: 48px; border-radius: 12px;
        display: inline-flex; align-items: center; justify-content: center;
        background: var(--svc); color: #FFFFFF;
        box-shadow: 0 8px 18px rgba(15, 23, 42, 0.2);
        border: 3px solid #FFFFFF;
      }
      .service-card-body { display: flex; flex-direction: column; gap: 8px; padding: 22px 20px 20px; flex: 1; }
      .service-card-body h3 { font-size: 19px; font-weight: 700; color: var(--svc); line-height: 1.3; padding-right: 48px; }
      .service-card-body p { font-size: 14.5px; line-height: 1.6; color: var(--text-subtle); flex: 1; }
      .service-card-action { margin-top: 8px; }
      .service-card .service-row-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        width: 100%; padding: 11px 16px; border-radius: 8px; border: 0;
        background: var(--svc); color: #FFFFFF;
        font-family: inherit; font-size: 14.5px; font-weight: 700;
        text-decoration: none; cursor: pointer; white-space: nowrap;
        transition: filter 0.15s ease;
      }
      .service-card .service-row-btn:hover { filter: brightness(1.12); }
      .service-card .service-row-pending {
        display: inline-flex; justify-content: center; width: 100%;
        padding: 10px 14px; border-radius: 8px; border: 1.5px dashed rgba(15,23,42,0.3);
        font-size: 13px; font-weight: 700; color: var(--text-muted);
      }
      .service-card.is-highlighted { animation: searchFlash 2.4s ease-out; }


      @keyframes serviceRise {
        from { opacity: 0; transform: translateY(18px); }
        to { opacity: 1; transform: none; }
      }
      @media (max-width: 980px) { .service-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      /* Phones: the three services become one compact panel of rows (picture,
         title, two-line summary, pill button) instead of three tall cards,
         sliding in one after another when the panel scrolls into view. */
      @media (max-width: 640px) {
        .service-cards {
          grid-template-columns: minmax(0, 1fr); gap: 0;
          background: #FFFFFF; border: 1px solid rgba(15, 23, 42, 0.1); border-radius: 14px;
          overflow: hidden; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.07);
        }
        .service-card {
          flex-direction: row; align-items: stretch;
          border: 0; border-left: 4px solid var(--svc); border-radius: 0; box-shadow: none;
          animation: none; transition: background 0.2s ease;
        }
        .service-card + .service-card { border-top: 1px solid rgba(15, 23, 42, 0.08); }
        .service-cards.is-in .service-card { animation: serviceSlide 0.55s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .service-card:hover { transform: none; box-shadow: none; }
        .service-card:active { background: var(--svc-soft); }
        .service-card-media { flex: 0 0 96px; aspect-ratio: auto; }
        .service-card-media::after { background: linear-gradient(0deg, rgba(15, 23, 42, 0.35), rgba(15, 23, 42, 0.05)); }
        .service-card-index { top: 6px; left: 6px; padding: 2px 7px; font-size: 10.5px; }
        .service-card-icon {
          right: auto; bottom: auto; left: 50%; top: 55%; transform: translate(-50%, -50%);
          width: 38px; height: 38px; border-radius: 10px; border-width: 2px;
        }
        .service-cards.is-in .service-card-icon { animation: serviceIconPop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: inherit; }
        .service-card-body { padding: 12px 14px; gap: 4px; min-width: 0; }
        .service-card-body h3 { font-size: 16px; padding-right: 0; }
        .service-card-body p {
          flex: none; font-size: 13px; line-height: 1.45;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
        .service-card-action { margin-top: 6px; }
        .service-card .service-row-btn { width: auto; padding: 7px 14px; border-radius: 999px; font-size: 13px; }
        .service-card .service-row-btn svg { animation: serviceNudge 1.8s ease-in-out infinite; }
        .service-card .service-row-pending { width: auto; padding: 6px 12px; font-size: 12px; }
      }
      @keyframes serviceSlide {
        from { opacity: 0; transform: translateX(-18px); }
        to { opacity: 1; transform: none; }
      }
      @keyframes serviceIconPop {
        from { opacity: 0; transform: translate(-50%, -50%) scale(0.4); }
        to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      }
      @keyframes serviceNudge {
        0%, 60%, 100% { transform: translateX(0); }
        30% { transform: translateX(3px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .service-card, .service-card-media img, .service-cards.is-in .service-card,
        .service-cards.is-in .service-card-icon, .service-card .service-row-btn svg { animation: none !important; transition: none; }
        .service-card:hover { transform: none; }
      }

      .section-story { padding-top: 20px; }

      /* Principal's message: portrait beside the quote, stacking on mobile. */
      .principal-figure {
        display: flex; flex-direction: column; align-items: center; gap: 14px;
        margin: 0; flex: 0 0 auto;
      }
      .principal-photo {
        width: 158px; height: 158px; border-radius: 50%; object-fit: cover;
        border: 4px solid #FFFFFF;
        box-shadow: 0 14px 34px rgba(15, 23, 42, 0.18);
      }
      .principal-photo-initials {
        display: grid; place-items: center;
        background: linear-gradient(140deg, var(--abc-navy), var(--abc-blue));
        color: #FFFFFF;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 44px; font-weight: 700; letter-spacing: 0.02em;
      }
      .principal-caption { display: flex; flex-direction: column; gap: 2px; text-align: center; }
      .principal-caption strong {
        font-family: 'Space Grotesk', sans-serif;
        font-size: 16px; font-weight: 700; color: var(--abc-navy);
      }
      .principal-caption span { font-size: 13px; font-weight: 600; color: var(--abc-saffron); }
      .principal-caption small { font-size: 11.5px; color: var(--text-muted); }

      .principal-quote { position: relative; margin: 0; padding-left: 34px; }
      .principal-mark {
        position: absolute; left: -2px; top: -14px;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 62px; line-height: 1; color: var(--abc-saffron); opacity: 0.35;
      }
      .principal-quote p {
        font-size: clamp(15px, 1.6vw, 18px); line-height: 1.75;
        color: var(--text-subtle); font-style: italic;
      }
      .story-shell {
        background: linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 55%, #E0F2FE 100%);
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 32px;
        padding: 36px 38px;
        color: var(--abc-navy);
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        justify-items: start;
        text-align: left;
        gap: 40px;
        align-items: center;
        box-shadow: 0 20px 48px rgba(15, 23, 42, 0.12);
        position: relative;
        overflow: hidden;
      }
      .story-shell::before {
        content: "";
        position: absolute;
        inset: auto -15px -40px auto;
        width: 280px;
        height: 280px;
        background: radial-gradient(circle, rgba(230,81,0,0.16), transparent 70%);
        pointer-events: none;
      }
      .story-shell::after {
        content: "";
        position: absolute;
        inset: -20px auto auto -20px;
        width: 220px;
        height: 220px;
        background: radial-gradient(circle, rgba(29,78,216,0.12), transparent 70%);
        pointer-events: none;
      }
      .story-copy { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 820px; }
      .story-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 12px;
        border-radius: 999px;
        background: rgba(255,255,255,0.12);
        border: 1px solid rgba(255,255,255,0.2);
        color: var(--abc-saffron);
        font-family: 'JetBrains Mono', monospace;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        width: fit-content;
      }

      .badge-pill { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--abc-navy); background: #E2E8F0; padding: 4px 10px; border-radius: 999px; width: fit-content; margin-top: auto; font-weight: 600; }

      /* ================= Button Design System ================= */
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        font-size: 14px;
        font-weight: 600;
        line-height: 1.2;
        padding: 10px 20px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        text-decoration: none;
        white-space: nowrap;
        user-select: none;
      }
      .btn:active {
        transform: scale(0.98);
      }
      .btn-primary {
        background: linear-gradient(135deg, var(--abc-saffron) 0%, var(--abc-saffron-hover) 100%);
        color: #FFFFFF;
        box-shadow: 0 4px 14px rgba(230, 81, 0, 0.25);
      }
      .btn-primary:hover {
        background: linear-gradient(135deg, var(--abc-saffron-hover) 0%, #BF360C 100%);
        box-shadow: 0 6px 18px rgba(230, 81, 0, 0.35);
        transform: translateY(-1px);
      }
      .btn-outline {
        background: #FFFFFF;
        border: 1px solid var(--border-strong);
        color: var(--text-dark);
        box-shadow: var(--shadow-sm);
      }
      .btn-outline:hover {
        border-color: var(--abc-navy);
        color: var(--abc-navy);
        background: #F8FAFC;
        transform: translateY(-1px);
      }
      .btn-ghost {
        background: transparent;
        border: 1px solid transparent;
        color: var(--text-subtle);
      }
      .btn-ghost:hover {
        background: #F1F5F9;
        color: var(--abc-navy);
      }
      .btn-xs { padding: 5px 10px; font-size: 12px; border-radius: 6px; }
      .btn-sm { padding: 7px 14px; font-size: 13px; border-radius: 6px; }
      .btn-lg { padding: 13px 26px; font-size: 15px; font-weight: 700; border-radius: var(--radius-sm); }
      .btn-block { width: 100%; display: flex; }

      /* Footer Four Columns with Social Buttons */
      /* ================================ Site footer ================================ */

      .site-footer {
        position: relative; overflow: hidden;
        margin-top: 72px; padding: 64px 24px 0;
        background:
          radial-gradient(1200px 400px at 12% -10%, rgba(29, 78, 216, 0.28), transparent 60%),
          linear-gradient(160deg, #0B1E2E 0%, #102B40 55%, #0B1E2E 100%);
        color: rgba(255, 255, 255, 0.78);
      }
      /* A warm bloom in the corner so the block does not read as a flat slab. */
      .site-footer-glow {
        position: absolute; right: -140px; top: -120px;
        width: 460px; height: 460px; border-radius: 50%;
        background: radial-gradient(circle, rgba(230, 81, 0, 0.22), transparent 68%);
        pointer-events: none;
      }

      .site-footer-inner {
        position: relative; z-index: 1;
        max-width: 1180px; margin: 0 auto;
        display: grid; grid-template-columns: minmax(260px, 0.85fr) minmax(0, 2.15fr);
        gap: 48px; align-items: start;
      }

      /* ------------------------------- identity ------------------------------- */
      .footer-identity { display: flex; flex-direction: column; gap: 22px; }
      /* Centred at every width so the mark and wordmark sit directly above the
         college card on desktop and tablet as well as on a phone, then eased a
         little left of true centre. The nudge is dropped on phones, where the
         column is narrow enough that it would read as misaligned. */
      .footer-brand { display: flex; align-items: center; justify-content: center; gap: 13px; }
      @media (min-width: 641px) {
        .footer-brand { transform: translateX(-22px); }
      }
      .footer-brand img, .footer-brand svg { height: 42px; width: auto; }
      .footer-brand-copy { display: flex; flex-direction: column; line-height: 1.25; }
      .footer-brand-name {
        font-family: 'Noto Serif', Georgia, serif;
        font-size: 22px; font-weight: 700; color: #FFFFFF; letter-spacing: -0.01em;
      }
      .footer-brand-slogan {
        font-family: 'Noto Serif Devanagari', 'Noto Sans Devanagari', serif;
        font-size: 14px; font-weight: 600; color: #E9B04A;
      }

      .footer-college {
        display: flex; align-items: center; gap: 14px;
        padding: 16px 18px; border-radius: 16px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.09);
        backdrop-filter: blur(6px);
      }
      .footer-college-copy { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
      .footer-college-copy small { font-size: 11.5px; color: rgba(255, 255, 255, 0.6); line-height: 1.4; }
      .footer-college-copy strong {
        font-size: 14.5px; font-weight: 700; color: #FFFFFF; line-height: 1.35;
      }

      /* -------------------------------- columns -------------------------------- */
      .footer-columns {
        /* Four equal columns in one row (Support, Quick links, Contact, Follow),
           so no column drops onto a row of its own. */
        display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px 24px;
      }
      .footer-col .footer-link { overflow-wrap: anywhere; }
      @media (max-width: 1100px) and (min-width: 901px) {
        .footer-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 760px) {
        .footer-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .footer-col { display: flex; flex-direction: column; gap: 11px; font-style: normal; }
      .footer-col h4 {
        margin-bottom: 3px; color: #FFFFFF;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 13px; font-weight: 700;
        letter-spacing: 0.1em; text-transform: uppercase;
      }

      .footer-link {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 0; border: 0; background: none; cursor: pointer;
        color: rgba(255, 255, 255, 0.74);
        font-family: inherit; font-size: 13.5px; text-align: left; text-decoration: none;
        transition: color 0.18s ease, transform 0.18s ease;
      }
      .footer-link:hover { color: #FFFFFF; transform: translateX(3px); }
      .footer-link.is-static { cursor: default; }
      .footer-link.is-static:hover { color: rgba(255, 255, 255, 0.74); transform: none; }
      .footer-link svg { flex: 0 0 auto; color: var(--abc-saffron); opacity: 0.9; }

      /* ------------------------------- bottom bar ------------------------------ */
      .site-footer-bar {
        position: relative; z-index: 1;
        max-width: 1180px; margin: 52px auto 0; padding: 20px 0 26px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
        gap: 14px;
        font-size: 12.5px; color: rgba(255, 255, 255, 0.55);
      }
      .site-footer-bar > :first-child { justify-self: start; }
      .footer-visits { justify-self: center; }
      .footer-author { display: inline-flex; align-items: center; gap: 6px; justify-self: end; }
      .footer-author strong {
        color: #FFFFFF; font-weight: 600;
        background: linear-gradient(90deg, var(--abc-saffron), #FFB74D);
        -webkit-background-clip: text; background-clip: text;
        -webkit-text-fill-color: transparent;
      }
      .footer-author-link { display: inline-flex; align-items: center; gap: 4px; text-decoration: none; border-bottom: 1px dashed rgba(255, 255, 255, 0.35); transition: border-color 0.15s ease; }
      .footer-author-link:hover { border-color: var(--abc-saffron); }
      .footer-author-link-icon { color: var(--abc-saffron); opacity: 0.85; flex: 0 0 auto; }

      @media (max-width: 900px) {
        .site-footer-inner { grid-template-columns: 1fr; gap: 40px; }
      }
      @media (max-width: 640px) {
        .site-footer { padding: 48px 18px 0; margin-top: 52px; }
        .footer-columns { grid-template-columns: 1fr; gap: 30px; }
        /* The copyright / author line stacks and centres rather than hugging the
           left edge on a narrow screen. */
        .site-footer-bar {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          gap: 10px;
          margin-top: 38px;
        }
      }


      /* ================= Auth Screen & Log in Options ================= */
      .auth-screen { display: grid; grid-template-columns: 0.95fr 1.05fr; min-height: 100vh; background: #FFFFFF; }
      .auth-brand-panel {
        background: linear-gradient(135deg, #0B1E2E 0%, #162E44 50%, #0F2537 100%);
        color: #FFFFFF; padding: 48px; display: flex; flex-direction: column; justify-content: center; 
        border-right: 4px solid transparent;
        border-image: linear-gradient(180deg, #E65100, #0284C7, #059669, #8B5CF6) 1;
      }
      .nav-actions { display: flex; align-items: center; gap: 8px; }
      .nav-lang-switch {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border-radius: 999px;
        background: #EEF2F6;
        border: 1px solid rgba(15, 23, 42, 0.08);
        flex: 0 0 auto;
      }
      .nav-lang-btn {
        border: none;
        background: transparent;
        padding: 7px 13px;
        border-radius: 999px;
        font-size: 12.5px;
        font-weight: 700;
        letter-spacing: 0.01em;
        color: var(--text-subtle);
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
      }
      .nav-lang-btn:hover { color: var(--abc-navy); }
      .nav-lang-btn.is-active {
        background: linear-gradient(135deg, var(--abc-saffron) 0%, #FF8F3D 100%);
        color: #FFFFFF;
        box-shadow: 0 3px 10px rgba(230, 81, 0, 0.32);
      }
      /* Hamburger toggle + collapsible group: invisible plumbing on desktop
         (search and actions sit inline exactly as before via display:contents),
         becomes a real dropdown panel once .nav-menu-toggle appears — see the
         <=900px rules below. */
      .nav-menu-toggle {
        display: none;
        align-items: center; justify-content: center;
        width: 40px; height: 40px; flex: 0 0 auto;
        border: 1px solid var(--border-strong, rgba(15,23,42,0.14));
        border-radius: 10px;
        background: #FFFFFF;
        color: var(--abc-navy);
        cursor: pointer;
      }
      .nav-collapse { display: contents; }
      /* Site menu: button + side drawer on wider screens; on phones the links sit in the menu panel. */
      .site-menu-btn { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex: 0 0 auto; margin-right: 4px; border: 1px solid var(--border-strong, rgba(15,23,42,0.14)); border-radius: 10px; background: #F1ECFB; color: var(--abc-navy); cursor: pointer; transition: background .15s, border-color .15s; }
      .site-menu-btn:hover { background: #E6DEFA; border-color: var(--abc-navy); }
      .site-links.site-links--panel { display: none; }
      /* Wide screens: the brand keeps its full width (the ☰ button took some
         of it); the search box is the part that gives way. */
      @media (min-width: 901px) {
        .nav-gov-brand { flex-shrink: 0; }
        .nav-lang-switch { flex-shrink: 0; }
        .nav-search { min-width: 0; flex: 1 1 200px; }
      }
      /* Small laptops / landscape tablets: Install shrinks to its icon. */
      @media (min-width: 901px) and (max-width: 1200px) {
        .install-app-btn .install-app-label { display: none; }
        .install-app-btn { padding-left: 10px; padding-right: 10px; }
        .nav-search { flex-basis: 140px; }
      }
      /* The smallest phones: both logos stay, just a size down, so the name
         never runs into the language switch or the Dashboard button. */
      @media (max-width: 360px) {
        .nav-marketing .brand-logo-frame--nav { width: 28px; height: 28px; }
        .nav-marketing .nav-gov-brand > .college-crest.college-crest { width: 28px !important; height: 28px !important; flex-basis: 28px !important; }
        .nav-marketing .landing-brand-name { font-size: 16px; }
        .nav-marketing .nav-gov-brand, .nav-marketing .landing-brand-wrap { gap: 6px; }
      }
      .site-drawer-wrap { position: fixed; inset: 0; z-index: 1200; background: rgba(15, 23, 42, 0.45); animation: siteFade .18s ease-out; }
      .site-drawer { position: absolute; top: 0; left: 0; bottom: 0; width: min(340px, 86vw); background: #fff; display: flex; flex-direction: column; box-shadow: 8px 0 30px rgba(15,23,42,.18); animation: siteSlide .22s ease-out; overflow-y: auto; }
      .site-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 18px 18px 16px; border-bottom: 3px solid var(--abc-navy); }
      .site-drawer-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .site-drawer-brand strong { display: block; font-size: 17px; color: var(--abc-navy); }
      .site-drawer-brand small { display: block; font-size: 11.5px; color: var(--text-muted); line-height: 1.3; }
      .site-drawer-close { width: 38px; height: 38px; flex: 0 0 auto; display: grid; place-items: center; border: 1px solid var(--border-light, #D9E0E8); border-radius: 8px; background: #fff; cursor: pointer; color: var(--abc-navy); }
      .site-links { list-style: none; margin: 0; padding: 10px; display: flex; flex-direction: column; gap: 2px; }
      .site-link { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border: 0; border-radius: 8px; background: none; font: inherit; font-size: 15px; font-weight: 600; color: #1F2937; text-decoration: none; cursor: pointer; text-align: left; }
      .site-link svg { color: var(--abc-saffron, #E65100); flex: 0 0 auto; }
      .site-link:hover, .site-link:focus-visible { background: #F3F6FA; color: var(--abc-navy); }
      .site-drawer-foot { margin-top: auto; padding: 16px 20px 22px; border-top: 1px solid var(--border-light, #E2E8F0); display: flex; flex-direction: column; gap: 8px; }
      .site-drawer-foot a { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--text-muted); text-decoration: none; }
      .site-drawer-foot a:hover { color: var(--abc-navy); }
      @keyframes siteSlide { from { transform: translateX(-100%); } to { transform: none; } }
      @keyframes siteFade { from { opacity: 0; } to { opacity: 1; } }
      @media (prefers-reduced-motion: reduce) { .site-drawer, .site-drawer-wrap { animation: none; } }
      .nav-dash-bar, .nav-lang-in-menu, .nav-dash-short { display: none; }
      .nav-dash-bar { align-items: center; gap: 6px; flex: 0 0 auto; margin-left: auto; white-space: nowrap; min-height: 38px; padding: 8px 14px; font-size: 13px; }
      .nav-staff-link {
        display: inline-flex; align-items: center; gap: 6px;
        border: 1px solid var(--border-strong); background: #FFFFFF; cursor: pointer;
        padding: 8px 12px; border-radius: var(--radius-sm);
        font-family: inherit; font-size: 12.5px; font-weight: 600;
        color: var(--text-subtle); white-space: nowrap;
      }
      .nav-staff-link:hover { color: var(--abc-navy); border-color: var(--abc-navy); background: #F8FAFC; }
      .nav-staff-link svg { flex: 0 0 auto; color: var(--abc-blue); }

      /* --------------------------- Nav search --------------------------- */
      .nav-search {
        position: relative;
        flex: 1 1 420px;
        max-width: 520px;
        min-width: 220px;
        margin: 0 20px;
      }
      .nav-search-field {
        display: flex;
        align-items: center;
        gap: 10px;
        height: 42px;
        padding: 0 12px 0 14px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.12);
        background: rgba(255, 255, 255, 0.94);
        box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.04);
        transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
      }
      .nav-search-field:focus-within {
        border-color: var(--abc-navy);
        background: #FFFFFF;
        box-shadow: 0 0 0 3px rgba(11, 30, 46, 0.10);
      }
      .nav-search-field.is-open { border-bottom-left-radius: 14px; border-bottom-right-radius: 14px; }
      .nav-search-icon { color: var(--text-muted); flex-shrink: 0; }
      .nav-search-input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: none;
        background: transparent;
        font-family: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
        font-size: 13.5px;
        color: var(--text-dark);
      }
      .nav-search-input::placeholder { color: var(--text-muted); opacity: 0.85; }
      .nav-search-clear {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        border: 0;
        border-radius: 50%;
        background: rgba(15, 23, 42, 0.06);
        color: var(--text-muted);
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .nav-search-clear:hover { background: rgba(15, 23, 42, 0.12); color: var(--text-dark); }

      .nav-search-panel {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        right: 0;
        z-index: 60;
        max-height: 384px;
        overflow-y: auto;
        padding: 6px;
        border-radius: 16px;
        border: 1px solid rgba(15, 23, 42, 0.10);
        background: #FFFFFF;
        box-shadow: 0 18px 44px rgba(15, 23, 42, 0.16);
        animation: searchPanelIn 0.16s ease-out;
      }
      @keyframes searchPanelIn {
        from { opacity: 0; transform: translateY(-6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .nav-search-result {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 10px 12px;
        border: 0;
        border-radius: 12px;
        background: transparent;
        text-align: left;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .nav-search-result:hover { background: rgba(11, 30, 46, 0.05); }
      .nav-search-result-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        flex-shrink: 0;
        border-radius: 10px;
        background: rgba(11, 30, 46, 0.07);
        color: var(--abc-navy);
      }
      .nav-search-result-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
      .nav-search-result-copy strong {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--text-dark);
        line-height: 1.3;
      }
      .nav-search-result-copy small {
        font-size: 11.5px;
        color: var(--text-muted);
        line-height: 1.4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .nav-search-result-tag {
        flex-shrink: 0;
        padding: 4px 9px;
        border-radius: 999px;
        background: rgba(11, 30, 46, 0.06);
        font-family: 'JetBrains Mono', monospace;
        font-size: 9.5px;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--text-muted);
      }
      .nav-search-empty {
        padding: 16px 14px;
        font-size: 12.5px;
        line-height: 1.6;
        color: var(--text-muted);
      }

      /* ------------------ Study / Career / Social hubs ------------------ */
      .section-hub { scroll-margin-top: 96px; }
      .section-hub--career { background: #F1F5F9; }
      .hub-header { max-width: 760px; margin: 0 auto 28px; }
      .hub-title { margin-bottom: 10px; }
      .hub-intro { font-size: 15px; line-height: 1.75; color: var(--text-muted); }

      .hub-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(258px, 1fr));
        gap: 18px;
      }
      .hub-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding: 20px 20px 22px;
        text-align: left;
        border-radius: 4px;
        border: 1px solid rgba(15, 23, 42, 0.18);
        border-top: 3px solid var(--abc-navy);
        background: #FFFFFF;
        scroll-margin-top: 110px;
        transition: border-top-color 0.15s ease, background 0.15s ease;
      }
      .hub-card:hover {
        border-top-color: var(--abc-saffron);
        background: var(--abc-saffron-bg);
      }
      .hub-card-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        flex: 0 0 auto;
        margin-bottom: 4px;
        border-radius: 4px;
        background: var(--abc-navy);
        color: #FFFFFF;
      }
      .hub-card-body { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
      .hub-card h3 { font-size: 16.5px; font-weight: 700; color: var(--text-dark); line-height: 1.35; }
      .hub-card p { font-size: 13.5px; line-height: 1.65; color: var(--text-muted); flex: 1; }
      .hub-card-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-top: 6px;
        padding: 0;
        border: 0;
        background: none;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        color: var(--abc-navy);
        text-decoration: none;
        cursor: pointer;
        transition: color 0.15s ease;
      }
      .hub-card-link:hover { color: var(--abc-saffron-hover); text-decoration: underline; }
      .hub-card-pending {
        margin-top: 6px;
        padding: 5px 10px;
        border-radius: 3px;
        border: 1.5px dashed rgba(15,23,42,0.3);
        font-size: 11.5px;
        font-weight: 600;
        color: var(--text-muted);
      }

      /* Flash the card or section the search jumped to. */
      .hub-card.is-highlighted,
      .section-hub.is-highlighted .hub-header {
        animation: searchFlash 2.4s ease-out;
      }
      @keyframes searchFlash {
        0%, 100% { box-shadow: 0 6px 18px rgba(15, 23, 42, 0.05); }
        12%, 60% { box-shadow: 0 0 0 3px rgba(11, 30, 46, 0.28), 0 16px 34px rgba(15, 23, 42, 0.14); }
      }

      .auth-form-panel { display: flex; flex-direction: column; justify-content: center; padding: 56px; max-width: 480px; margin: 0 auto; width: 100%; }
      .auth-tabs { display: flex; gap: 6px; background: #F1F5F9; padding: 4px; border-radius: var(--radius-sm); margin-bottom: 24px; width: fit-content; border: 1px solid var(--border-light); }
      .auth-tab { border: none; background: transparent; padding: 8px 18px; border-radius: var(--radius-sm); font-size: 13px; font-weight: 600; color: var(--text-muted); transition: all 0.2s ease; cursor: pointer; }
      .auth-tab-active { 
        background: linear-gradient(135deg, #0B1E2E 0%, #162E44 100%);
        color: #FFFFFF; font-weight: 600; box-shadow: var(--shadow-sm); 
      }
      .auth-back-link {
        display: inline-flex; align-items: center; gap: 6px; width: fit-content;
        border: 0; background: transparent; cursor: pointer; padding: 0;
        margin-bottom: 18px; font-family: inherit; font-size: 13px; font-weight: 600;
        color: var(--text-muted);
      }
      .auth-back-link:hover { color: var(--abc-navy); }
      .auth-forgot-link {
        display: block; margin-top: 8px; border: 0; background: transparent; cursor: pointer;
        padding: 0; font-family: inherit; font-size: 12.5px; font-weight: 600;
        color: var(--abc-blue); text-align: right; width: 100%;
      }
      .auth-forgot-link:hover { text-decoration: underline; }
      /* Heading, sub-copy and host note share one left edge and one rhythm,
         so the block stays aligned whether or not the host note is rendered. */
      .auth-heading { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; text-align: left; }
      .auth-heading > * { margin: 0; }
      .auth-title { font-size: 28px; line-height: 1.25; color: var(--abc-navy); letter-spacing: -0.02em; }
      .auth-sub { color: var(--text-muted); font-size: 14px; line-height: 1.65; max-width: 42ch; }
      .auth-host-note { font-size: 12.5px; line-height: 1.5; color: var(--abc-blue); word-break: break-all; }
      .boot-screen { min-height: 50vh; display: flex; align-items: center; justify-content: center; gap: 10px; color: var(--text-muted); font-size: 15px; font-weight: 500; padding: 40px 16px; text-align: center; }
      .delete-account-card { border-color: #F3C7C3 !important; }
      .delete-account-copy { margin: 0 0 12px; font-size: 14px; color: var(--text-muted); line-height: 1.55; }
      .delete-account-open { color: #B42318 !important; border-color: #F1B5B0 !important; }
      .delete-account-confirm { display: flex; flex-direction: column; gap: 10px; max-width: 420px; }
      .delete-account-confirm label { display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; font-weight: 600; color: #334155; }
      .delete-account-confirm .field-input { padding: 9px 11px; font: inherit; font-weight: 400; }
      .delete-account-actions { display: flex; gap: 8px; flex-wrap: wrap; }
      .admin-kind { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 6px; margin: 8px 0 10px; }
      .admin-kind button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 10px; border: 1px solid var(--border-light, #D9E0E8); border-radius: 8px; background: #fff; font: inherit; font-size: 13px; font-weight: 600; color: #334155; cursor: pointer; }
      .admin-kind button.is-on { border-color: var(--abc-navy, #1E3A5F); background: #EAF0F7; color: var(--abc-navy, #1E3A5F); }
      .auth-inline-link { background: none; border: 0; padding: 0; font: inherit; color: var(--abc-saffron, #E65100); font-weight: 700; text-decoration: underline; cursor: pointer; }
      .auth-staff-note { font-size: 12.5px; line-height: 1.55; color: var(--text-subtle); background: #F8FAFC; border: 1px solid var(--border-light); border-radius: 10px; padding: 9px 12px; margin: 0; }
      .btn-google {
        display: inline-flex; align-items: center; justify-content: center; gap: 10px;
        background: #fff; color: var(--text-dark); border: 1px solid var(--border-strong);
        font-weight: 600;
      }
      .btn-google:hover:not(:disabled) { background: var(--bg-card-hover); border-color: var(--text-muted); }
      .btn-google:disabled { opacity: 0.55; cursor: not-allowed; }
      .auth-or {
        display: flex; align-items: center; gap: 12px; margin: 16px 0 12px;
        color: var(--text-muted); font-size: 12.5px; font-weight: 600;
      }
      .auth-or::before, .auth-or::after { content: ""; flex: 1; height: 1px; background: var(--border-light); }
      .auth-terms-check {
        display: flex; align-items: flex-start; gap: 10px; margin: 0 0 16px;
        padding: 12px 14px; border: 1px solid var(--border-light); border-radius: var(--radius-sm);
        background: var(--bg-canvas); font-size: 13.5px; line-height: 1.55; color: var(--text-subtle);
      }
      .auth-terms-check input { margin-top: 3px; flex-shrink: 0; width: 16px; height: 16px; }
      .auth-terms-check a { color: var(--abc-blue); font-weight: 600; }

      .role-selector-wrap { display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px; }
      .role-selector-staff { display: flex; gap: 10px; }
      .role-divider { display: flex; align-items: center; gap: 10px; color: var(--text-muted); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
      .role-divider::before, .role-divider::after { content: ""; flex: 1; height: 1px; background: var(--border-light); }
      .role-current-chip {
        display: inline-flex; align-items: center; gap: 8px; width: fit-content;
        padding: 9px 14px; border-radius: var(--radius-sm);
        background: rgba(29, 78, 216, 0.07); border: 1px solid rgba(29, 78, 216, 0.18);
        color: var(--abc-navy); font-size: 13px; font-weight: 600;
      }
      .role-tab {
        flex: 1; 
        border: 1.5px solid var(--border-strong); 
        background: #FFFFFF; 
        padding: 11px 12px; 
        border-radius: var(--radius-sm); 
        font-size: 13px; 
        font-weight: 600; 
        display: inline-flex; 
        align-items: center; 
        justify-content: center; 
        gap: 8px; 
        color: var(--text-subtle); 
        transition: all 0.25s ease; 
        cursor: pointer; 
      }
      .role-tab:hover {
        border-color: var(--abc-navy);
        color: var(--abc-navy);
        background: #F8FAFC;
      }
      .role-tab-active { 
        border-color: var(--abc-navy); 
        background: var(--abc-navy); 
        color: #FFFFFF; 
        font-weight: 700; 
        box-shadow: 0 4px 12px rgba(11, 30, 46, 0.2);
      }

      .form-error {
        background: #FEF2F2;
        border: 1px solid rgba(220, 38, 38, 0.3);
        color: #DC2626;
        padding: 10px 14px;
        border-radius: var(--radius-sm);
        font-size: 13px;
        font-weight: 600;
        margin-bottom: 16px;
      }
      /* The signup confirmation, which has to survive the switch to the login
         tab — so it reads as a result, not as an error. */
      .form-success {
        display: flex;
        align-items: center;
        gap: 8px;
        background: #F0FDF4;
        border: 1px solid rgba(22, 163, 74, 0.3);
        color: #15803D;
        padding: 10px 14px;
        border-radius: var(--radius-sm);
        font-size: 13px;
        font-weight: 600;
        margin-bottom: 16px;
      }

      /* Form Fields */
      .field { display: block; margin-bottom: 16px; }
      .field-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: var(--text-subtle); }
      .field-input-wrap { display: flex; align-items: center; gap: 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); padding: 0 14px; background: #FFFFFF; transition: all 0.2s; }
      .field-icon { color: var(--text-muted); flex-shrink: 0; }
      .field-input { border: none; outline: none; padding: 12px 0; font-size: 14px; width: 100%; background: transparent; color: var(--text-dark); font-family: 'Plus Jakarta Sans', sans-serif; }
      .field-input-wrap:focus-within { border-color: var(--abc-navy); box-shadow: 0 0 0 2px rgba(11, 30, 46, 0.1); }

      /* Form Fields */
      .field { display: block; margin-bottom: 16px; }
      .field-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; color: var(--text-subtle); }
      .field-input-wrap { display: flex; align-items: center; gap: 10px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm); padding: 0 14px; background: #FFFFFF; transition: all 0.2s; }
      .field-icon { color: var(--text-muted); flex-shrink: 0; }
      .field-input { border: none; outline: none; padding: 12px 0; font-size: 14px; width: 100%; background: transparent; color: var(--text-dark); font-family: 'Plus Jakarta Sans', sans-serif; }
      .field-input-wrap:focus-within { border-color: var(--abc-navy); box-shadow: 0 0 0 2px rgba(11, 30, 46, 0.1); }
      /* One box only: the wrapper draws the border, the input inside stays bare. */
      .field .field-input-wrap > .field-input { border: 0 !important; border-radius: 0 !important; box-shadow: none !important; outline: none !important; background: transparent !important; padding: 12px 0 !important; min-width: 0; }

      /* Faculty / staff header: buttons share the line with the email / ID chips */
      .fac-social-grid .fac-hero-actions { margin-left: auto; }
      .fac-social-grid .fac-hero-actions .btn { padding: 8px 16px; font-size: 13.5px; }
      @media (max-width: 640px) { .fac-social-grid .fac-hero-actions { margin-left: 0; width: 100%; } .fac-social-grid .fac-hero-actions .btn { flex: 1 1 auto; justify-content: center; } }

      /* Wizard / Setup Flow */
      .wizard-screen {
        width: min(100%, 1180px);
        margin: 0 auto;
        min-height: calc(100vh - 68px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 32px 20px 72px;
      }
      .wizard-card {
        width: min(100%, 880px);
        background: #FFFFFF;
        border: 1px solid var(--border-light);
        border-top: 4px solid var(--abc-navy);
        border-radius: var(--radius);
        padding: 30px 28px;
        box-shadow: var(--shadow-md);
      }
      .wizard-card .wizard-title {
        margin: 0;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .wizard-exit { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border, #E2E8F0); }
      .wizard-card .wizard-sub {
        margin: 8px 0 0;
        color: var(--text-muted);
        line-height: 1.6;
      }

      /* Dashboard */
      .dash-grid { max-width: 1120px; margin: 0 auto; padding: 36px 24px 80px; display: grid; grid-template-columns: 2.2fr 1fr; gap: 24px; align-items: start; }
      .card { background: #FFFFFF; border: 1px solid var(--border-light); border-radius: var(--radius); padding: 24px; box-shadow: var(--shadow-sm); }
      .dash-name { font-size: 28px; color: var(--abc-navy); margin: 0; }
      .dash-meta { color: var(--text-muted); font-size: 13px; margin-top: 4px; }

      .dash-modules { grid-column: 1 / -1; }
      .dash-section-title { font-size: 18px; margin-bottom: 18px; display: flex; align-items: center; gap: 8px; color: var(--abc-navy); }

      /* Organized Faculty Profile Layout */
      .faculty-profile-hero { display: flex; flex-direction: column; gap: 16px; border-top: 4px solid var(--abc-navy); }
      .fac-hero-cover { min-height: 120px; border-radius: 14px; background: linear-gradient(135deg,#0B1E2E,#1D4ED8,#059669); position: relative; overflow: hidden; display: flex; align-items: flex-start; justify-content: flex-end; padding: 14px; }
      .fac-hero-main { display: flex; gap: 20px; align-items: flex-start; flex: 1; min-width: 280px; }
      .fac-pfp-wrap { display: flex; flex-direction: column; align-items: center; gap: 7px; flex-shrink: 0; }
      /* Phone header: "CSM" beside the crest once the full name is hidden. */
      .app-brand-college-short { display: none; font-weight: 800; font-size: 15px; letter-spacing: 0.04em; color: var(--abc-navy); }
      /* Profile banner photos + drawn avatars (src/lib/ProfileArt.jsx). */
      /* Profile banner: abstract navy + saffron with flowing lines and a faint crest. */
      .profile-art-cover {
        position: relative; overflow: hidden;
        background:
          radial-gradient(520px 260px at 92% 10%, rgba(232, 174, 74, 0.45), transparent 65%),
          radial-gradient(480px 240px at 8% 110%, rgba(56, 189, 248, 0.28), transparent 65%),
          linear-gradient(120deg, #081A45 0%, #0F2C6E 55%, #16358C 100%);
      }
      .profile-art-lines { position: absolute; inset: 0; width: 100%; height: 100%; }
      .profile-art-lines path { fill: none; stroke: rgba(255, 255, 255, 0.13); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
      .profile-art-lines path:nth-child(2) { stroke: rgba(232, 174, 74, 0.35); }
      .profile-art-dots {
        position: absolute; inset: 0;
        background-image: radial-gradient(rgba(255, 255, 255, 0.16) 1px, transparent 1.4px);
        background-size: 18px 18px;
        -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 35%, transparent 75%);
        mask-image: linear-gradient(90deg, transparent 0%, #000 35%, transparent 75%);
      }
      .profile-art-crest {
        position: absolute; right: 4%; top: 50%; width: 120px; height: 120px; transform: translateY(-50%);
        border-radius: 50%; opacity: 0.16; filter: grayscale(1) brightness(2.2); mix-blend-mode: screen;
      }
      .profile-art-cover::after {
        content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 4px;
        background: linear-gradient(90deg, #FF9933 0 33.3%, #FFFFFF 33.3% 66.6%, #138808 66.6%);
        opacity: 0.85;
      }
      /* Laptops and PCs (mouse): no arrow buttons on the menu — the mouse
         wheel and the slide bar scroll it. Phones and tablets keep them. */
      @media (hover: hover) and (pointer: fine) {
        .app-nav-arrow { display: none !important; }
        .app-header .app-nav-wrap.has-rail { padding-left: 0; padding-right: 0; }
      }
      .campus-cover { position: relative; overflow: hidden; background: #0B1E4F; }
      .campus-cover img {
        position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
        opacity: 0; transform: scale(1.04); transition: opacity 1.2s ease, transform 7s ease-out;
      }
      .campus-cover img.is-active { opacity: 1; transform: scale(1); }
      .campus-cover-wash {
        position: absolute; inset: 0;
        background: linear-gradient(100deg, rgba(11, 30, 79, 0.88) 0%, rgba(11, 30, 79, 0.55) 45%, rgba(11, 30, 79, 0.25) 100%);
      }
      .campus-cover > :not(img):not(.campus-cover-wash):not(.campus-cover-art) { position: relative; z-index: 1; }
      .campus-cover > .campus-cover-art { position: absolute; inset: 0; }
      .campus-cover-art .profile-art-crest { width: 150px; height: 150px; right: 3%; opacity: 0.1; }
      .avatar-cycle { position: relative; display: block; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; }
      .avatar-cycle-item { position: absolute; inset: 0; opacity: 0; transition: opacity 0.8s ease; }
      .avatar-cycle-item.is-active { opacity: 1; }
      .avatar-cycle-item img { width: 100%; height: 100%; display: block; object-fit: cover; transform: translateY(4%) scale(1.04); }
      .avatar-cycle .avatar-illustration { width: 100%; height: 100%; display: block; object-fit: cover; transform: translateY(6%) scale(1.06); }
      .avatar-cycle .avatar-figure { width: 100%; height: 100%; display: block; }
      .profile-avatar.profile-avatar-art { padding: 0; overflow: hidden; background: #E2E8F0; }
      .fac-pfp-placeholder.fac-pfp-art { padding: 0; overflow: hidden; border: 3px solid #fff; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.16); background: #E2E8F0; }
      .fac-pfp-placeholder { width: 88px; height: 88px; border-radius: 50%; background: #F1F5F9; display: flex; align-items: center; justify-content: center; color: var(--abc-navy); border: 2px dashed var(--border-strong); flex-shrink: 0; font-size: 27px; font-weight: 700; letter-spacing: .5px; }
      .fac-info { display: flex; flex-direction: column; gap: 4px; flex: 1; }
      .fac-name-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
      .fac-designation-meta { font-size: 14px; font-weight: 600; color: var(--abc-navy); margin-top: 2px; }
      .fac-about { font-size: 13.5px; line-height: 1.6; color: var(--text-subtle); margin: 8px 0 0; max-width: 640px; white-space: pre-line; }

      .pending-status { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; background: #FFF7ED; color: #B45309; border: 1px solid #FED7AA; font-size: 12px; font-weight: 700; margin-bottom: 10px; }
      .pending-status--rejected { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
      .pending-upload { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 14px 0 16px; }
      .pending-drop { width: 100%; min-height: 170px; border: 2px dashed var(--border-strong); border-radius: 14px; background: #F8FAFC; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer; padding: 0; }
      .pending-drop:hover { border-color: var(--abc-navy); }
      .pending-drop img { width: 100%; max-height: 260px; object-fit: contain; background: #FFFFFF; display: block; }
      .pending-drop-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 16px; color: var(--abc-navy); text-align: center; }
      .pending-drop-empty strong { font-size: 14px; }
      .pending-drop-empty small { font-size: 12px; color: var(--text-muted); }

      .pending-panel { border-left: 4px solid #F59E0B; }
      .pending-panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
      .pending-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; margin-top: 14px; }
      .pending-card { display: flex; gap: 12px; padding: 12px; border: 1px solid var(--border-light); border-radius: 12px; background: #FFFFFF; min-width: 0; }
      .pending-card-proof { flex: 0 0 104px; height: 78px; border: 1px solid var(--border-light); border-radius: 8px; background: #F1F5F9; padding: 0; overflow: hidden; cursor: zoom-in; display: flex; align-items: center; justify-content: center; }
      .pending-card-proof:disabled { cursor: default; }
      .pending-card-proof img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .pending-card-proof span { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 11px; color: var(--text-muted); text-align: center; padding: 4px; }
      .pending-card-body { flex: 1; min-width: 0; }
      .pending-card-name { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pending-card-name strong { font-size: 14.5px; color: var(--text-dark); overflow-wrap: anywhere; }
      .pending-card-email { display: flex; align-items: center; gap: 5px; margin: 4px 0 0; font-size: 12.5px; color: var(--text-subtle); overflow-wrap: anywhere; }
      .pending-card-date { margin: 2px 0 0; font-size: 11.5px; color: var(--text-muted); }
      .pending-actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
      .pending-reject { margin-top: 10px; }
      .pending-reject .field-input { width: 100%; font-size: 13px; }
      .pending-zoom { max-width: 720px; }
      .pending-zoom img { width: 100%; max-height: 75vh; object-fit: contain; display: block; }
      @media (max-width: 520px) {
        .pending-list { grid-template-columns: 1fr; }
        .pending-card { flex-direction: column; }
        .pending-card-proof { flex-basis: auto; width: 100%; height: 150px; }
        .pending-actions .btn { flex: 1; justify-content: center; }
      }
      .fac-institution-meta { font-size: 13px; color: var(--text-muted); display: flex; align-items: center; gap: 4px; margin-top: 2px; }
      
      .fac-social-grid { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; align-items: center; }
      .fac-hero-actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
      .social-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; padding: 6px 14px; border-radius: 999px; text-decoration: none; transition: all 0.2s ease; box-shadow: var(--shadow-sm); }
      .social-badge-li { background: #E0F2FE; color: #0369A1; border: 1px solid rgba(3, 105, 161, 0.25); }
      .social-badge-li:hover { background: #0A66C2; color: #FFFFFF; transform: translateY(-1px); }
      .social-badge-orcid { background: #ECFDF5; color: #047857; border: 1px solid rgba(4, 120, 87, 0.25); }
      .social-badge-orcid:hover { background: #047857; color: #FFFFFF; transform: translateY(-1px); }
      .social-badge-scholar { background: #FEF3C7; color: #B45309; border: 1px solid rgba(180, 83, 9, 0.25); }
      .social-badge-scholar:hover { background: #B45309; color: #FFFFFF; transform: translateY(-1px); }
      .social-badge-email { background: #F1F5F9; color: var(--text-subtle); border: 1px solid var(--border-strong); }


      /* Language picker — blocking, shown on every fresh page load (see
         App()'s askLang state). Sits above everything else, including the
         sticky nav. */
      .lang-picker-overlay {
        position: fixed; inset: 0; z-index: 300;
        background: rgba(11, 30, 46, 0.62);
        backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center;
        padding: 24px;
      }
      .lang-picker-card {
        background: #FFFFFF;
        border-top: 4px solid var(--abc-saffron);
        border-radius: var(--radius);
        width: 100%; max-width: 440px;
        padding: 36px 32px 32px;
        box-shadow: var(--shadow-lg);
        text-align: center;
      }
      .lang-picker-icon {
        width: 52px; height: 52px; margin: 0 auto 20px;
        border-radius: 50%;
        background: rgba(29, 78, 216, 0.1);
        color: var(--abc-blue, #1D4ED8);
        display: flex; align-items: center; justify-content: center;
      }
      .lang-picker-title { display: flex; flex-direction: column; gap: 10px; font-size: 20px; font-weight: 700; color: var(--abc-navy); line-height: 1.4; margin: 0 0 18px; }
      .lang-picker-title span:last-child { font-size: 19px; }
      .lang-picker-sub { display: flex; flex-direction: column; gap: 8px; font-size: 13.5px; color: var(--text-subtle); line-height: 1.6; margin: 0 0 36px; }
      .lang-picker-actions { display: flex; gap: 14px; justify-content: center; }
      .lang-picker-btn { flex: 1; max-width: 160px; }

      /* Language picker (once per visit) — government-portal style. */
      .lp-overlay {
        position: fixed; inset: 0; z-index: 300;
        background: rgba(11, 30, 46, 0.66);
        backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center;
        padding: 16px; animation: lpFade .2s ease-out;
      }
      .lp-card {
        width: 100%; max-width: 460px; background: #FFFFFF; border-radius: 10px;
        overflow: hidden; box-shadow: 0 24px 60px rgba(11, 30, 46, 0.35);
        animation: lpRise .24s ease-out;
      }
      .lp-tricolour { height: 5px; background: linear-gradient(90deg, #FF9933 0 33.33%, #FFFFFF 33.33% 66.66%, #138808 66.66% 100%); }
      .lp-head {
        display: flex; align-items: center; gap: 12px; padding: 16px 22px;
        background: var(--abc-navy, #1E3A5F); color: #FFFFFF;
      }
      .lp-head .brand-logo-frame--nav { width: 40px; height: 40px; }
      .lp-head-divider { width: 1px; align-self: stretch; background: rgba(255, 255, 255, 0.3); }
      .lp-head-copy { display: flex; flex-direction: column; line-height: 1.15; }
      .lp-head-copy strong { font-size: 19px; font-weight: 800; letter-spacing: 0.01em; }
      .lp-head-copy small { font-size: 12.5px; color: #FFD8A8; font-family: 'Noto Serif Devanagari', serif; }
      .lp-body { padding: 22px 22px 20px; }
      .lp-eyebrow {
        display: inline-flex; align-items: center; gap: 6px; margin: 0 0 8px;
        font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
        color: var(--abc-saffron, #E65100);
      }
      .lp-card .lp-title { margin: 0 0 18px; font-size: 21px; font-weight: 800; color: var(--abc-navy, #1E3A5F); line-height: 1.3; }
      .lp-title span { display: block; font-size: 17px; font-weight: 700; color: #3B4A5C; margin-top: 2px; font-family: 'Noto Serif Devanagari', serif; }
      .lp-options { display: flex; flex-direction: column; gap: 10px; }
      .lp-option {
        display: flex; align-items: center; gap: 14px; width: 100%; text-align: left;
        padding: 14px 16px; border: 1.5px solid #D5DDE7; border-left: 4px solid var(--abc-navy, #1E3A5F);
        border-radius: 8px; background: #FFFFFF; cursor: pointer; font: inherit; color: #1B1F24;
        transition: border-color .15s, background .15s, transform .15s;
      }
      .lp-option:hover, .lp-option:focus-visible {
        border-color: var(--abc-saffron, #E65100); border-left-color: var(--abc-saffron, #E65100);
        background: #FFF8F1; outline: none;
      }
      .lp-option:active { transform: scale(0.99); }
      .lp-option.is-last { background: #F3F7FC; border-color: #9FB4CE; border-left-color: #138808; }
      .lp-glyph {
        flex: 0 0 46px; height: 46px; border-radius: 8px; display: grid; place-items: center;
        background: var(--abc-navy, #1E3A5F); color: #FFFFFF; font-size: 22px; font-weight: 800;
      }
      .lp-option[lang="mr"] .lp-glyph { background: var(--abc-saffron, #E65100); font-family: 'Noto Serif Devanagari', serif; }
      .lp-option-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      .lp-option-copy strong { font-size: 17px; font-weight: 800; }
      .lp-option-copy small { font-size: 13px; color: #5A6778; }
      .lp-arrow { flex: 0 0 auto; color: #8A97A8; }
      .lp-last {
        flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px;
        font-size: 11.5px; font-weight: 700; color: #138808; white-space: nowrap;
      }
      .lp-card .lp-note { margin: 16px 0 0; font-size: 12.5px; line-height: 1.55; color: #5A6778; }
      .lp-note span { display: block; }
      @keyframes lpFade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes lpRise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      @media (prefers-reduced-motion: reduce) { .lp-overlay, .lp-card { animation: none; } }
      @media (max-width: 380px) {
        .lp-head { padding: 14px 16px; gap: 10px; }
        .lp-body { padding: 18px 16px 16px; }
        .lp-title { font-size: 19px; }
        .lp-option { padding: 12px 12px; gap: 12px; }
        .lp-glyph { flex-basis: 40px; height: 40px; font-size: 19px; }
      }
      .install-app-btn { display: inline-flex; align-items: center; gap: 6px; }
      /* Dashboard header "Install app": a saffron pill that disappears by
         itself once the app is installed on this device (the browser stops
         offering it) and comes back if the app is uninstalled. */
      .header-install {
        display: inline-flex; align-items: center; gap: 8px; flex: none;
        height: 38px; padding: 0 14px 0 5px; border-radius: 999px;
        border: 1px solid rgba(230, 81, 0, 0.35);
        background: linear-gradient(180deg, #FFF7F0, #FFEBDC);
        color: #B23C00; font-size: 13.5px; font-weight: 700; white-space: nowrap;
        box-shadow: 0 1px 2px rgba(230, 81, 0, 0.12);
        transition: background 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
      }
      .header-install:hover { background: linear-gradient(180deg, #FFEBDC, #FFD9BF); box-shadow: 0 4px 12px rgba(230, 81, 0, 0.22); transform: translateY(-1px); }
      .header-install-icon {
        display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%;
        background: linear-gradient(135deg, #FF8A3D, #E65100); color: #fff;
      }
      @media (max-width: 900px) {
        .header-install { padding: 0 5px; }
        .header-install-label { display: none; }
      }
      @media (max-width: 380px) {
        .app-brand-college-short { display: none !important; }
      }
      /* Phones only: desktop visitors have the nav button. */
      .install-banner { display: none; }
      @media (max-width: 760px) {
        /* A small popup floating over the page (not part of the layout), so
           it never pushes the college header down. */
        .install-banner {
          display: flex; align-items: center; gap: 10px; position: fixed; z-index: 300;
          top: calc(10px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
          width: min(360px, calc(100% - 20px)); padding: 10px 12px 10px 12px; border-radius: 14px;
          background: #2B2C30; color: #E8EAED;
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.4);
          animation: install-banner-in 0.35s ease-out both;
        }
      }
      .install-banner-icon {
        flex: 0 0 40px; width: 40px; height: 40px; border-radius: 10px; background: #fff; object-fit: cover;
      }
      .install-banner-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; line-height: 1.25; }
      .install-banner-text strong { font-size: 13.5px; font-weight: 500; color: #F1F3F4; }
      .install-banner-text small { font-size: 12px; color: #BDC1C6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .install-banner-cta {
        flex: 0 0 auto; min-height: 40px; padding: 0 8px; border: 0; background: none; cursor: pointer;
        font: inherit; font-size: 14.5px; font-weight: 600; color: #81C995; border-radius: 10px;
      }
      .install-banner-cta:active { background: rgba(129, 201, 149, 0.12); }
      .install-banner-cta:focus-visible { outline: 2px solid #81C995; outline-offset: 2px; }
      .install-banner-close {
        position: absolute; top: -6px; right: -4px; width: 26px; height: 26px; padding: 0;
        border: 2px solid #fff; border-radius: 50%; background: #5F6368; color: #fff; cursor: pointer;
        display: inline-flex; align-items: center; justify-content: center;
      }
      @keyframes install-banner-in { from { opacity: 0; transform: translate(-50%, -10px); } to { opacity: 1; transform: translateX(-50%); } }
      @media (prefers-reduced-motion: reduce) {
        .install-banner { animation: none; }
      }

      /* College YouTube channel: profile card + the students' subscribe step */
      .yt-card { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
      .yt-card-avatar { width: 56px; height: 56px; border-radius: 50%; flex: 0 0 56px; border: 2px solid var(--border-light); }
      .yt-card-copy { flex: 1 1 200px; min-width: 0; }
      .yt-card-copy .profile-section-kicker { display: inline-flex; align-items: center; gap: 6px; }
      .yt-card-copy h2 { margin: 4px 0 2px; font-size: 18px; }
      .yt-card-copy p { margin: 0; font-size: 14px; color: var(--text-muted); }
      .yt-subscribe-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        min-height: 44px; padding: 0 18px; border-radius: 999px; text-decoration: none;
        background: #0F0F0F; color: #fff; font-weight: 700; font-size: 15px;
      }
      .yt-subscribe-btn:hover { background: #272727; }
      .yt-subscribe-btn:focus-visible { outline: 3px solid #FF0000; outline-offset: 2px; }
      .yt-subscribe-btn-lg { width: 100%; min-height: 52px; font-size: 17px; background: #FF0000; }
      .yt-subscribe-btn-lg:hover { background: #CC0000; }
      .ig-follow-btn, .ig-follow-btn:hover { background: #C13584; }
      .ig-follow-btn:hover { background: #A52A6F; }
      .yt-gate .ig-follow-btn { margin-top: 14px; }
      .yt-subscribe-btn-lg svg rect { fill: #fff; }
      .yt-subscribe-btn-lg svg path { fill: #FF0000; }
      .yt-gate { text-align: center; max-width: 420px; margin: 0 auto; }
      .yt-gate-step { margin: 0 0 22px; font-size: 13px; font-weight: 700; color: var(--abc-saffron); letter-spacing: 0.03em; text-transform: uppercase; }
      .yt-gate .yt-gate-avatar { width: 96px; height: 96px; border-radius: 50%; margin: 24px auto 18px; display: block; box-shadow: 0 0 0 4px #fff, 0 0 0 6px #FF0000; }
      .yt-gate .auth-sub { margin-bottom: 20px; }
      .yt-gate-handle { margin: 10px 0 0; font-size: 13px; color: var(--text-muted); }
      .install-steps-card { text-align: left; }
      .install-steps-card .lang-picker-title { text-align: center; }
      .install-steps { list-style: none; padding: 0; margin: 0 0 24px; display: flex; flex-direction: column; gap: 14px; }
      .install-steps li { display: flex; align-items: center; gap: 12px; font-size: 14.5px; color: var(--text-muted); line-height: 1.5; }
      .install-step-icon {
        flex: 0 0 36px; height: 36px; border-radius: 50%;
        display: inline-flex; align-items: center; justify-content: center;
        background: rgba(29, 78, 216, 0.1); color: var(--abc-blue, #1D4ED8);
      }

      /* Modals & Tables */
      .modal-overlay { position: fixed; inset: 0; background: rgba(11, 30, 46, 0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 100; padding: 24px; }
      .modal-card { background: #FFFFFF; border: 1px solid var(--border-light); border-top: 4px solid var(--abc-saffron); width: 100%; max-width: 500px; border-radius: var(--radius); padding: 28px; box-shadow: var(--shadow-lg); }
      .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--border-light); padding-bottom: 12px; color: var(--abc-navy); }

      .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      /* Upload dialog (notes or question paper): fixed header and footer,
         scrolling middle, two-column fields on wider screens. */
      .modal-card.upload-modal {
        max-width: 720px; padding: 0; display: flex; flex-direction: column;
        max-height: min(88dvh, 820px); overflow: hidden;
      }
      .upload-modal-head {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
        padding: 20px 24px 14px; border-bottom: 1px solid var(--border-light);
      }
      .upload-modal-head h3 { margin: 0; font-size: 19px; color: var(--abc-navy); }
      .upload-modal-head p { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
      .upload-modal-close { flex: none; }
      .upload-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 20px; }
      .upload-modal-foot {
        display: flex; justify-content: flex-end; gap: 10px;
        padding: 14px 24px; border-top: 1px solid var(--border-light); background: #F8FAFC;
      }
      .upload-kind {
        display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; margin-bottom: 16px;
        border-radius: 10px; background: #EEF2F7;
      }
      .upload-kind button {
        display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        padding: 9px 12px; border: 0; border-radius: 8px; background: transparent;
        font-size: 14px; font-weight: 700; color: #475569;
      }
      .upload-kind button.is-active { background: #fff; color: var(--abc-navy); box-shadow: 0 1px 3px rgba(11, 30, 46, 0.15); }
      .upload-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; }
      .upload-grid .field { margin-top: 0; min-width: 0; }
      .upload-span-2 { grid-column: 1 / -1; min-width: 0; }
      .upload-opt { font-style: normal; font-weight: 400; color: var(--text-muted); }
      .upload-textarea { width: 100%; resize: vertical; min-height: 64px; padding: 10px 12px; }
      .upload-files-label { display: block; margin-top: 12px; }
      .upload-drop { display: flex; align-items: center; gap: 12px; }
      .upload-drop-icon { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: #fff; }
      .upload-drop-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .upload-drop-text strong { font-size: 14px; }
      .upload-drop-text small { font-size: 12px; color: var(--text-muted); font-weight: 500; }
      .upload-drop.has-files { border-style: solid; }
      .upload-file-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      @media (max-width: 640px) {
        .modal-card.upload-modal { max-height: 92dvh; }
        .upload-modal-head, .upload-modal-body, .upload-modal-foot { padding-left: 16px; padding-right: 16px; }
        .upload-grid { grid-template-columns: 1fr; }
        .upload-modal-foot .btn { flex: 1; justify-content: center; }
      }

      /* Landscape layouts: on wide screens forms and dialogs use the width
         (fields side by side) instead of one long tall column. Phones keep
         the single column. */
      @media (min-width: 900px) {
        .wizard-card { width: min(100%, 1040px); }
        .wizard-card form, .profile-card form { display: grid; gap: 0 20px; align-items: start; }
        .wizard-card form { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .profile-card form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .wizard-card form .two-col, .profile-card form .two-col { display: contents; }
        .wizard-card form > .btn-block, .profile-card form > .btn-block,
        .profile-card form > textarea, .profile-card form > label.field-label { grid-column: 1 / -1; }
        .wizard-card form > .btn-block { justify-self: end; width: auto; min-width: 260px; }
        .modal-card.upload-modal { max-width: 1020px; }
        .upload-modal-body { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 28px; align-items: start; }
        .upload-pane--files .upload-files-label { margin-top: 0; }
        .upload-pane--files .upload-drop { min-height: 170px; flex-direction: column; justify-content: center; text-align: center; }
        .upload-pane--files .upload-drop-text { align-items: center; }
      }

      /* Phones turned sideways and small tablets: two columns, not the full
         desktop three. */
      @media (min-width: 640px) and (max-width: 899px) {
        .wizard-card form, .profile-card form { display: grid; gap: 0 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
        .wizard-card form .two-col, .profile-card form .two-col { display: contents; }
        .wizard-card form > .btn-block, .profile-card form > .btn-block,
        .profile-card form > textarea, .profile-card form > label.field-label { grid-column: 1 / -1; }
        .modal-card.upload-modal { max-width: 820px; }
        .upload-modal-body { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 20px; align-items: start; }
        .upload-pane--files .upload-files-label { margin-top: 0; }
        .upload-grid { grid-template-columns: 1fr 1fr; }
      }
      /* Short screens (a phone on its side): tighter dialogs that scroll inside. */
      @media (max-height: 520px) {
        .modal-overlay { padding: 8px; }
        .modal-card.upload-modal { max-height: 96dvh; }
        .upload-modal-head { padding: 10px 16px 8px; }
        .upload-modal-body { padding: 10px 16px 12px; }
        .upload-modal-foot { padding: 8px 16px; }
        .upload-kind { margin-bottom: 10px; }
      }

      /* Question Papers page: faculty uploads. */
      .pyq-faculty { max-width: 900px; margin: 28px auto 0; }
      .pyq-faculty-head h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 20px; color: var(--abc-navy); }
      .pyq-faculty-head p { margin: 4px 0 12px; font-size: 13.5px; color: var(--text-muted); }
      .pyq-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
      .pyq-chips button {
        padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border-light);
        background: #fff; font-size: 13px; font-weight: 700; color: #334155;
      }
      .pyq-chips button.is-active { background: var(--abc-navy); border-color: var(--abc-navy); color: #fff; }
      .pyq-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border-light); border-radius: 10px; background: #fff; }
      .pyq-item { display: flex; align-items: center; gap: 14px; padding: 12px 14px; }
      .pyq-item + .pyq-item { border-top: 1px solid var(--border-light); }
      .pyq-item-year {
        flex: 0 0 64px; display: flex; flex-direction: column; align-items: center;
        padding-right: 12px; border-right: 2px solid #CBD5E1; color: #C62828; line-height: 1.1;
      }
      .pyq-item-year strong { font-size: 17px; font-weight: 800; }
      .pyq-item-year small { font-size: 11.5px; font-weight: 700; }
      .pyq-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; text-align: left; }
      .pyq-item-body strong { font-size: 15px; color: var(--abc-navy); overflow-wrap: anywhere; }
      .pyq-item-body small { font-size: 12.5px; color: var(--text-muted); }
      .pyq-item-files { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
      .pyq-dl {
        display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 6px;
        border: 1px solid #F3C4C4; background: #FFF5F5; color: #B42318; font-size: 13px; font-weight: 700; text-decoration: none;
      }
      .pyq-dl:hover { background: #C62828; border-color: #C62828; color: #fff; }
      @media (max-width: 560px) {
        .pyq-item { flex-wrap: wrap; }
        .pyq-item-files { width: 100%; justify-content: flex-start; padding-left: 78px; }
      }


      /* ================================================================
         DnyanSetu LAYOUT REPAIR / APP SHELL
         These rules intentionally come last so they override legacy
         dashboard styles without breaking the other views.
         ================================================================ */

      .app-header {
        position: sticky;
        top: 0;
        z-index: 80;
        height: 68px;
        width: 100%;
        background: #FFFFFF;
        border-bottom: 1px solid var(--border-light);
        box-shadow: 0 2px 12px rgba(15,23,42,.06);
      }
      .app-header-inner {
        width: min(1440px, 100%);
        height: 100%;
        margin: 0 auto;
        padding: 0 28px;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 28px;
      }
      .app-brand {
        border: 0;
        background: transparent;
        padding: 0;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif;
        font-size: 21px;
        font-weight: 700;
        white-space: nowrap;
      }
      .app-brand-mark {
        width: 40px;
        height: 40px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        overflow: hidden;
        background: transparent;
        border: 0;
        box-shadow: none;
        padding: 0;
      }
      /* The bar now lists every destination the account can reach, which is more
         than fits on a narrow laptop. It scrolls sideways rather than pushing
         the sign-out button off the edge. */
      /* "justify-content: center" on a scrolling row pushes the overflow off
         BOTH ends, and the left end can never be scrolled back to — that is
         how Home and RaktSetu vanished. Auto margins centre the row when it
         fits and fall back to a normal left-aligned scroll when it does not. */
      .app-navigation {
        min-width: 0;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 4px;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
      }
      /* The links plus, when they overflow, a slide bar under them (see
         TopNavApp) -- otherwise RaktSetu hid off the right edge. */
      .app-nav-wrap { position: relative; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: center; }
      .app-nav-wrap.has-rail { padding: 0 34px 10px; }
      /* ‹ › at the two ends, beside the slide bar. Faded out at either end. */
      .app-nav-arrow {
        position: absolute;
        top: 50%;
        transform: translateY(calc(-50% - 5px));
        z-index: 1;
        width: 30px;
        height: 30px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--border-light);
        border-radius: 50%;
        background: #FFFFFF;
        color: var(--abc-navy);
        box-shadow: 0 1px 4px rgba(15,23,42,.12);
        cursor: pointer;
        padding: 0;
      }
      .app-nav-arrow--left { left: 2px; }
      .app-nav-arrow--right { right: 2px; }
      .app-nav-arrow:hover:not(:disabled) { background: #F1F5F9; }
      .app-nav-arrow:disabled { opacity: .35; cursor: default; box-shadow: none; }
      .app-nav-rail {
        position: absolute;
        left: 40px;
        right: 40px;
        bottom: 3px;
        height: 5px;
        border-radius: 5px;
        background: #E2E8F0;
        cursor: pointer;
        touch-action: none;
      }
      .app-nav-rail::before { content: ''; position: absolute; inset: -7px 0; }
      .app-nav-thumb {
        position: absolute;
        top: 0;
        bottom: 0;
        min-width: 28px;
        border-radius: 5px;
        background: #64748B;
        cursor: grab;
      }
      .app-nav-rail:hover .app-nav-thumb { background: var(--abc-navy); }
      /* Phones: the ‹ › arrows only (and a finger swipe), no slide bar. */
      @media (max-width: 768px) {
        .app-nav-rail { display: none; }
        .app-nav-wrap.has-rail { padding-bottom: 0; }
        .app-nav-arrow { transform: translateY(-50%); }
      }
      .app-navigation > :first-child { margin-left: auto; }
      .app-navigation > :last-child { margin-right: auto; }
      /* Two short lines instead of one long one, so the links get the room. */
      .app-brand .app-brand-college { white-space: normal; max-width: 220px; }

      /* Laptops: the links move to their own row under the brand, as on phones,
         instead of hiding behind a sideways scroll. */
      @media (max-width: 1360px) {
        .app-header { height: auto; }
        .app-header-inner { min-height: 68px; row-gap: 0; }
        .app-nav-wrap { grid-column: 1 / -1; grid-row: 2; border-top: 1px solid var(--border-light); }
        .app-navigation { min-height: 46px; }
      }
      .app-navigation::-webkit-scrollbar { display: none; }
      .app-nav-item {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
        border: 0;
        background: transparent;
        padding: 0 12px;
        min-height: 44px;
        color: var(--text-muted);
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
        text-decoration: none;
      }
      .app-nav-item:hover { color: var(--abc-navy); background: #F8FAFC; }
      .app-nav-item.active { color: var(--abc-navy); font-weight: 700; }
      .app-nav-item.active::after {
        content: '';
        position: absolute;
        left: 8px;
        right: 8px;
        bottom: 0;
        height: 3px;
        border-radius: 3px 3px 0 0;
        background: linear-gradient(90deg,#E65100,#0284C7,#059669,#8B5CF6);
      }
      .app-header-right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        min-width: 0;
      }
      .header-profile-button {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        border: 0;
        background: transparent;
        padding: 5px 10px;
        border-radius: 10px;
        min-width: 0;
        min-height: 38px;
      }
      .header-profile-button:not(:disabled):hover { background: #F8FAFC; }
      .header-profile-button:disabled { cursor: default; opacity: 1; }
      .header-profile-button { cursor: pointer; }
      .header-avatar {
        width: 34px;
        height: 34px;
        flex: 0 0 34px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #E0F2FE;
        color: #0369A1;
        font-size: 11px;
        font-weight: 800;
        overflow: hidden;
      }
      .header-user-info {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        min-width: 0;
        line-height: 1.15;
      }
      .header-user-info strong {
        max-width: 135px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        color: var(--text-dark);
      }
      .header-user-info small { margin-top: 3px; font-size: 10px; color: var(--text-muted); text-transform: capitalize; }
      .header-logout {
        width: 38px;
        height: 38px;
        border: 1px solid var(--border-light);
        background: #FFFFFF;
        color: var(--text-muted);
        border-radius: 10px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .header-logout:hover { color: #DC2626; background: #FEF2F2; border-color: #FCA5A5; }
      .role-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 12px;
        border-radius: 999px;
        font-family: 'JetBrains Mono', monospace;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        border: 1px solid transparent;
      }
      .role-student { background: #E0F2FE; color: #0369A1; border-color: #BAE6FD; }
      .role-faculty { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }
      .role-staff { background: #FFF7ED; color: #B45309; border-color: #FED7AA; }
      .role-admin { background: #FFF7ED; color: #B45309; border-color: #FED7AA; }

      .profile-page {
        width: min(1180px, calc(100% - 48px));
        margin: 0 auto;
        padding: 28px 0 80px;
      }
      .profile-header-card {
        overflow: hidden;
        background: #FFFFFF;
        border: 1px solid var(--border-light);
        border-radius: 14px;
        box-shadow: var(--shadow-sm);
      }
      .profile-cover {
        position: relative;
        height: 185px;
        overflow: hidden;
        background:
          radial-gradient(circle at 15% 25%,rgba(230,81,0,.55),transparent 34%),
          radial-gradient(circle at 65% 40%,rgba(2,132,199,.55),transparent 37%),
          radial-gradient(circle at 90% 5%,rgba(139,92,246,.55),transparent 34%),
          #0B1E2E;
      }
      .profile-cover-grid {
        position: absolute;
        inset: 0;
        opacity: .18;
        background-image: linear-gradient(45deg,rgba(255,255,255,.3) 1px,transparent 1px);
        background-size: 24px 24px;
      }
      .profile-header-content {
        display: flex;
        gap: 26px;
        padding: 0 30px 28px;
      }
      /* Hug the avatar: the online dot is anchored to this box, so letting it
         stretch to the row (or to full width once the header stacks) flings the
         dot to the far edge. */
      .profile-avatar-wrap { position: relative; flex: 0 0 auto; align-self: flex-start; width: max-content; margin-top: -68px; z-index: 2; }
      .profile-avatar {
        width: 138px;
        height: 138px;
        border-radius: 50%;
        object-fit: cover;
        display: block;
        border: 5px solid #FFFFFF;
        box-shadow: 0 6px 20px rgba(15,23,42,.16);
      }
      .profile-avatar-initials {
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg,#0B1E2E,#1D4ED8,#8B5CF6);
        color: #FFFFFF;
        font-family: 'JetBrains Mono', monospace;
        font-size: 30px;
        font-weight: 800;
        letter-spacing: 2px;
        text-transform: uppercase;
        box-shadow: inset 0 0 0 2px rgba(255,255,255,0.2);
      }
      .profile-online-dot {
        position: absolute;
        right: 9px;
        bottom: 10px;
        width: 15px;
        height: 15px;
        border: 3px solid #FFFFFF;
        border-radius: 50%;
        background: #10B981;
      }
      .profile-main-info { min-width: 0; flex: 1; padding-top: 20px; }
      .profile-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
      .profile-name-line { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
      .profile-name-line h1 { font-size: 30px; line-height: 1.1; color: var(--abc-navy); }
      .verified-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 9px;
        border-radius: 999px;
        background: #ECFDF5;
        border: 1px solid #A7F3D0;
        color: #047857;
        font-size: 10px;
        font-weight: 700;
      }
      .profile-headline { margin-top: 8px !important; font-size: 14px; color: var(--text-subtle); }
      .profile-institution,
      .profile-location { margin-top: 8px !important; display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-muted); }
      .profile-metrics-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
      .profile-metric { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; background: #F8FAFC; border: 1px solid var(--border-light); color: var(--text-subtle); font-size: 11px; font-weight: 600; }
      .profile-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
      .profile-layout { display: grid; grid-template-columns: minmax(0,1fr); gap: 20px; align-items: start; margin-top: 20px; }
      .profile-main-column { min-width: 0; display: flex; flex-direction: column; gap: 20px; }
      .profile-card { background: #FFFFFF; border: 1px solid var(--border-light); border-radius: 12px; padding: 22px; box-shadow: var(--shadow-sm); }
      .profile-card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 18px; color: var(--abc-navy); }
      .profile-card-heading h2 { margin-top: 3px; font-size: 18px; }
      .profile-card-heading > svg { color: var(--text-muted); flex: 0 0 auto; }
      .profile-section-kicker { display: block; font-family: 'JetBrains Mono',monospace; font-size: 9px; letter-spacing: .08em; color: var(--abc-saffron); font-weight: 700; }
      .profile-about { font-size: 14px; line-height: 1.7; color: var(--text-subtle); }
      .education-row { display: flex; gap: 14px; align-items: flex-start; }
      .education-logo { width: 46px; height: 46px; flex: 0 0 46px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: #EFF6FF; color: #2563EB; }
      .education-copy { min-width: 0; }
      .education-copy h3 { font-size: 15px; }
      .education-copy p { margin-top: 4px !important; font-size: 13px; color: var(--text-subtle); }
      .education-copy span, .education-copy small { display: block; margin-top: 4px; font-size: 12px; color: var(--text-muted); }
      .skills-list {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 16px;
        margin-bottom: 8px;
      }
      .skill-pill {
        padding: 12px 18px;
        border: 1px solid var(--border-light);
        border-radius: 14px;
        background: #F8FAFC;
        color: var(--text-subtle);
        font-size: 14px;
        font-weight: 700;
        line-height: 1.4;
        min-height: 52px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        text-align: center;
        transition: all 0.2s ease;
      }
      .skill-pill:hover {
        border-color: rgba(11, 30, 46, 0.2);
        background: #F1F5F9;
        transform: translateY(-1px);
      }

      /* Dashboard alignment */
      .dash-grid { width: min(1180px, calc(100% - 48px)); max-width: none; margin: 0 auto; padding: 28px 0 80px; grid-template-columns: minmax(0,1fr) 320px; gap: 20px; }
      .dash-modules { min-width: 0; }
      .dash-grid > *, .profile-layout > * { min-width: 0; }
      .faculty-profile-hero { width: 100%; min-width: 0; }
      .fac-hero-main { min-width: 0; }
      .fac-info { min-width: 0; }
      .fac-social-grid { max-width: 100%; }

      .btn:disabled { cursor: not-allowed; opacity: .5; }


      /* ================================================================
         RESPONSIVE SYSTEM
         One place for every breakpoint, ordered widest -> narrowest so
         later rules win. Targets: laptop 1120, tablet 900,
         large phone 640, phone 480, small phone 380.
         ================================================================ */

      /* --- Foundations that apply at every width --- */
      .dnyansetu { overflow-x: clip; }
      .dnyansetu img, .dnyansetu svg { max-width: 100%; }
      .dnyansetu :where(button, a, input, select, textarea) { -webkit-tap-highlight-color: rgba(29, 78, 216, 0.12); }

      @media (hover: none) and (pointer: coarse) {
        /* Touch targets: nothing interactive smaller than a fingertip. */
        .dnyansetu :where(.btn, .app-nav-item, .auth-tab, .role-tab, .hub-card-link, .header-logout) {
          min-height: 44px;
        }
        /* iOS zooms the page when a focused input is under 16px. */
        .dnyansetu :where(input, select, textarea) { font-size: 16px; }
        .dnyansetu :where(.btn, .hub-card, .app-nav-item) { touch-action: manipulation; }
      }

      /* ---------------------------- <= 1120px ---------------------------- */
      @media (max-width: 1120px) {
        .section { padding: 52px 32px; }
        .about-page-flow-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
        .about-page-flow-arrow { display: none; }
        .dash-grid { width: min(1180px, calc(100% - 40px)); grid-template-columns: minmax(0,1fr) 300px; }
        .profile-page { width: min(1180px, calc(100% - 40px)); }
      }

      /* ---------------------------- <= 900px (tablet) -------------------- */
      @media (max-width: 900px) {
        .section { padding: 46px 26px; }
        .section-title { font-size: 25px; }

        .about-page-card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .about-page-hero-grid { grid-template-columns: 1fr; }
        .story-shell { grid-template-columns: 1fr; padding: 28px 24px; }
        /* The shell sets justify-items:start for the two-column layout; once it
           collapses to one column that leaves the portrait stuck to the left. */
        .story-shell .principal-figure { justify-self: center; }
        .two-col { grid-template-columns: 1fr; }

        /* Marketing nav collapses to brand + hamburger; search and actions
           move into a dropdown panel opened by the hamburger (see App() /
           Landing()'s mobileMenuOpen state). Stays position:sticky from the
           base rule below 900px too — the .relative override here used to
           kill the sticky-on-scroll behavior on phones/tablets. */
        .nav-marketing { padding: 12px 20px; }
        .nav-gov-brand { min-width: 0; flex: 1 1 auto; }
        .landing-brand-wrap { min-width: 0; flex: 0 1 auto; }
        .landing-brand-copy { min-width: 0; }
        .nav-topstrip-text { font-size: 10.5px; }
        .nav-menu-toggle { display: inline-flex; }
        .site-menu-btn { display: none; }
        .nav-collapse.is-open .site-links--panel { display: flex; padding: 0 0 12px; border-bottom: 1px solid var(--border-light, #E2E8F0); }
        .nav-collapse.is-open .site-links--panel .site-link { padding: 11px 6px; }
        .nav-marketing.has-user > .nav-lang-switch { display: none; }
        .nav-marketing.has-user .nav-dash-bar { display: inline-flex; }
        .nav-marketing.has-user .nav-dash-menu { display: none; }
        .nav-collapse.is-open .nav-lang-in-menu { display: inline-flex; align-self: flex-start; }
        .nav-collapse { display: none; }
        .nav-collapse.is-open {
          display: flex; flex-direction: column; gap: 14px; align-items: stretch;
          position: absolute; top: 100%; left: 0; right: 0;
          margin-top: 1px;
          background: #FFFFFF;
          padding: 16px 20px 20px;
          box-shadow: 0 16px 28px rgba(15, 23, 42, 0.12);
          border-bottom: 3px solid var(--abc-navy);
          max-height: 80vh;
          overflow-y: auto;
        }
        /* .nav-search's desktop flex-basis (420px) is a WIDTH in the normal
           row layout, but flex-basis tracks the main axis — which is height
           once the dropdown switches to flex-direction:column. Left alone it
           reserves ~420px of vertical space after the search field. Reset it
           to content-sized here. */
        .nav-collapse.is-open .nav-search { flex: 0 0 auto; width: 100%; max-width: 100%; margin: 0; }
        .nav-collapse.is-open .nav-actions { flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 10px; }
        .nav-collapse.is-open .nav-staff-link,
        .nav-collapse.is-open .nav-actions .btn { width: 100%; justify-content: center; }

        /* App shell: nav drops to its own scrollable row under the brand. */
        .app-header { height: auto; }
        .app-header-inner { min-height: 60px; grid-template-columns: auto 1fr auto; padding: 0 18px; gap: 12px; }
        .app-nav-wrap { grid-column: 1 / -1; grid-row: 2; border-top: 1px solid var(--border-light); }
        .app-navigation { min-height: 46px; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; }
        .app-navigation::-webkit-scrollbar { display: none; }
        .app-nav-item { height: 46px; flex: 0 0 auto; }
        .header-user-info { display: none; }
        .profile-layout, .dash-grid { grid-template-columns: 1fr; }
        .dash-grid, .profile-page { width: min(100% - 32px, 1180px); padding-top: 18px; }
      }

      /* ---------------------------- <= 640px (large phone) --------------- */
      .profile-edit-form { display: flex; flex-direction: column; flex: 1; min-height: 0; }
      .modal-card.profile-edit-modal { max-width: 720px; }
      .profile-edit-modal .upload-modal-body { display: block; }
      @media (max-width: 640px) {
        .section { padding: 38px 18px; }
        .section-title { font-size: 22px; line-height: 1.25; margin-bottom: 18px; }
        .section-eyebrow { font-size: 11px; }

        /* Marketing nav — the college's full name lives in .nav-topstrip
           above, so this row only has to fit the crest, the DnyanSetu
           wordmark, the language switch and the hamburger. */
        .nav-marketing { padding: 10px 14px; gap: 8px; }
        .nav-gov-brand { gap: 8px; min-width: 0; flex: 0 1 auto; }
        .landing-brand-wrap { min-width: 0; }
        .landing-brand-name { font-size: 19px; white-space: nowrap; }
        .landing-brand-tag { font-size: 11px; }
        .landing-brand-divider { display: none; }
        /* The wordmark never shrinks or clips ("DnyanSet" on scroll); the
           floating bar gives up side margin instead. */
        .landing-brand-wrap, .landing-brand-copy { flex: 0 0 auto; overflow: visible; }
        .nav-marketing.is-floating { margin: 0 6px; padding: 8px 10px; top: 8px; }
        .brand-logo-frame--nav { width: 36px; height: 36px; }
        .nav-lang-switch { flex: 0 0 auto; gap: 3px; }
        .nav-lang-btn { padding: 6px 10px; font-size: 11.5px; }
        .nav-actions { gap: 6px; justify-content: flex-end; }
        .nav-actions .btn { padding: 9px 14px; font-size: 13px; min-height: 38px; }
        .nav-search-panel { max-height: 60vh; overflow-y: auto; }


        .hub-grid, .about-page-card-grid, .about-page-flow-steps { grid-template-columns: 1fr; }

        /* Landscape list rows instead of tall portrait cards, so Notes /
           PYQ / Quiz (and every other hub grid) take far less scrolling. */
        .hub-card { flex-direction: row; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 4px; border-top: 1px solid rgba(15, 23, 42, 0.18); border-left: 3px solid var(--abc-navy); }
        .hub-card-icon { width: 40px; height: 40px; margin-bottom: 0; }
        .hub-card-body { gap: 3px; }
        .hub-card h3 { font-size: 15px; }
        .hub-card p { font-size: 12.5px; line-height: 1.5; }
        .hub-card-link { margin-top: 4px; }
        .hub-card:hover { border-left-color: var(--abc-saffron); }

        /* Study Hub on phones: a bento grid instead of a long list — the
           first tile spans the row with its blurb, the rest sit two-up as
           compact tiles (icon, name, Open). Same on every phone width. */
        .section-hub--study .hub-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
        .section-hub--study .hub-card {
          flex-direction: column; align-items: flex-start; gap: 10px; padding: 14px;
          border: 1px solid rgba(15, 23, 42, 0.14); border-top: 3px solid var(--abc-navy); border-radius: 8px;
        }
        .section-hub--study .hub-card:first-child {
          grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 14px;
          background: linear-gradient(135deg, #102A4C, #1E3A5F); border-top-color: var(--abc-saffron);
        }
        .section-hub--study .hub-card:first-child h3 { color: #fff; }
        .section-hub--study .hub-card:first-child p { color: #C9D5E6; }
        .section-hub--study .hub-card:first-child .hub-card-icon { background: var(--abc-saffron); }
        .section-hub--study .hub-card:first-child .hub-card-link { color: #FFD08A; }
        .section-hub--study .hub-card:not(:first-child) p { display: none; }
        .section-hub--study .hub-card:not(:first-child) h3 { font-size: 14px; line-height: 1.3; }
        .section-hub--study .hub-card:not(:first-child) .hub-card-body { gap: 6px; }
        .section-hub--study .hub-card:hover { border-left-color: inherit; }

        .notice-item { gap: 14px; padding: 16px 4px; }
        .notice-date { flex-basis: 52px; padding-right: 12px; }
        .notice-date strong { font-size: 19px; }
        .notice-date span { font-size: 16px; }
        .notice-item-title { font-size: 14.5px; }
        /* Phones: the PDF button shrinks to its icon so the notice text keeps the room. */
        .notice-row { gap: 4px; }
        .notice-pdf { padding: 9px; margin-right: 2px; }
        .notice-pdf span { display: none; }
        .notice-item-meta { flex-wrap: wrap; row-gap: 4px; }
        .notice-ticker.is-rolling { max-height: 340px; }


        .story-shell { padding: 24px 18px; gap: 18px; }

        /* Principal's message: a compact inline header instead of a tall stack. */
        .principal-figure { flex-direction: row; align-items: center; gap: 12px; }
        .principal-photo, .principal-photo-initials { width: 64px; height: 64px; border-width: 3px; font-size: 22px; }
        .principal-caption { align-items: flex-start; text-align: left; }
        .story-copy { align-items: flex-start; text-align: left; gap: 8px; }
        .principal-quote { padding-left: 22px; }
        .principal-mark { font-size: 42px; top: -10px; }
        .principal-quote p { font-size: 14px; line-height: 1.6; }

        /* Login: brand panel becomes a compact header above the form. */
        .auth-screen { grid-template-columns: 1fr; min-height: 100dvh; }
        .auth-brand-panel {
          padding: 26px 20px 22px;
          border-right: none;
          border-bottom: 4px solid transparent;
          border-image: linear-gradient(90deg, #E65100, #0284C7, #059669, #8B5CF6) 1;
        }
        .auth-brand-institution { margin-top: 16px; }
        .institution-name { font-size: 12px; }
        .institution-meta { font-size: 9.5px; }
        .auth-form-panel { padding: 26px 18px calc(34px + env(safe-area-inset-bottom)); max-width: 100%; }
        .auth-tabs { width: 100%; }
        .auth-tab { flex: 1; text-align: center; }
        .auth-title { font-size: 23px; }
        .auth-sub { font-size: 13px; }
        .role-tab { justify-content: center; padding: 9px 6px; font-size: 12px; min-height: 38px; }

        /* App shell */
        .app-header-inner { padding: 8px 14px; gap: 10px; }
        .app-brand { font-size: 17px; gap: 8px; }
        .app-brand-mark { width: 30px; height: 30px; }
        .app-brand-divider { display: none; }
        .app-brand-college { display: none; }
        .app-brand-college-short { display: inline; }
        .app-brand-crest { width: 28px !important; height: 28px !important; flex-basis: 28px !important; }
        .app-header-right { gap: 4px; }
        .header-logout { width: 38px; height: 38px; }
        /* The avatar keeps its size; the brand gives way instead, so the
           Install app button never slides over it. */
        .header-profile-button { flex: none; padding: 4px; }
        .dash-grid, .profile-page { width: calc(100% - 24px); padding-bottom: calc(60px + env(safe-area-inset-bottom)); }
        .profile-card { padding: 18px 16px; }
        .profile-cover { height: 130px; }
        .profile-header-content { display: block; padding: 0 16px 20px; }
        .profile-avatar-wrap { margin-top: -52px; }
        .profile-avatar { width: 100px; height: 100px; }
        .profile-main-info { padding-top: 14px; }
        .profile-title-row { display: block; }
        .profile-title-row > .role-chip { margin-top: 10px; }
        .profile-name-line { flex-wrap: wrap; }
        .profile-name-line h1 { font-size: 23px; }
        .profile-metrics-row { flex-wrap: wrap; gap: 8px; }
        .profile-metric { font-size: 11px; }
        .profile-actions { flex-direction: column; }
        .profile-actions .btn { width: 100%; justify-content: center; }
        .education-row { gap: 12px; }
        .wizard-screen { padding: 20px 14px 60px; }
        .wizard-card { padding: 20px 16px; }
        .modal-card { width: calc(100vw - 28px); max-height: 88dvh; }
      }

      /* ---------------------------- <= 480px (phone) --------------------- */
      @media (max-width: 480px) {
        .section { padding: 32px 14px; }
        .nav-marketing { padding: 9px 12px; }
        .landing-brand-tag { display: none; }
        .landing-brand-name { font-size: 18px; }
        .nav-lang-btn { padding: 5px 8px; }
        .nav-dash-long { display: none; }
        .nav-dash-short { display: inline; }
        .nav-dash-bar { padding: 8px 11px; font-size: 12.5px; min-height: 36px; }
        /* Phones keep both the college crest and the DnyanSetu logo — signed
           in or not, scrolled or not — just a size down. */
        .nav-marketing .nav-gov-brand > .college-crest { width: 32px !important; height: 32px !important; flex-basis: 32px !important; }
        .nav-actions .btn { padding: 8px 12px; font-size: 12.5px; min-height: 36px; }
        .nav-staff-link { padding: 6px 8px; font-size: 11.5px; }
        .brand-logo-frame--nav { width: 32px; height: 32px; }
        .story-shell { padding: 20px 14px; }
        .auth-brand-panel { padding: 22px 16px 18px; }
        .auth-form-panel { padding: 22px 14px calc(30px + env(safe-area-inset-bottom)); }
        .role-tab { font-size: 11px; gap: 4px; }
        .dash-grid, .profile-page { width: calc(100% - 18px); }
        .profile-card { padding: 16px 14px; }
        .profile-avatar { width: 88px; height: 88px; }
        .profile-avatar-wrap { margin-top: -46px; }
        .profile-name-line h1 { font-size: 21px; }
        .app-brand span { font-size: 16px; }
      }

      /* ---------------------------- <= 380px (small phone) --------------- */
      @media (max-width: 380px) {
        .section { padding: 28px 12px; }
        .section-title { font-size: 20px; }
        .nav-actions { width: 100%; margin-left: 0; }
        .nav-actions .btn { flex: 1 1 0; justify-content: center; }
        .role-selector-staff { flex-direction: column; }
        .profile-metrics-row { flex-direction: column; align-items: flex-start; }
      }

      /* --- Short landscape phones: keep the login panel from eating the screen --- */
      @media (max-height: 520px) and (orientation: landscape) and (max-width: 900px) {
        .auth-brand-panel { padding: 16px; }
        .auth-brand-institution { margin-top: 10px; }
      }

      /* --- Portal specifics that only misbehave once things stack --- */
      @media (max-width: 640px) {
        /* Faculty hero: avatar over the name instead of a cramped two-column row. */
        .fac-hero-main { flex-direction: column; align-items: flex-start; gap: 14px; min-width: 0; }
        .fac-pfp-placeholder { width: 92px; height: 92px; }
        .fac-info h1, .fac-info h2 { font-size: 22px; }
        .fac-hero-cover { min-height: 100px; padding: 10px; }

        /* Any card heading with a button cluster on the right. */
        .profile-card-heading { flex-wrap: wrap; gap: 10px; }

        /* Modals fill the phone rather than floating in a tiny box. */
        .modal-overlay { padding: 12px; align-items: flex-end; }
        .modal-card { width: 100%; max-height: 86dvh; overflow-y: auto; border-radius: 18px 18px 12px 12px; }
      }

      /* ================================================================
         RESOURCE PAGES (question papers + scholarships)
         ================================================================ */
      .resource-page { width: min(1080px, calc(100% - 48px)); margin: 0 auto; padding: 30px 0 90px; }
      .resource-head { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
      /* The admin's Upload Notes button on Subject Notes: clear of the text
         above and the search box below. */
      .notes-admin-upload { align-self: flex-start; margin: 16px 0 12px; }
      .resource-head-copy { max-width: 720px; }
      .resource-head .section-eyebrow { justify-content: flex-start; }
      .resource-title { font-size: clamp(24px, 3vw, 32px); font-weight: 700; color: var(--abc-navy); font-family: 'Space Grotesk', sans-serif; letter-spacing: -0.02em; line-height: 1.2; }
      .resource-sub { margin-top: 10px; color: var(--text-subtle); font-size: 15px; line-height: 1.65; }

      .resource-note {
        display: flex; gap: 10px; align-items: flex-start;
        margin-top: 20px; padding: 12px 14px;
        background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 12px;
        color: #9A4E00; font-size: 13px; line-height: 1.55;
      }
      .resource-note svg { flex: 0 0 auto; margin-top: 1px; }

      /* Breadcrumb */
      .crumbs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 22px 0 16px; }
      .crumb {
        border: 0; background: transparent; padding: 8px 4px; min-height: 34px;
        font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 600;
        color: var(--abc-blue); cursor: pointer;
      }
      .crumb.is-current { color: var(--text-muted); cursor: default; }
      .crumb-sep { color: #CBD5E1; flex: 0 0 auto; }

      /* Stream / subject cards */
      .resource-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(232px, 1fr)); gap: 16px; }
      .resource-card {
        display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
        text-align: left; padding: 20px 18px;
        background: #FFFFFF; border: 1px solid var(--border-light); border-radius: 14px;
        box-shadow: var(--shadow-sm); cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      }
      .resource-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: rgba(29, 78, 216, 0.28); }
      .resource-card-icon {
        width: 38px; height: 38px; border-radius: 10px; margin-bottom: 4px;
        display: inline-flex; align-items: center; justify-content: center;
        background: #EFF6FF; color: var(--abc-blue);
      }
      .resource-card h3 { font-size: 17px; color: var(--abc-navy); }
      .resource-card-full { font-family: 'JetBrains Mono', monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); }
      .resource-card p { font-size: 13px; color: var(--text-subtle); line-height: 1.55; }
      .resource-card-meta {
        margin-top: auto; padding-top: 12px;
        display: inline-flex; align-items: center; gap: 6px;
        font-size: 12.5px; font-weight: 600; color: var(--abc-blue);
      }

      .resource-empty { margin-top: 24px; padding: 16px; color: var(--text-muted); font-size: 14px; background: #F8FAFC; border: 1px solid var(--border-light); border-radius: 12px; }

      /* Toolbar: subject search + session filter */
      .resource-toolbar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 18px; }
      /* Subject Notes page banner (src/notes/NotesPage.jsx): campus photos
         under a navy wash, copy left, frosted stat tiles right, search below. */
      .notes-back { margin-bottom: 12px; }
      .campus-cover.notes-hero {
        padding: 30px 30px 24px; margin-bottom: 20px; border-radius: 20px;
        color: #fff; box-shadow: 0 18px 40px rgba(11, 30, 79, 0.25);
      }
      .notes-hero .campus-cover-wash {
        background:
          linear-gradient(100deg, rgba(8, 22, 60, 0.94) 0%, rgba(11, 30, 79, 0.82) 50%, rgba(11, 30, 79, 0.55) 100%);
      }
      .notes-hero-grid { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 24px; align-items: center; }
      .notes-hero-copy { min-width: 0; }
      .notes-hero-eyebrow {
        display: inline-flex; align-items: center; gap: 6px; margin: 0 0 12px; padding: 5px 12px;
        border-radius: 999px; background: rgba(232, 174, 74, 0.2); border: 1px solid rgba(232, 174, 74, 0.45);
        color: #FFD27A; font-size: 11.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;
      }
      .campus-cover.notes-hero .notes-hero-title, .campus-cover.notes-hero h1 { color: #fff; }
      .notes-hero-grid.is-single { grid-template-columns: 1fr; }
      .resource-head > .campus-cover.notes-hero, .quiz-head > .campus-cover.notes-hero { align-self: stretch; width: 100%; margin-bottom: 4px; }
      .notes-hero-title { margin: 0; font-size: clamp(26px, 3.4vw, 38px); line-height: 1.12; font-weight: 800; color: #fff; letter-spacing: -0.02em; }
      .notes-hero-title span { color: #FFC35A; }
      .notes-hero-sub { margin: 12px 0 0; max-width: 560px; font-size: 15px; line-height: 1.6; color: rgba(255, 255, 255, 0.85); }
      .notes-hero .notes-admin-upload { margin: 16px 0 0; }
      .notes-hero-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .notes-stat {
        display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px 14px 12px;
        border-radius: 14px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      }
      .notes-stat-icon { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; background: rgba(232, 174, 74, 0.22); color: #FFD27A; margin-bottom: 4px; }
      .notes-stat strong { font-size: 26px; line-height: 1; font-weight: 800; color: #fff; }
      .notes-stat small { font-size: 12px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: rgba(255, 255, 255, 0.72); }
      .notes-hero-search {
        display: flex; align-items: center; gap: 10px; margin-top: 22px; padding: 6px 6px 6px 16px;
        background: #fff; border-radius: 14px; box-shadow: 0 10px 26px rgba(0, 0, 0, 0.22);
      }
      .notes-hero-search > svg { flex: none; color: #E65100; }
      .notes-hero-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 15.5px; padding: 10px 0; color: #0F172A; }
      .notes-hero-search-btn {
        flex: none; padding: 11px 22px; border: 0; border-radius: 10px;
        background: linear-gradient(135deg, #FF8A3D, #E65100); color: #fff; font-size: 14.5px; font-weight: 700;
      }
      .notes-hero-search-btn:hover { filter: brightness(1.05); }
      @media (max-width: 820px) {
        .notes-hero-grid { grid-template-columns: 1fr; gap: 18px; }
      }
      @media (max-width: 640px) {
        .campus-cover.notes-hero { padding: 20px 16px 16px; border-radius: 16px; }
        .notes-hero-sub { font-size: 14px; }
        .notes-stat { padding: 10px; }
        .notes-stat strong { font-size: 21px; }
        .notes-hero-search-btn { padding: 10px 14px; }
      }
      .notes-toolbar:empty { display: none; }
      /* Compact banner (user: the first version took too much space). */
      .campus-cover.notes-hero { padding: 18px 22px 16px; border-radius: 16px; margin-bottom: 16px; }
      .notes-hero-grid { gap: 14px 20px; }
      .notes-hero-eyebrow { margin-bottom: 8px; padding: 3px 10px; font-size: 10.5px; }
      .notes-hero-title { font-size: clamp(20px, 2.4vw, 28px); line-height: 1.18; }
      .notes-hero-sub { margin-top: 6px; font-size: 14px; line-height: 1.5; }
      .notes-hero-stats { display: flex !important; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
      .notes-stat {
        flex-direction: row; align-items: center; gap: 8px; padding: 7px 12px 7px 7px;
        border-radius: 999px; backdrop-filter: none; -webkit-backdrop-filter: none;
      }
      .notes-stat-icon { width: 26px; height: 26px; border-radius: 50%; margin: 0; }
      .notes-stat-icon svg { width: 14px; height: 14px; }
      .notes-stat strong { font-size: 16px; }
      .notes-stat small { font-size: 11px; letter-spacing: 0.04em; }
      .notes-hero-search { margin-top: 14px; padding: 4px 4px 4px 14px; border-radius: 12px; }
      .notes-hero-search input { padding: 8px 0; font-size: 15px; }
      .notes-hero-search-btn { padding: 9px 18px; }
      .campus-cover-art .profile-art-crest { width: 110px; height: 110px; }
      @media (max-width: 820px) {
        .notes-hero-stats { justify-content: flex-start; }
      }
      @media (max-width: 640px) {
        .campus-cover.notes-hero { padding: 14px 14px 14px; border-radius: 14px; }
        .notes-hero-eyebrow { margin-bottom: 6px; }
        .notes-hero-title { font-size: 20px; }
        .notes-hero-sub { font-size: 13px; }
        .notes-stat { padding: 5px 10px 5px 5px; }
        .notes-stat-icon { width: 22px; height: 22px; }
        .notes-stat strong { font-size: 14px; }
        .campus-cover-art .profile-art-crest { display: none; }
      }
      @media (max-width: 640px) {
        .notes-hero { padding: 20px 16px 16px; border-radius: 14px; }
        .notes-hero-sub { font-size: 14px; }
      }

      .resource-search {
        display: flex; align-items: center; gap: 8px;
        padding: 0 14px; height: 44px; min-width: 260px; flex: 1 1 260px;
        background: #FFFFFF; border: 1px solid var(--border-light); border-radius: 999px;
        color: var(--text-muted);
      }
      .resource-search input { flex: 1; min-width: 0; min-height: 40px; border: 0; outline: none; background: transparent; font-size: 15px; color: var(--text-dark); font-family: inherit; }

      .chip-row { display: flex; gap: 8px; flex-wrap: wrap; }
      .chip {
        height: 38px; padding: 0 16px; border-radius: 999px;
        border: 1px solid var(--border-light); background: #FFFFFF;
        font-size: 13px; font-weight: 600; color: var(--text-subtle); cursor: pointer;
        transition: all 0.18s ease;
      }
      .chip:hover { border-color: rgba(29, 78, 216, 0.3); color: var(--abc-navy); }
      .chip.is-active { background: var(--abc-navy); border-color: var(--abc-navy); color: #FFFFFF; }

      /* Scholarships */
      .category-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 22px 0 4px; }
      .category-chip {
        padding: 9px 16px; border-radius: 999px;
        border: 1px solid var(--border-light); background: #FFFFFF;
        font-size: 13px; font-weight: 600; color: var(--text-subtle); cursor: pointer;
        transition: all 0.18s ease;
      }
      .category-chip:hover { border-color: rgba(29, 78, 216, 0.32); color: var(--abc-navy); }
      .category-chip.is-active { background: var(--abc-navy); border-color: var(--abc-navy); color: #FFFFFF; }

      .category-summary {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;
        margin: 26px 0 16px; padding: 16px 18px;
        background: #F8FAFC; border: 1px solid var(--border-light); border-radius: 14px;
      }
      .category-summary h2 { font-size: 19px; color: var(--abc-navy); }
      .category-summary p { margin-top: 4px; font-size: 13px; color: var(--text-muted); }
      .category-count {
        padding: 6px 12px; border-radius: 999px; background: #EFF6FF;
        font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: 700; color: var(--abc-blue);
        white-space: nowrap;
      }

      .scheme-list { display: flex; flex-direction: column; gap: 14px; }
      .scheme-card {
        padding: 20px; background: #FFFFFF;
        border: 1px solid var(--border-light); border-left: 4px solid var(--abc-saffron);
        border-radius: 14px; box-shadow: var(--shadow-sm);
      }
      .scheme-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
      .scheme-head h3 { font-size: 17px; color: var(--abc-navy); line-height: 1.35; }
      .scheme-amount {
        padding: 5px 11px; border-radius: 999px; background: #ECFDF5;
        color: var(--abc-emerald); font-size: 12px; font-weight: 700; white-space: nowrap;
      }
      .scheme-provider { margin-top: 6px; font-size: 12.5px; color: var(--text-muted); }
      .scheme-eligibility { margin-top: 10px; font-size: 13.5px; color: var(--text-subtle); line-height: 1.6; }
      .scheme-meta { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 12px; font-size: 12.5px; color: var(--text-muted); }
      .scheme-meta span { display: inline-flex; align-items: center; gap: 6px; }
      .scheme-note {
        display: flex; gap: 10px; align-items: flex-start;
        margin-top: 12px; padding: 14px 16px;
        background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 10px;
        color: #9A4E00; font-size: 13px; line-height: 1.7;
      }
      .scheme-note svg { flex: 0 0 auto; margin-top: 2px; }
      .scheme-note--global { margin: 20px 0 20px; }
      .scheme-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; min-width: 0; }
      .scheme-actions .btn { max-width: 100%; min-width: 0; white-space: normal; text-align: center; box-sizing: border-box; }

      .doc-list { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; padding-top: 16px; border-top: 1px dashed var(--border-light); list-style: none; }
      .doc-list li { display: flex; align-items: flex-start; gap: 9px; font-size: 13.5px; color: var(--text-subtle); line-height: 1.6; }
      .doc-list svg { flex: 0 0 auto; margin-top: 2px; color: var(--abc-emerald); }
      .doc-list--two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 24px; }

      .doc-summary { margin-top: 26px; padding: 22px; background: #F8FAFC; border: 1px solid var(--border-light); border-radius: 14px; }
      .doc-summary h2 { display: flex; align-items: center; gap: 8px; font-size: 18px; color: var(--abc-navy); }
      .doc-summary > p { margin-top: 6px; font-size: 13px; color: var(--text-muted); }
      .doc-summary > .btn { margin-top: 14px; }

      @media (max-width: 900px) {
        .resource-page { width: min(100% - 32px, 1080px); }
        .doc-list--two { grid-template-columns: 1fr; }
      }

      @media (max-width: 640px) {
        .resource-page { width: calc(100% - 24px); padding: 20px 0 calc(70px + env(safe-area-inset-bottom)); }
        .resource-sub { font-size: 14px; }
        .resource-grid { grid-template-columns: 1fr; }
        .resource-card { padding: 16px; }
        .resource-search { min-width: 0; flex: 1 1 100%; }
        .chip { height: 40px; padding: 0 13px; font-size: 12.5px; }

        .resource-page { width: calc(100% - 32px); }
        .resource-head { gap: 14px; }
        .resource-head-copy { display: flex; flex-direction: column; gap: 6px; }
        .resource-note { margin-top: 22px; }
        .category-row { margin: 24px 0 16px; }
        .resource-empty { margin-top: 12px; }
        .category-summary { padding: 16px; margin-top: 22px; flex-direction: column; align-items: flex-start; gap: 8px; }
        .scheme-note--global { margin: 20px 0 6px; }
        .scheme-list { gap: 18px; margin-top: 6px; }
        .scheme-card { padding: 18px 16px; }
        .scheme-head { gap: 10px; }
        .scheme-actions .btn { flex: 1 1 100%; justify-content: center; }
        .doc-summary { margin-top: 30px; padding: 18px 16px; }
        .doc-summary > .btn { width: 100%; justify-content: center; }
        .doc-list--two { grid-template-columns: 1fr; }
      }

      /* ------------------------- Backend status messages ------------------------- */

      .auth-notice {
        display: flex; align-items: flex-start; gap: 10px; margin: 0 0 14px;
        padding: 11px 12px; border-radius: 8px; border: 1px solid #FED7AA; background: #FFF7ED;
        color: #9A4E00; font-size: 13.5px; line-height: 1.5; text-align: left;
      }
      .auth-notice svg:first-child { flex: 0 0 auto; margin-top: 3px; }
      .auth-notice span { flex: 1; }
      .auth-notice button {
        flex: 0 0 auto; display: grid; place-items: center; width: 22px; height: 22px;
        border: 0; border-radius: 6px; background: rgba(154, 78, 0, 0.1); color: inherit; cursor: pointer;
      }

      .app-notice {
        position: fixed;
        top: calc(80px + env(safe-area-inset-top, 0px));
        left: 50%; transform: translateX(-50%); z-index: 200;
        display: flex; align-items: center; gap: 10px;
        width: min(440px, calc(100% - 24px)); max-width: calc(100% - 24px);
        box-sizing: border-box; padding: 11px 14px;
        background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 12px;
        box-shadow: var(--shadow-md); color: #9A4E00; font-size: 13.5px; line-height: 1.5;
        animation: noticeIn 0.2s ease-out;
      }
      @keyframes noticeIn { from { opacity: 0; transform: translate(-50%, -8px); } }
      .app-notice svg:first-child { flex: 0 0 auto; }
      .app-notice span { flex: 1; }
      .app-notice button {
        flex: 0 0 auto; display: grid; place-items: center;
        width: 22px; height: 22px; border: 0; border-radius: 6px;
        background: rgba(154, 78, 0, 0.1); color: inherit; cursor: pointer;
      }
      .app-notice button:hover { background: rgba(154, 78, 0, 0.2); }
      .app-notice--setup { width: min(640px, calc(100% - 24px)); max-width: calc(100% - 24px); }
      @media (max-width: 640px) {
        .app-notice { top: calc(72px + env(safe-area-inset-top, 0px)); font-size: 13px; padding: 10px 12px; }
      }
      .app-notice--setup code {
        padding: 1px 5px; border-radius: 5px;
        background: rgba(154, 78, 0, 0.12);
        font-family: 'JetBrains Mono', monospace; font-size: 12px;
      }

      .upload-error {
        margin: 0 0 8px; padding: 8px 11px; border-radius: 9px;
        background: rgba(220, 38, 38, 0.08); border: 1px solid rgba(220, 38, 38, 0.25);
        color: #991B1B; font-size: 12.5px; line-height: 1.45;
      }

      /* --------------------------- Privacy / Terms pages -------------------------- */

      .legal-page { width: min(820px, calc(100% - 48px)); margin: 0 auto; padding: 30px 0 90px; }
      .legal-body { margin-top: 30px; }
      .legal-section { margin-bottom: 30px; }
      .legal-section h2 {
        display: flex; align-items: baseline; gap: 11px;
        margin-bottom: 10px;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 18px; font-weight: 700; color: var(--abc-navy);
      }
      .legal-number {
        flex: 0 0 auto;
        font-family: 'JetBrains Mono', monospace;
        font-size: 12px; font-weight: 600; color: var(--abc-saffron);
      }
      .legal-section p {
        margin-bottom: 12px; padding-left: 33px;
        font-size: 14.5px; line-height: 1.75; color: var(--text-subtle);
      }
      .legal-section p:last-child { margin-bottom: 0; }

      .legal-contact {
        margin-top: 36px; padding: 20px 22px; border-radius: 14px;
        background: rgba(29, 78, 216, 0.05); border: 1px solid rgba(29, 78, 216, 0.16);
      }
      .legal-contact h2 {
        display: flex; align-items: center; gap: 9px; margin-bottom: 8px;
        font-family: 'Space Grotesk', sans-serif;
        font-size: 16px; font-weight: 700; color: var(--abc-navy);
      }
      .legal-contact p { font-size: 14px; line-height: 1.7; color: var(--text-subtle); }
      .legal-contact a { color: var(--abc-blue); font-weight: 600; }

      /* Section headings for the split admin directory. */
      /* Admin desk polish (all sizes) */
      .status-tag { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; }
      .status-active { background: #DCFCE7; color: #15803D; }
      .status-blocked { background: #FEE2E2; color: #B91C1C; }
      .dash-grid input.field-input[aria-label="Search users"] { border: 1px solid var(--border-strong); border-radius: 10px; padding: 11px 14px; background: #FFFFFF; }
      .pending-panel-head { align-items: center; }
      .pending-panel .resource-empty { margin-top: 14px; }
      .pending-panel-head h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; }
      @media (max-width: 640px) {
        .admin-stat-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .admin-stat { padding: 10px 10px; min-width: 0; }
        .admin-stat-label { font-size: 9.5px; letter-spacing: 0.03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .admin-stat-value { font-size: 20px; }
        .pending-panel-head { flex-direction: column; align-items: stretch; gap: 10px; }
        .pending-panel-head .btn { align-self: flex-start; }
        .pending-panel-head h3 { font-size: 16px; }
        .dash-grid > .card { padding: 16px; }
      }

      /* ---- Profile look (student / faculty / staff): soft canvas, big rounded white cards,
         centred header with the photo overlapping an inset cover, pill buttons. ---- */
      body:has(.profile-page), body:has(.faculty-profile-hero),
      .dnyansetu:has(.profile-page), .dnyansetu:has(.faculty-profile-hero) { background: #F3F4F7; }
      .profile-header-card, .faculty-profile-hero { border: 0; border-top: 0; border-radius: 24px; padding: 14px; box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 8px 28px rgba(15,23,42,.06); }
      .profile-cover, .fac-hero-cover { border-radius: 18px; }
      .profile-cover { height: 170px; }
      .profile-header-content { display: block; padding: 0 16px 14px; text-align: center; }
      .profile-avatar-wrap { margin: -66px auto 0; }
      .profile-avatar { width: 124px; height: 124px; border-width: 5px; }
      .profile-main-info { padding-top: 12px; }
      .profile-title-row { flex-direction: column; align-items: center; gap: 8px; }
      .profile-name-line { justify-content: center; }
      .profile-name-line h1 { font-size: 26px; }
      .profile-headline, .profile-institution, .profile-location { justify-content: center; }
      .profile-metrics-row, .profile-actions { justify-content: center; }
      .profile-metric { background: #F3F4F7; border: 0; padding: 8px 14px; font-size: 12px; }
      .profile-actions .btn, .fac-hero-actions .btn { border-radius: 999px; }
      .profile-actions .btn-primary, .fac-hero-actions .btn-primary { background: #1F2A44; border-color: #1F2A44; color: #fff; box-shadow: none; }
      .profile-actions .btn-primary:hover, .fac-hero-actions .btn-primary:hover { background: #0B1E2E; }
      .fac-hero-actions .btn-outline { background: #fff; }
      .fac-hero-main { flex-direction: column; align-items: center; text-align: center; gap: 0; width: 100%; }
      .fac-pfp-wrap { margin-top: -62px; }
      .fac-pfp-placeholder { width: 112px; height: 112px; }
      .fac-info { align-items: center; padding-bottom: 6px; }
      .fac-name-row, .fac-institution-meta { justify-content: center; }
      .fac-social-grid, .fac-social-grid .fac-hero-actions { justify-content: center; }
      .fac-social-grid .fac-hero-actions { margin-left: 0; }
      .social-badge { box-shadow: none; border-color: transparent !important; }
      .profile-card, .dash-grid > .card, .dash-grid > div > .card { border: 0; border-radius: 20px; padding: 24px; box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 6px 22px rgba(15,23,42,.05); }
      .profile-section-kicker { font-family: inherit; font-size: 11px; letter-spacing: .06em; }
      .skill-pill { border-radius: 999px; background: #F3F4F7; border-color: transparent; }
      .education-logo { border-radius: 14px; }
      .profile-layout { margin-top: 16px; }
      @media (max-width: 640px) {
        .profile-header-card, .faculty-profile-hero { border-radius: 20px; padding: 10px; }
        .profile-header-content { padding: 0 8px 10px; }
        .profile-avatar-wrap { margin-top: -56px; }
        .profile-avatar { width: 104px; height: 104px; }
        .profile-actions { flex-direction: row; }
        .profile-actions .btn { width: auto; flex: 1 1 auto; }
        .fac-hero-main { align-items: center; }
        .fac-social-grid .fac-hero-actions { width: 100%; }
        .profile-card, .dash-grid > .card, .dash-grid > div > .card { border-radius: 18px; padding: 18px 16px; }
      }
      /* ---- Header, same layout as the reference: buttons left, name centre, links right ---- */
      .hdr { --cov: 170px; --av: 124px; position: relative; display: block; padding: 14px; }
      .hdr-cover-wrap { position: relative; }
      .hdr .profile-cover, .hdr .fac-hero-cover { height: var(--cov); min-height: 0; padding: 0; display: block; }
      .cover-stats { position: absolute; right: 14px; bottom: 14px; display: flex; gap: 22px; padding: 10px 18px; border-radius: 14px; background: rgba(255,255,255,.2); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); color: #fff; z-index: 3; }
      .cover-stats span { display: flex; flex-direction: column; align-items: center; line-height: 1.15; }
      .cover-stats b { font-size: 17px; font-weight: 700; }
      .cover-stats small { font-size: 11px; opacity: .85; }
      .hdr-avatar { position: absolute; left: 50%; top: calc(14px + var(--cov) - var(--av) / 2); transform: translateX(-50%); width: var(--av); height: var(--av); z-index: 4; }
      .hdr-avatar .profile-avatar, .hdr-avatar .fac-pfp-placeholder { width: var(--av); height: var(--av); border: 5px solid #fff; border-radius: 50%; overflow: hidden; box-shadow: 0 6px 20px rgba(15,23,42,.16); }
      .hdr-avatar .profile-online-dot { right: 8px; bottom: 8px; }
      .hdr-row { display: grid; grid-template-columns: 1fr minmax(0, 1.4fr) 1fr; gap: 12px; align-items: start; margin-top: 14px; padding: 0 6px 6px; }
      .hdr-center { text-align: center; padding-top: calc(var(--av) / 2 - 4px); min-width: 0; }
      .hdr-center .profile-name-line, .hdr-center .fac-name-row { justify-content: center; }
      .hdr-center h1, .hdr-center h2 { font-size: 22px; margin: 0; }
      .hdr-center p { margin: 4px 0 0 !important; justify-content: center; }
      .hdr-center .fac-about { max-width: 520px; margin: 8px auto 0 !important; }
      .hdr-id { margin-top: 8px; }
      .hdr-left, .hdr-right { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding-top: 6px; }
      .hdr-right { justify-content: flex-end; }
      .hdr-btn { border-radius: 999px; padding: 9px 18px; font-size: 13.5px; }
      .hdr-icon { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--border-light); background: #fff; color: #1F2A44; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; transition: background .15s, color .15s; }
      .hdr-icon:hover { background: #1F2A44; color: #fff; }
      .hdr .faculty-profile-hero, .faculty-profile-hero.hdr { gap: 0; }

      /* ---- Two columns: content on the left, side cards on the right ---- */
      .profile-layout { grid-template-columns: minmax(0, 1fr) 320px; }
      .side-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
      .dash-grid > .fac-main { grid-column: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
      .dash-grid > .fac-main:empty { display: none; }
      .dash-grid > .side-col { grid-column: 2; }
      .fac-main:empty + .side-col { grid-column: 1 / -1; max-width: 420px; }
      .fac-lists { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
      .fac-lists > .upl-card { margin: 0; min-width: 0; border-radius: 20px; }
      .fac-lists .upl-empty { padding: 18px 12px; }
      /* YouTube card becomes the bold gradient card */
      .side-col .yt-card { flex-direction: column; align-items: flex-start; gap: 10px; color: #fff; background: linear-gradient(135deg, #E5383B, #F2802E); }
      .side-col .yt-card-avatar { width: 48px; height: 48px; flex-basis: 48px; border-color: rgba(255,255,255,.7); }
      .side-col .yt-card-copy { flex: none; width: 100%; }
      .side-col .yt-card-copy h2 { color: #fff; font-size: 20px; }
      .side-col .yt-card-copy p { color: rgba(255,255,255,.9); }
      .side-col .yt-card .profile-section-kicker { color: #fff; }
      .side-col .yt-subscribe-btn { width: 100%; justify-content: center; background: #fff; color: #111; }
      .side-col .yt-subscribe-btn:hover { background: #FFF1E8; }
      .side-col .ig-follow-btn { background: rgba(255,255,255,.18); color: #fff; border: 1px solid rgba(255,255,255,.6); }
      .side-col .ig-follow-btn:hover { background: rgba(255,255,255,.3); }
      .side-col .delete-account-card { padding: 20px; }
      @media (max-width: 900px) {
        .profile-layout, .dash-grid { grid-template-columns: minmax(0, 1fr); }
        .dash-grid > .side-col, .dash-grid > .fac-main { grid-column: 1; }
        .fac-main:empty + .side-col { max-width: none; }
        .fac-lists { grid-template-columns: minmax(0, 1fr); }
      }
      @media (max-width: 760px) {
        .hdr { --cov: 130px; --av: 100px; padding: 10px; }
        .hdr-avatar { top: calc(10px + var(--cov) - var(--av) / 2); }
        .hdr-row { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 10px; padding: 0 4px 4px; }
        .hdr-center { order: 1; width: 100%; padding-top: calc(var(--av) / 2 + 2px); }
        .hdr-left { order: 2; justify-content: center; padding-top: 0; }
        .hdr-right { order: 3; justify-content: center; padding-top: 0; }
        .cover-stats { right: 10px; bottom: 10px; gap: 14px; padding: 7px 12px; }
        .cover-stats b { font-size: 15px; }
        .hdr-center h1, .hdr-center h2 { font-size: 20px; }
      }
      /* ---- reference tabs row ---- */
      .ptabs { display: flex; gap: 8px; flex-wrap: wrap; padding: 12px; background: #fff; border-radius: 20px; box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 6px 22px rgba(15,23,42,.05); }
      .ptab { display: inline-flex; align-items: center; gap: 8px; border: 1px solid var(--border-light); background: #fff; color: #1F2A44; border-radius: 999px; padding: 9px 18px; font-size: 14px; font-weight: 600; cursor: pointer; }
      .ptab em { font-style: normal; font-size: 11px; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: #E9ECF2; color: #1F2A44; }
      .ptab.is-on { background: #1F2A44; border-color: #1F2A44; color: #fff; }
      .ptab.is-on em { background: #E5483A; color: #fff; }
      @media (max-width: 640px) { .ptabs { flex-wrap: nowrap; overflow-x: auto; padding: 10px; border-radius: 18px; } .ptab { flex: 0 0 auto; padding: 8px 14px; font-size: 13px; } }
      .hdr-row { grid-template-columns: minmax(150px, 1fr) minmax(0, 2.2fr) minmax(150px, 1fr); }
      .hdr-center .profile-name-line, .hdr-center .fac-name-row { flex-wrap: wrap; gap: 8px 10px; }
      /* ---- alignment fixes ---- */
      .profile-main-column > .card, .profile-main-column > .sp-mine { border: 0; border-radius: 20px; padding: 24px; box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 6px 22px rgba(15,23,42,.05); background: #fff; }
      .sp-mine-head > div { flex: 1 1 240px; min-width: 0; }
      .sp-mine-head .sp-btn { flex: 0 0 auto; }
      .hdr-center .fac-institution-meta, .hdr-center .profile-institution { display: block; text-align: center; line-height: 1.5; }
      .hdr-center .fac-institution-meta svg, .hdr-center .profile-institution svg { display: inline; vertical-align: -2px; margin-right: 4px; }
      .hdr-center .fac-designation-meta, .hdr-center .profile-headline { text-align: center; overflow-wrap: anywhere; }
      @media (max-width: 760px) {
        .cover-stats { right: auto; left: 50%; top: 10px; bottom: auto; transform: translateX(-50%); padding: 6px 14px; gap: 18px; background: rgba(11,30,46,.35); }
        .hdr-row { display: flex; grid-template-columns: none; flex-direction: row; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; }
        .hdr-left, .hdr-right { display: contents; }
        .hdr-center { order: -1; flex: 1 0 100%; padding-top: calc(var(--av) / 2 + 2px); }
        .hdr-left > *, .hdr-right > * { order: 1; }
        .hdr-btn { padding: 9px 16px; }
        .profile-main-column > .card, .profile-main-column > .sp-mine { border-radius: 18px; padding: 18px 16px; }
        .sp-mine-head .sp-btn { width: 100%; justify-content: center; }
      }
      .admin-section-head {
        display: flex; align-items: center; justify-content: space-between;
        gap: 14px; flex-wrap: wrap; margin-bottom: 14px;
      }
      .admin-section-head h3 { display: flex; align-items: center; gap: 9px; }

      @media (max-width: 640px) {
        .legal-page { width: calc(100% - 24px); padding: 20px 0 70px; }
        .legal-section p { padding-left: 0; font-size: 14px; }
        .admin-section-head .btn { width: 100%; justify-content: center; }
      }

      /* ------------------------------ Notes library ------------------------------ */

      .notes-loading {
        display: flex; align-items: center; gap: 9px; padding: 28px 0;
        color: var(--text-muted); font-size: 14px;
      }
      .is-empty-card { border-style: dashed; }

      .notes-groups { display: flex; flex-direction: column; gap: 28px; }
      .notes-subject {
        display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;
        margin-bottom: 12px; padding-bottom: 8px;
        border-bottom: 1px solid var(--border-light);
        font-family: 'Space Grotesk', sans-serif;
        font-size: 17px; font-weight: 700; color: var(--abc-navy);
      }
      .notes-subject span {
        font-family: 'JetBrains Mono', monospace;
        font-size: 11.5px; font-weight: 600; color: var(--text-muted);
      }

      .notes-list { display: flex; flex-direction: column; gap: 12px; }
      /* Faculty "My Uploaded Notes" / "My Question Papers" cards. */
      .upl-card {
        background: #fff; border: 1px solid var(--border-light); border-radius: 14px;
        padding: 18px 20px 20px; box-shadow: 0 1px 2px rgba(11, 30, 46, 0.04);
        border-top: 4px solid #0B3D91;
      }
      .upl-card--papers { border-top-color: #C62828; }
      .upl-head { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
      .upl-icon {
        flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px;
        background: #E8EEF9; color: #0B3D91;
      }
      .upl-card--papers .upl-icon { background: #FDECEC; color: #C62828; }
      .upl-head-copy { flex: 1; min-width: 0; }
      .upl-head-copy h3 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 18px; color: var(--abc-navy); }
      .upl-head-copy p { margin: 3px 0 0; font-size: 13px; color: var(--text-muted); }
      .upl-count {
        display: inline-grid; place-items: center; min-width: 26px; height: 22px; padding: 0 7px;
        border-radius: 999px; background: #EEF2F7; color: #334155; font-size: 12px; font-weight: 800;
      }
      .upl-add { flex: none; }
      .upl-empty {
        display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center;
        padding: 26px 16px; border: 1.5px dashed #CBD5E1; border-radius: 12px; background: #F8FAFC;
      }
      .upl-empty p { margin: 0; max-width: 460px; font-size: 14px; line-height: 1.55; color: var(--text-muted); }
      .upl-empty p strong { display: block; margin-bottom: 2px; font-size: 15px; color: var(--abc-navy); }
      .upl-empty-icon {
        display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%;
        background: #E8EEF9; color: #0B3D91;
      }
      .upl-card--papers .upl-empty-icon { background: #FDECEC; color: #C62828; }
      @media (max-width: 560px) {
        .upl-card { padding: 16px; }
        .upl-head { flex-wrap: wrap; }
        .upl-add { width: 100%; justify-content: center; }
      }

      .note-card {
        padding: 18px 20px; border-radius: 14px;
        background: #FFFFFF; border: 1px solid var(--border-light);
        box-shadow: var(--shadow-sm);
      }
      .note-card-head {
        display: flex; align-items: flex-start; justify-content: space-between;
        gap: 12px; flex-wrap: wrap;
      }
      .note-card-head h3 { font-size: 15.5px; font-weight: 700; color: var(--abc-navy); line-height: 1.4; }
      .note-sem {
        flex: 0 0 auto; padding: 3px 10px; border-radius: 999px;
        background: rgba(29, 78, 216, 0.08); color: var(--abc-blue);
        font-size: 11.5px; font-weight: 700;
      }
      .note-desc { margin-top: 6px; font-size: 13.5px; color: var(--text-muted); line-height: 1.6; }
      .note-meta {
        display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin-top: 10px;
        font-size: 12.5px; color: var(--text-muted);
      }
      .note-meta span { display: inline-flex; align-items: center; gap: 5px; }
      .note-stream-tag {
        padding: 2px 9px; border-radius: 999px;
        background: rgba(230, 81, 0, 0.09); color: var(--abc-saffron); font-weight: 700; font-size: 11.5px;
      }

      .note-files { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
      .note-file {
        display: flex; align-items: center; gap: 9px;
        padding: 9px 12px; border-radius: 10px; text-decoration: none;
        background: #F8FAFC; border: 1px solid var(--border-light);
        color: var(--text-subtle); font-size: 13px;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .note-file:hover { background: #F1F5F9; border-color: rgba(29, 78, 216, 0.3); color: var(--abc-blue); }
      .note-file-name {
        flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .note-file-size {
        flex: 0 0 auto; font-family: 'JetBrains Mono', monospace;
        font-size: 11px; color: var(--text-muted);
      }

      .note-actions {
        display: flex; align-items: center; justify-content: flex-end;
        gap: 8px; flex-wrap: wrap; margin-top: 14px;
        padding-top: 12px; border-top: 1px dashed var(--border-light);
      }
      .note-confirm { margin-right: auto; font-size: 12.5px; color: #991B1B; font-weight: 600; }
      .btn-danger {
        background: var(--abc-rose); color: #FFFFFF; border: 1px solid var(--abc-rose);
      }
      .btn-danger:hover { background: #B91C1C; border-color: #B91C1C; }

      /* Upload composer */
      .note-dropzone {
        display: flex; align-items: center; gap: 10px; cursor: pointer;
        margin-top: 6px; padding: 16px 14px; border-radius: 12px;
        background: rgba(29, 78, 216, 0.04);
        border: 1.5px dashed rgba(29, 78, 216, 0.35);
        color: var(--abc-blue); font-size: 13.5px; font-weight: 600;
      }
      .note-dropzone:hover { background: rgba(29, 78, 216, 0.08); border-color: var(--abc-blue); }
      .note-file-preview {
        list-style: none; margin: 10px 0 0; display: flex; flex-direction: column; gap: 5px;
      }
      .note-file-preview li {
        display: flex; align-items: center; gap: 7px;
        font-size: 12.5px; color: var(--text-muted);
      }
      .upload-progress { margin-top: 14px; }
      .upload-progress-bar {
        height: 6px; border-radius: 999px; overflow: hidden;
        background: rgba(29, 78, 216, 0.12);
      }
      .upload-progress-bar span {
        display: block; height: 100%; border-radius: 999px;
        background: linear-gradient(90deg, var(--abc-blue), var(--abc-cyan));
        transition: width 0.2s ease;
      }
      .upload-progress small {
        display: block; margin-top: 6px;
        font-size: 12px; color: var(--text-muted);
      }

      .note-file-preview em {
        margin-left: auto; font-style: normal;
        font-family: 'JetBrains Mono', monospace; font-size: 11px;
      }

      @media (max-width: 640px) {
        .note-card { padding: 15px 16px; }
        .note-actions { justify-content: stretch; }
        .note-confirm { margin-right: 0; flex: 1 1 100%; }
      }

      /* ============================ Quiz & practice tests ============================ */

      .quiz-page { width: min(1080px, calc(100% - 48px)); margin: 0 auto; padding: 30px 0 90px; }
      .quiz-head { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
      .quiz-head-copy { max-width: 760px; }
      .quiz-head .section-eyebrow { justify-content: flex-start; }
      .quiz-title {
        font-size: clamp(24px, 3vw, 32px); font-weight: 700; color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif; letter-spacing: -0.02em; line-height: 1.2;
      }
      .quiz-sub { margin-top: 10px; color: var(--text-subtle); font-size: 15px; line-height: 1.65; }

      /* The four standing rules, always visible so nobody has to ask. */
      .quiz-rulebar { display: flex; flex-wrap: wrap; gap: 8px; }
      .quiz-rulebar span {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 6px 11px; border-radius: 999px;
        background: rgba(29, 78, 216, 0.07); border: 1px solid rgba(29, 78, 216, 0.16);
        color: var(--abc-navy); font-size: 12.5px; font-weight: 600;
      }
      .quiz-rulebar svg { color: var(--abc-blue); flex: 0 0 auto; }

      .quiz-stage-title {
        margin: 6px 0 18px; font-size: 19px; font-weight: 700; color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif;
      }
      .quiz-stage-title small { font-weight: 500; color: var(--text-muted); font-size: 14px; }

      .quiz-note {
        display: flex; gap: 9px; align-items: flex-start;
        margin-top: 20px; padding: 12px 14px;
        background: #FFF7ED; border: 1px solid #FED7AA; border-radius: 12px;
        color: #9A4E00; font-size: 13px; line-height: 1.55;
      }
      .quiz-note svg { flex: 0 0 auto; margin-top: 1px; }

      /* ----------------------------- Selection cards ----------------------------- */

      .quiz-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(238px, 1fr)); gap: 16px; }
      .quiz-grid--years { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
      .quiz-card {
        display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
        text-align: left; padding: 20px 18px;
        background: #FFFFFF; border: 1px solid var(--border-light); border-radius: 14px;
        box-shadow: var(--shadow-sm); cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      }
      .quiz-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: rgba(29, 78, 216, 0.28); }
      .quiz-card h3 { font-size: 15.5px; font-weight: 700; color: var(--abc-navy); }
      .quiz-card p { font-size: 13px; color: var(--text-muted); line-height: 1.55; }
      .quiz-card-full { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; color: var(--abc-blue); }
      .quiz-card-icon {
        width: 38px; height: 38px; border-radius: 10px; margin-bottom: 4px;
        display: grid; place-items: center;
        background: rgba(29, 78, 216, 0.09); color: var(--abc-blue);
      }
      .quiz-card-meta {
        display: inline-flex; align-items: center; gap: 6px; margin-top: auto; padding-top: 10px;
        font-size: 12.5px; font-weight: 600; color: var(--abc-saffron);
      }
      .quiz-card-cleared { font-style: normal; color: var(--abc-emerald); }
      .quiz-card-pending { font-style: normal; color: var(--text-muted); font-weight: 500; }
      .quiz-card.is-thin { border-style: dashed; }
      .quiz-year-num {
        display: grid; place-items: center; width: 42px; height: 42px; border-radius: 12px;
        background: var(--abc-navy); color: #FFFFFF;
        font-family: 'Space Grotesk', sans-serif; font-size: 19px; font-weight: 700;
      }

      /* Three dots per subject card: one per level, filled once cleared. */
      .quiz-level-pips { display: flex; gap: 5px; margin-top: 8px; }
      .pip { width: 20px; height: 5px; border-radius: 999px; background: var(--border-strong); }
      .pip.is-done { background: var(--abc-emerald); }
      .pip--exam { width: 10px; background: var(--border-strong); }
      .pip--exam.is-done { background: var(--abc-saffron); }

      /* ------------------------------- Level menu ------------------------------- */

      .quiz-subject-head {
        display: flex; align-items: flex-start; justify-content: space-between;
        gap: 16px; flex-wrap: wrap; margin-bottom: 8px;
      }
      .quiz-subject-head .quiz-stage-title { margin-bottom: 4px; }
      .quiz-subject-topic { font-size: 13px; color: var(--text-muted); }
      .quiz-bank-tally {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 9px 13px; border-radius: 12px;
        background: #FFFFFF; border: 1px solid var(--border-light);
        font-size: 13px; color: var(--text-subtle);
      }
      .quiz-bank-tally strong { color: var(--abc-navy); }
      .quiz-bank-tally svg { color: var(--abc-blue); }

      .quiz-levels { display: flex; flex-direction: column; gap: 12px; margin-top: 18px; }
      .quiz-level {
        display: grid; grid-template-columns: 46px 1fr auto; align-items: center; gap: 16px;
        padding: 18px 20px;
        background: #FFFFFF; border: 1px solid var(--border-light); border-radius: 14px;
        box-shadow: var(--shadow-sm);
      }
      .quiz-level.is-passed { border-color: rgba(5, 150, 105, 0.35); background: #F6FEFB; }
      .quiz-level.is-locked { opacity: 0.72; background: #FBFCFD; }
      .quiz-level--exam { border-color: rgba(230, 81, 0, 0.28); }
      .quiz-level--exam.is-passed { border-color: rgba(230, 81, 0, 0.5); background: #FFFBF6; }
      .quiz-level-rank {
        display: grid; place-items: center; width: 46px; height: 46px; border-radius: 12px;
        background: rgba(29, 78, 216, 0.09); color: var(--abc-blue);
        font-family: 'Space Grotesk', sans-serif; font-size: 18px; font-weight: 700;
      }
      .quiz-level.is-passed .quiz-level-rank { background: rgba(5, 150, 105, 0.12); color: var(--abc-emerald); }
      .quiz-level--exam .quiz-level-rank { background: rgba(230, 81, 0, 0.1); color: var(--abc-saffron); }
      .quiz-level-copy h3 {
        display: flex; align-items: center; gap: 9px; flex-wrap: wrap;
        font-size: 16px; font-weight: 700; color: var(--abc-navy);
      }
      .quiz-level-copy p { margin-top: 5px; font-size: 13.5px; color: var(--text-muted); line-height: 1.55; }
      .quiz-level-facts { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; color: var(--text-subtle); }
      .quiz-level-blocked {
        display: inline-flex; align-items: center; text-align: right;
        max-width: 210px; font-size: 12.5px; color: var(--text-muted); line-height: 1.45;
      }
      .quiz-tag {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 700;
      }
      .quiz-tag--pass { background: rgba(5, 150, 105, 0.12); color: var(--abc-emerald); }
      .quiz-tag--lock { background: rgba(100, 116, 139, 0.12); color: var(--text-muted); }

      /* ------------------------------- The paper ------------------------------- */

      .quiz-sitting { margin-top: 8px; }
      .quiz-sitting-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
        padding: 14px 18px; border-radius: 14px 14px 0 0;
        background: var(--abc-navy); color: #FFFFFF;
      }
      .quiz-sitting-id strong { display: block; font-size: 15px; font-weight: 700; }
      .quiz-sitting-id small { font-size: 12px; opacity: 0.72; }
      .quiz-sitting-stats { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 12.5px; }
      .quiz-sitting-stats span { display: inline-flex; align-items: center; gap: 6px; }
      .quiz-sitting-nomark {
        padding: 4px 10px; border-radius: 999px;
        background: rgba(255, 255, 255, 0.14); font-weight: 600;
      }
      .quiz-progressbar { height: 4px; background: rgba(11, 30, 46, 0.1); overflow: hidden; }
      .quiz-progressbar span { display: block; height: 100%; background: var(--abc-saffron); transition: width 0.25s ease; }

      .quiz-sitting-body {
        display: grid; grid-template-columns: 1fr 216px; gap: 0;
        background: #FFFFFF; border: 1px solid var(--border-light); border-top: 0;
        border-radius: 0 0 14px 14px; overflow: hidden;
      }
      .quiz-question { padding: 26px 24px; }
      .quiz-question-num {
        font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: 600;
        color: var(--abc-blue); text-transform: uppercase; letter-spacing: 0.06em;
      }
      .quiz-question-text {
        margin: 10px 0 20px; font-size: 17.5px; font-weight: 600; line-height: 1.5;
        color: var(--text-dark);
      }
      .quiz-options { display: flex; flex-direction: column; gap: 10px; }
      .quiz-option {
        display: flex; align-items: center; gap: 12px; width: 100%; text-align: left;
        padding: 13px 15px; border-radius: 12px; cursor: pointer;
        background: #FFFFFF; border: 1.5px solid var(--border-light);
        font-size: 14.5px; color: var(--text-subtle); font-family: inherit;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .quiz-option:hover { border-color: rgba(29, 78, 216, 0.4); background: #F8FAFF; }
      .quiz-option.is-chosen { border-color: var(--abc-blue); background: rgba(29, 78, 216, 0.06); color: var(--text-dark); }
      .quiz-option-key {
        display: grid; place-items: center; flex: 0 0 auto; width: 26px; height: 26px;
        border-radius: 8px; background: rgba(15, 23, 42, 0.06);
        font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; color: var(--text-muted);
      }
      .quiz-option.is-chosen .quiz-option-key { background: var(--abc-blue); color: #FFFFFF; }
      .quiz-option-text { flex: 1; line-height: 1.45; }
      .quiz-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 24px; }

      .quiz-palette {
        padding: 22px 18px; border-left: 1px solid var(--border-light); background: #FBFCFD;
        display: flex; flex-direction: column; gap: 12px;
      }
      .quiz-palette-title {
        font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 600;
        text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted);
      }
      .quiz-palette-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; }
      .quiz-palette-cell {
        aspect-ratio: 1; display: grid; place-items: center; cursor: pointer;
        border-radius: 8px; border: 1px solid var(--border-light); background: #FFFFFF;
        font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 600; color: var(--text-muted);
      }
      .quiz-palette-cell.is-answered { background: rgba(5, 150, 105, 0.12); border-color: rgba(5, 150, 105, 0.35); color: var(--abc-emerald); }
      .quiz-palette-cell.is-current { outline: 2px solid var(--abc-blue); outline-offset: 1px; color: var(--abc-blue); }
      .quiz-palette-submit { width: 100%; justify-content: center; margin-top: 4px; }
      .quiz-palette-quit {
        border: 0; background: transparent; cursor: pointer; padding: 2px;
        font-family: inherit; font-size: 12px; color: var(--text-muted); text-decoration: underline;
      }

      .quiz-confirm {
        position: fixed; inset: 0; z-index: 120; display: grid; place-items: center;
        padding: 20px; background: rgba(11, 30, 46, 0.5);
      }
      .quiz-confirm-card {
        width: min(420px, 100%); padding: 24px;
        background: #FFFFFF; border-radius: 16px; box-shadow: var(--shadow-lg);
      }
      .quiz-confirm-card h3 { font-size: 18px; font-weight: 700; color: var(--abc-navy); }
      .quiz-confirm-card p { margin-top: 8px; font-size: 14px; color: var(--text-subtle); line-height: 1.6; }
      .quiz-confirm-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

      /* -------------------------------- Result -------------------------------- */

      .quiz-result { margin-top: 8px; }
      .quiz-result-head {
        display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 18px;
        padding: 24px; border-radius: 16px; border: 1px solid var(--border-light); background: #FFFFFF;
      }
      .quiz-result-head.is-pass { border-color: rgba(5, 150, 105, 0.4); background: #F4FDF9; }
      .quiz-result-head.is-fail { border-color: rgba(230, 81, 0, 0.35); background: #FFFAF5; }
      .quiz-result-badge {
        display: grid; place-items: center; width: 58px; height: 58px; border-radius: 16px;
      }
      .is-pass .quiz-result-badge { background: rgba(5, 150, 105, 0.14); color: var(--abc-emerald); }
      .is-fail .quiz-result-badge { background: rgba(230, 81, 0, 0.12); color: var(--abc-saffron); }
      .quiz-result-stage {
        font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: 600;
        text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted);
      }
      .quiz-result-copy h2 {
        margin: 4px 0 6px; font-size: 24px; font-weight: 700; color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif;
      }
      .quiz-result-line { font-size: 14px; color: var(--text-subtle); line-height: 1.6; }
      .quiz-result-score { text-align: right; font-family: 'Space Grotesk', sans-serif; }
      .quiz-result-score strong { display: block; font-size: 38px; font-weight: 700; color: var(--abc-navy); line-height: 1; }
      .quiz-result-score span { font-size: 13px; color: var(--text-muted); }

      .quiz-result-stats {
        display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 14px;
      }
      .quiz-result-stats div {
        padding: 14px; border-radius: 12px; text-align: center;
        background: #FFFFFF; border: 1px solid var(--border-light);
      }
      .quiz-result-stats strong {
        display: block; font-family: 'Space Grotesk', sans-serif; font-size: 20px;
        font-weight: 700; color: var(--abc-navy);
      }
      .quiz-result-stats span { font-size: 12px; color: var(--text-muted); }
      .quiz-result-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }

      .quiz-review-title {
        margin: 32px 0 14px; font-size: 17px; font-weight: 700; color: var(--abc-navy);
        font-family: 'Space Grotesk', sans-serif;
      }
      .quiz-review { display: flex; flex-direction: column; gap: 12px; list-style: none; }
      .quiz-review-item {
        padding: 18px 20px; border-radius: 14px;
        background: #FFFFFF; border: 1px solid var(--border-light); border-left-width: 4px;
      }
      .quiz-review-item.is-correct { border-left-color: var(--abc-emerald); }
      .quiz-review-item.is-wrong { border-left-color: var(--abc-rose); }
      .quiz-review-item.is-skipped { border-left-color: var(--border-strong); }
      .quiz-review-head { display: flex; gap: 10px; align-items: flex-start; }
      .quiz-review-icon { flex: 0 0 auto; margin-top: 2px; }
      .is-correct .quiz-review-icon { color: var(--abc-emerald); }
      .is-wrong .quiz-review-icon, .is-skipped .quiz-review-icon { color: var(--abc-rose); }
      .quiz-review-q { font-size: 14.5px; font-weight: 600; color: var(--text-dark); line-height: 1.5; }
      .quiz-review-options { display: flex; flex-direction: column; gap: 6px; margin: 12px 0 0; list-style: none; }
      .quiz-review-options li {
        display: flex; align-items: center; gap: 9px; padding: 8px 11px; border-radius: 9px;
        font-size: 13.5px; color: var(--text-subtle); background: #F8FAFC;
      }
      .quiz-review-options li.is-answer { background: rgba(5, 150, 105, 0.1); color: #065F46; font-weight: 600; }
      .quiz-review-options li.is-chosen-wrong { background: rgba(220, 38, 38, 0.08); color: #991B1B; }
      .quiz-review-options em {
        margin-left: auto; font-style: normal; font-size: 11px; font-weight: 700;
        text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.8;
      }
      .quiz-review-key {
        display: grid; place-items: center; flex: 0 0 auto; width: 22px; height: 22px; border-radius: 6px;
        background: rgba(15, 23, 42, 0.06);
        font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700;
      }
      .quiz-review-note { margin-top: 8px; font-size: 12.5px; color: var(--text-muted); font-style: italic; }

      @media (max-width: 900px) {
        /* The question palette moves under the paper rather than beside it. */
        .quiz-sitting-body { grid-template-columns: 1fr; }
        .quiz-palette { border-left: 0; border-top: 1px solid var(--border-light); }
        .quiz-palette-grid { grid-template-columns: repeat(10, 1fr); }
      }

      @media (max-width: 640px) {
        .quiz-page { width: calc(100% - 24px); padding: 20px 0 calc(70px + env(safe-area-inset-bottom)); }
        .quiz-sub { font-size: 14px; }
        .quiz-grid, .quiz-grid--years { grid-template-columns: 1fr; }
        .quiz-card { padding: 16px; }

        /* Level rows restack: badge + title, then copy, then a full-width action. */
        .quiz-level { grid-template-columns: 40px 1fr; gap: 12px; padding: 16px; }
        .quiz-level-rank { width: 40px; height: 40px; font-size: 16px; }
        .quiz-level-action { grid-column: 1 / -1; }
        .quiz-level-action .btn { width: 100%; justify-content: center; }
        .quiz-level-blocked { max-width: none; text-align: left; }

        .quiz-question { padding: 20px 16px; }
        .quiz-question-text { font-size: 16px; }
        .quiz-option { padding: 12px 13px; font-size: 14px; }
        .quiz-nav .btn { flex: 1; justify-content: center; }
        .quiz-palette-grid { grid-template-columns: repeat(8, 1fr); }

        .quiz-result-head { grid-template-columns: auto 1fr; padding: 18px; }
        .quiz-result-score { grid-column: 1 / -1; text-align: left; }
        .quiz-result-stats { grid-template-columns: repeat(2, 1fr); }
        .quiz-result-actions .btn { flex: 1 1 100%; justify-content: center; }
        .quiz-review-options em { margin-left: 0; }
      }

    `}</style>
  );
}
