"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  MessageCircle,
  X,
  Send,
  Sparkles,
  Loader2,
  Image as ImageIcon,
  Camera,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Pause,
  Play,
  AlertTriangle,
  Phone,
  PhoneOff,
  Square,
  CreditCard,
  Check,
  MapPin,
  ExternalLink,
  FileText,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatMessageBody } from "@/components/chat/chat-message-body";
import { getVisitorKey, trackInteraction } from "@/lib/analytics/track-client";
import { useVisitorKey } from "@/hooks/use-visitor-key";
import { SITE_NAME } from "@/lib/brand";
import { containsSensitiveCredential, CREDENTIAL_SAFETY_MESSAGE } from "@/lib/chat/security";
import { fileToSearchDataUrl } from "@/lib/image-search-client";
import { cn } from "@/lib/utils";
import { resolveMediaUrl } from "@/lib/upload-url";
import { useCartStore } from "@/store/cart-store";
import { StripeChatPayment } from "@/components/chat/stripe-chat-payment";

const SESSION_KEY = "shoplib_chat_session";
const PROACTIVE_STATE_KEY = "shoplib_assistant_proactive_state";

/**
 * @typedef {{ role: "user" | "assistant"; content: string; intent?: string }} ChatMsg
 * @typedef {{ id: string; name: string; slug: string; price: number; comparePrice?: number | null; thumbnail?: string | null; type?: string; stockQuantity?: number; seller?: { shopName?: string | null; shopSlug?: string | null } | null }} RecProduct
 * @typedef {{ id: string; url: string; path: string; file?: File; instructions: string; groupId: string }} ChatImage
 * @typedef {{ id: string; slug: string; name: string; price: number; stock: number; available: boolean; matchLabel: string; matchNote: string; requiresConfirmation?: boolean; hasVariants?: boolean; groupId?: string | null; visualConfidence?: number | null; image?: string | null; category?: string | null; brand?: string | null; seller?: string | null; sellerSlug?: string | null; url: string }} SearchResult
 */

export function ShopAssistant() {
  const visitorKey = useVisitorKey();
  const addItem = useCartStore((s) => s.addItem);
  const cartItems = useCartStore((s) => s.items);
  const cartCoupon = useCartStore((s) => s.coupon);
  const clearCart = useCartStore((s) => s.clearCart);
  const cartCount = useCartStore((s) => s.items.reduce((acc, i) => acc + i.quantity, 0));

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [returningVisitor, setReturningVisitor] = useState(false);
  const [messages, setMessages] = useState(/** @type {ChatMsg[]} */ ([]));
  const [input, setInput] = useState("");
  const [imageInstructions, setImageInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [imageSearchLoading, setImageSearchLoading] = useState(false);
  const [sessionId, setSessionId] = useState(/** @type {string | null} */ (null));
  const [recommendations, setRecommendations] = useState(/** @type {RecProduct[]} */ ([]));
  const [addedRecs, setAddedRecs] = useState(/** @type {string[]} */ ([]));
  const [welcomeLoaded, setWelcomeLoaded] = useState(false);
  const [proactiveConfig, setProactiveConfig] = useState(null);
  const [proactiveHint, setProactiveHint] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [images, setImages] = useState(/** @type {ChatImage[]} */ ([]));
  const [imageSearchResults, setImageSearchResults] = useState(
    /** @type {SearchResult[]} */ ([])
  );
  const [imageSearchNote, setImageSearchNote] = useState("");
  const [imageSearchGroups, setImageSearchGroups] = useState([]);
  const [documentPanelOpen, setDocumentPanelOpen] = useState(false);
  const [documentPurpose, setDocumentPurpose] = useState("receipt");
  const [documentOrderCode, setDocumentOrderCode] = useState("");
  const [documentUploading, setDocumentUploading] = useState(false);

  /* ── In-chat checkout state ── */
  const [checkoutQuote, setCheckoutQuote] = useState(null);
  const [checkoutResult, setCheckoutResult] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutApproved, setCheckoutApproved] = useState(false);
  const [deliveryCompanies, setDeliveryCompanies] = useState([]);

  /* ── In-chat order tracking ── */
  const [trackPanelOpen, setTrackPanelOpen] = useState(false);
  const [trackCode, setTrackCode] = useState("");
  const [trackEmail, setTrackEmail] = useState("");
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState("");
  const [trackResult, setTrackResult] = useState(null);
  const [checkoutForm, setCheckoutForm] = useState({
    deliveryType: "shipping",
    deliveryCompanyId: "",
    deliverySpeed: "standard",
    displayCurrency: "USD",
    county: "",
    city: "",
    paymentMethod: "cod",
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    country: "Liberia",
  });
  const listRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const fileInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const cameraInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const documentInputRef = useRef(/** @type {HTMLInputElement | null} */ (null));

  /* ── Voice message state ── */
  const mediaRecorderRef = useRef(/** @type {MediaRecorder | null} */ (null));
  const audioChunksRef = useRef(/** @type {Blob[]} */ ([]));
  const [voiceState, setVoiceState] = useState("idle");
  const [recordedAudioUrl, setRecordedAudioUrl] = useState("");
  const [recordedAudioBlob, setRecordedAudioBlob] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const [voiceConfirming, setVoiceConfirming] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceDetected, setVoiceDetected] = useState({ amounts: [], quantities: [] });
  const ttsRef = useRef(null);
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const speakTextRef = useRef(() => {});
  const recordedMimeRef = useRef("audio/webm");

  /* ── Live voice call state ── */
  const [callActive, setCallActive] = useState(false);
  const [callMuted, setCallMuted] = useState(false);
  const callActiveRef = useRef(false);
  const callMutedRef = useRef(false);
  const recognitionRef = useRef(null);
  const callRestartTimerRef = useRef(null);
  const sendMessageRef = useRef(null);
  const hasOpenedChatRef = useRef(false);
  const proactiveDismissedRef = useRef(false);
  const proactiveHintRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) setSessionId(saved);
  }, []);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    });
  }, []);

  const loadWelcome = useCallback(async () => {
    const vk = visitorKey || getVisitorKey();
    if (!vk || welcomeLoaded) return;
    try {
      const res = await fetch("/api/chat/welcome", {
        headers: { "X-Visitor-Key": vk },
        credentials: "same-origin",
      });
      const json = await res.json();
      if (json.success) {
        setMessages([{ role: "assistant", content: json.data.greeting }]);
        const returning = Boolean(json.data.returning);
        setReturningVisitor(returning);
        // Only returning shoppers with real browsing history get product cards.
        if (returning && json.data.recommendations?.length) {
          setRecommendations(json.data.recommendations);
        } else {
          setRecommendations([]);
        }
        setWelcomeLoaded(true);
      }
    } catch {
      setMessages([
        {
          role: "assistant",
          content: `Hi! I'm your ${SITE_NAME} shopping assistant. I can help track orders, recommend products, and guide you around the store. You can also send a photo to search the catalog.`,
        },
      ]);
      setWelcomeLoaded(true);
    }
  }, [visitorKey, welcomeLoaded]);

  useEffect(() => {
    if (open && !welcomeLoaded) loadWelcome();
  }, [open, welcomeLoaded, loadWelcome]);

  useEffect(() => {
    if (open) {
      hasOpenedChatRef.current = true;
      proactiveHintRef.current = null;
      setProactiveHint(null);
    }
  }, [open]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const update = () => setReducedMotion(Boolean(query.matches));
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    query.addListener?.(update);
    return () => query.removeListener?.(update);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    fetch("/api/chat/greeting-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success) {
          setProactiveConfig(json.data);
        } else {
          setProactiveConfig({
            enabled: true,
            delayMs: 10000,
            frequencyHours: 24,
            followUpEnabled: true,
            followUpDelayMs: 45000,
          });
        }
      })
      .catch(() => {
        setProactiveConfig({
          enabled: true,
          delayMs: 10000,
          frequencyHours: 24,
          followUpEnabled: true,
          followUpDelayMs: 45000,
        });
      });
  }, []);

  useEffect(() => {
    if (!visitorKey || !proactiveConfig?.enabled || typeof window === "undefined") return;

    let stored = { dismissed: false, lastShownAt: 0 };
    try {
      const raw = window.localStorage.getItem(PROACTIVE_STATE_KEY);
      if (raw) stored = { ...stored, ...JSON.parse(raw) };
    } catch {
      /* ignore invalid stored greeting state */
    }
    if (stored.dismissed) {
      proactiveDismissedRef.current = true;
      return;
    }
    const frequencyMs = Math.max(1, Number(proactiveConfig.frequencyHours) || 24) * 3_600_000;
    if (Date.now() - Number(stored.lastShownAt || 0) < frequencyMs) return;

    const saveShown = () => {
      try {
        window.localStorage.setItem(
          PROACTIVE_STATE_KEY,
          JSON.stringify({ dismissed: false, lastShownAt: Date.now() })
        );
      } catch {
        /* storage may be disabled */
      }
    };

    const firstTimer = setTimeout(() => {
      if (hasOpenedChatRef.current || proactiveDismissedRef.current) return;
      const hint = {
        id: "first",
        text: "Need a hand? I can find products, check prices, or track an order.",
      };
      proactiveHintRef.current = hint;
      setProactiveHint(hint);
      saveShown();
    }, Number(proactiveConfig.delayMs) || 10000);

    const followUpTimer = proactiveConfig.followUpEnabled
      ? setTimeout(
          () => {
            if (hasOpenedChatRef.current || proactiveDismissedRef.current || !proactiveHintRef.current) return;
            const hint = {
              id: "follow-up",
              text: "Still browsing? Send a photo or tell me what you need — I'll narrow it down.",
            };
            proactiveHintRef.current = hint;
            setProactiveHint(hint);
          },
          (Number(proactiveConfig.delayMs) || 10000) + (Number(proactiveConfig.followUpDelayMs) || 45000)
        )
      : null;

    return () => {
      clearTimeout(firstTimer);
      if (followUpTimer) clearTimeout(followUpTimer);
    };
  }, [visitorKey, proactiveConfig]);

  useEffect(() => {
    if (open) scrollToBottom();
  }, [
    messages,
    open,
    checkoutQuote,
    checkoutResult,
    checkoutError,
    trackPanelOpen,
    trackResult,
    recommendations,
    imageSearchResults,
    scrollToBottom,
  ]);

  useEffect(() => {
    if (!open || deliveryCompanies.length > 0) return;
    fetch("/api/delivery-companies")
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setDeliveryCompanies(json.data?.companies || json.data || []);
      })
      .catch(() => {
        /* delivery providers are optional; typing still works */
      });
  }, [open, deliveryCompanies.length]);

  useEffect(() => {
    const result = checkoutResult;
    if (
      !result ||
      result.paymentProvider !== "winlib" ||
      result.clientSecret ||
      result.paid ||
      !result.winlibCard?.reference
    ) {
      return;
    }

    const reference = result.winlibCard.reference;
    let cancelled = false;
    let timer = null;
    let attempts = 0;

    async function poll() {
      try {
        const res = await fetch(
          `/api/payments/winlib/status?reference=${encodeURIComponent(reference)}&order=${encodeURIComponent(result.code)}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (cancelled) return;
        const data = json?.data || {};

        if (data.clientSecret && data.publishableKey) {
          setCheckoutResult((cur) =>
            cur
              ? {
                  ...cur,
                  clientSecret: data.clientSecret,
                  publishableKey: data.publishableKey,
                }
              : cur,
          );
          return;
        }
        if (data.paymentStatus === "paid" || data.status === "succeeded") {
          setCheckoutResult((cur) => (cur ? { ...cur, paid: true } : cur));
          return;
        }

        attempts += 1;
        if (attempts < 30) timer = setTimeout(poll, 2000);
      } catch {
        if (cancelled) return;
        attempts += 1;
        if (attempts < 30) timer = setTimeout(poll, 2000);
      }
    }

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [checkoutResult]);

  const addImage = (file) => {
    if (!file.type || !file.type.startsWith("image/")) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const url = URL.createObjectURL(file);
    setImages((prev) => [
      ...prev,
      {
        id,
        url,
        path: "",
        file,
        instructions: "",
        groupId: `item-${prev.length + 1}`,
      },
    ]);
  };

  const removeImage = (id) => {
    setImages((prev) => {
      const next = prev.filter((i) => i.id !== id);
      next.forEach((i) => {
        // only revoke URLs for images being removed
      });
      prev
        .filter((i) => !next.some((n) => n.id === i.id))
        .forEach((i) => URL.revokeObjectURL(i.url));
      return next;
    });
  };

  const updateImageInstructions = (id, value) => {
    setImages((prev) => prev.map((i) => (i.id === id ? { ...i, instructions: value } : i)));
  };

  const updateImageGroup = (id, value) => {
    setImages((prev) => prev.map((i) => (i.id === id ? { ...i, groupId: value } : i)));
  };

  const clearImages = () => {
    images.forEach((i) => URL.revokeObjectURL(i.url));
    setImages([]);
    setImageInstructions("");
    setImageSearchGroups([]);
  };

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    if (containsSensitiveCredential(trimmed)) {
      setMessages((m) => [...m, { role: "assistant", content: CREDENTIAL_SAFETY_MESSAGE }]);
      return;
    }
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;

    setMessages((m) => [...m, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Visitor-Key": vk,
        },
        credentials: "same-origin",
        body: JSON.stringify({
          message: trimmed,
          sessionId: sessionId || undefined,
          visitorKey: vk,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: json.error || "Something went wrong. Please try again." },
        ]);
        return;
      }
      if (json.data.sessionId) {
        setSessionId(json.data.sessionId);
        sessionStorage.setItem(SESSION_KEY, json.data.sessionId);
      }
      setMessages((m) => [
        ...m,
        { role: "assistant", content: json.data.content, intent: json.data.intent },
      ]);
      if (json.data.recommendations?.length && (json.data.returning || json.data.intent === "recommend")) {
        setRecommendations(json.data.recommendations);
      } else if (json.data.returning === false) {
        setRecommendations([]);
      }
      if (typeof json.data.returning === "boolean") setReturningVisitor(json.data.returning);
      if (json.data.intent === "track_order" || json.data.intent === "checkout") {
        setTrackError("");
      }
      if (callActiveRef.current) speakTextRef.current(json.data.content);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "I couldn't reach the server. Check your connection and try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  /**
   * Upload pending images to the chat, then run an image search using the
   * combined instructions. Results are rendered as an assistant message.
   */
  async function searchByImages() {
    if (images.length === 0) return;
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;

    setImageSearchLoading(true);

    // Downscale each photo in the browser and send it directly. No image is
    // written to the server filesystem, so this works on read-only hosts.
    const uploaded = [];
    try {
      for (const img of images) {
        const blob = img.file || (await (await fetch(img.url)).blob());
        const dataUrl = await fileToSearchDataUrl(blob);
        uploaded.push({
          dataUrl,
          groupId: img.groupId,
          instructions: img.instructions,
        });
      }

      if (!uploaded.length) throw new Error("No images were added.");

      const searchRes = await fetch("/api/chat/image-search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Visitor-Key": vk,
        },
        credentials: "same-origin",
        body: JSON.stringify({
          images: uploaded.map((image) => ({
            dataUrl: image.dataUrl,
            instructions: image.instructions || "",
            groupId: image.groupId,
          })),
          instructions: imageInstructions,
          visitorKey: vk,
          limit: 8,
        }),
      });
      const searchJson = await searchRes.json();
      if (searchJson.success) {
        setImageSearchResults([
          ...(searchJson.data.results || []),
          ...(searchJson.data.soldOut || []),
          ...(searchJson.data.alternatives || []),
        ]);
        setImageSearchNote(searchJson.data.note || "");
        setImageSearchGroups(searchJson.data.groups || []);
      } else {
        setImageSearchNote(searchJson.error || "I couldn't search those photos right now.");
        setImageSearchGroups([]);
      }
    } catch (err) {
      console.error("[image search]", err);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "I had trouble processing that photo. Try a clearer image, or describe what you're looking for and I'll search the catalog.",
        },
      ]);
    } finally {
      setImageSearchLoading(false);
      clearImages();
    }
  }

  /** Upload a private document or order proof without letting it authorize anything. */
  async function uploadDocument(file) {
    if (!file) return;
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;

    setDocumentUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", documentPurpose);
      form.append("orderCode", documentOrderCode);
      form.append("instructions", input.trim());

      const res = await fetch("/api/chat/upload/document", {
        method: "POST",
        headers: { "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: form,
      });
      const json = await res.json();
      if (!json.success) {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: json.error || "I couldn't save that document." },
        ]);
        return;
      }

      const data = json.data;
      setMessages((m) => [
        ...m,
        {
          role: "user",
          content: `Attached a private ${data.purpose.replace(/_/g, " ")} document${
            data.orderCode ? ` for order ${data.orderCode}` : ""
          }.`,
        },
        {
          role: "assistant",
          content: `${data.note}\n\n[View your private attachment](${data.url})`,
        },
      ]);
      setDocumentOrderCode("");
      setInput("");
      setDocumentPanelOpen(false);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "I couldn't upload that document. Check your connection and try again." },
      ]);
    } finally {
      setDocumentUploading(false);
    }
  }

  /* ── Voice recording ── */
  const voiceTimerRef = useRef(/** @type {ReturnType<typeof setInterval> | null} */ (null));

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      if (callRestartTimerRef.current) clearTimeout(callRestartTimerRef.current);
      callActiveRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          /* already stopped */
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
      if (typeof window !== "undefined" && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
      }
    };
  }, [recordedAudioUrl]);

  const startVoiceRecording = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Voice recording isn't supported in this browser. You can still type or attach a photo." },
      ]);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === "function"
          ? preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || ""
          : "audio/webm";
      recordedMimeRef.current = mimeType || "audio/webm";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => { if (e.data.size) audioChunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recordedMimeRef.current });
        const url = URL.createObjectURL(blob);
        setRecordedAudioBlob(blob);
        setRecordedAudioUrl(url);
        setVoiceState("preview");
        if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      };
      recorder.onerror = () => {
        stream.getTracks().forEach((t) => t.stop());
        setMessages((m) => [
          ...m,
          { role: "assistant", content: "I couldn't access the microphone. Please try again or type your message instead." },
        ]);
        setVoiceState("idle");
      };

      recorder.start(200);
      setVoiceState("recording");
      setRecordingSeconds(0);
      voiceTimerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch (err) {
      console.error("[voice] mic error", err);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Microphone access was denied or unavailable. You can still type or attach a photo." },
      ]);
      setVoiceState("idle");
    }
  }, [setRecordedAudioBlob, setVoiceState]);

  const stopVoiceRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      setVoiceState("preview");
    }
  }, [setVoiceState]);

  const cancelVoiceRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    setRecordedAudioUrl("");
    setRecordedAudioBlob(null);
    setVoiceState("idle");
    setRecordingSeconds(0);
    setVoiceTranscript("");
    setVoiceNote("");
    setVoiceTranscribing(false);
    setVoiceConfirming(false);
  }, [recordedAudioUrl, setRecordedAudioBlob, setVoiceState]);

  const transcribeVoice = useCallback(async () => {
    if (!recordedAudioBlob) return;
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;

    setVoiceTranscribing(true);
    setVoiceConfirming(false);

    try {
      const form = new FormData();
      const extension = recordedMimeRef.current.includes("mp4")
        ? "m4a"
        : recordedMimeRef.current.includes("ogg")
          ? "ogg"
          : recordedMimeRef.current.includes("mpeg")
            ? "mp3"
            : "webm";
      form.append("audio", recordedAudioBlob, `voice-${Date.now()}.${extension}`);
      const res = await fetch("/api/chat/voice", {
        method: "POST",
        headers: { "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: form,
      });
      const json = await res.json();
      if (!json.success) {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: json.error || "I couldn't transcribe that voice message. Please try again or type instead." },
        ]);
        return;
      }
      const data = json.data;
      setVoiceTranscript(data.transcript || "");
      setVoiceNote(
        data.transcript
          ? data.note || ""
          : data.note ||
              "Speech-to-text isn't available yet. Type what you said in the box below, then send."
      );
      setVoiceDetected(data.detected || { amounts: [], quantities: [] });
      // Always stop at the editable transcript. Sending is an explicit
      // confirmation of the corrected text, amounts, and quantities.
      setVoiceConfirming(Boolean(data.uncertain));
    } catch (err) {
      console.error("[voice] transcribe error", err);
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Voice transcription failed. You can type your message instead." },
      ]);
    } finally {
      setVoiceTranscribing(false);
    }
  }, [recordedAudioBlob, visitorKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendVoiceMessage = useCallback(async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (containsSensitiveCredential(trimmed)) {
      setMessages((m) => [...m, { role: "assistant", content: CREDENTIAL_SAFETY_MESSAGE }]);
      return;
    }
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;

    setMessages((m) => [...m, { role: "user", content: trimmed }]);
    setVoiceState("idle");
    setRecordedAudioUrl("");
    setRecordedAudioBlob(null);
    setVoiceTranscript("");
    setVoiceNote("");
    setVoiceDetected({ amounts: [], quantities: [] });
    setVoiceConfirming(false);
    setInput("");

    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: JSON.stringify({ message: trimmed, sessionId: sessionId || undefined, visitorKey: vk }),
      });
      const json = await res.json();
      if (!json.success) {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: json.error || "Something went wrong. Please try again." },
        ]);
        return;
      }
      if (json.data.sessionId) {
        setSessionId(json.data.sessionId);
        sessionStorage.setItem(SESSION_KEY, json.data.sessionId);
      }
      setMessages((m) => [
        ...m,
        { role: "assistant", content: json.data.content, intent: json.data.intent },
      ]);
      if (json.data.recommendations?.length && (json.data.returning || json.data.intent === "recommend")) {
        setRecommendations(json.data.recommendations);
      } else if (json.data.returning === false) {
        setRecommendations([]);
      }
      if (typeof json.data.returning === "boolean") setReturningVisitor(json.data.returning);
      if (callActiveRef.current) speakTextRef.current(json.data.content);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "I couldn't reach the server. Check your connection and try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }, [visitorKey, sessionId, setRecordedAudioBlob, setVoiceState]);

  /* ── Text-to-speech for assistant replies ── */
  const speakText = useCallback((text) => {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-LR";
      u.rate = 0.95;
      u.onstart = () => setTtsSpeaking(true);
      u.onend = () => setTtsSpeaking(false);
      u.onerror = () => setTtsSpeaking(false);
      ttsRef.current = u;
      window.speechSynthesis.speak(u);
    } catch { /* ignore TTS failures */ }
  }, []);

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setTtsSpeaking(false);
  }, []);

  useEffect(() => {
    speakTextRef.current = speakText;
  }, [speakText]);

  /* ── Live voice call (browser speech recognition + spoken replies) ── */

  function endCall() {
    callActiveRef.current = false;
    callMutedRef.current = false;
    setCallActive(false);
    setCallMuted(false);
    if (callRestartTimerRef.current) {
      clearTimeout(callRestartTimerRef.current);
      callRestartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        /* already stopped */
      }
      recognitionRef.current = null;
    }
    stopTts();
    setMessages((m) => [
      ...m,
      { role: "assistant", content: "Voice call ended. You can keep browsing or type here any time." },
    ]);
  }

  function startRecognition() {
    if (!callActiveRef.current) return;
    const SpeechRecognition =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    // en-US is supported by every Chromium speech backend and handles
    // Liberian English accents far more reliably than a region-specific
    // locale that browsers may not ship.
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event) => {
      if (callMutedRef.current) return;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result.isFinal) continue;
        // Prefer the highest-confidence alternative; this helps with
        // Liberian English pronunciation and background noise.
        let best = "";
        let bestConfidence = -1;
        for (let alt = 0; alt < result.length; alt += 1) {
          const candidate = result[alt];
          const confidence = Number(candidate?.confidence ?? 0);
          if (confidence > bestConfidence) {
            bestConfidence = confidence;
            best = String(candidate?.transcript || "").trim();
          }
        }
        const spoken = best;
        if (!spoken) continue;
        if (containsSensitiveCredential(spoken)) {
          setMessages((m) => [...m, { role: "assistant", content: CREDENTIAL_SAFETY_MESSAGE }]);
          continue;
        }
        sendMessageRef.current?.(spoken);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: "Microphone permission is needed for the live call. You can still type or send a voice note." },
        ]);
        endCall();
      } else if (event.error === "no-speech" || event.error === "aborted") {
        // Normal while the user pauses; onend restarts recognition.
      } else if (event.error === "language-not-supported") {
        try {
          recognition.lang = "en-US";
          recognition.start();
        } catch {
          /* onend will retry */
        }
      }
    };

    recognition.onend = () => {
      if (callActiveRef.current && !callMutedRef.current) {
        callRestartTimerRef.current = setTimeout(startRecognition, 400);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      /* start can throw when already started; onend will retry */
    }
  }

  function startCall() {
    if (typeof window === "undefined") return;
    const hasSpeechRecognition = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    const hasSpeechSynthesis = Boolean(window.speechSynthesis);
    if (!hasSpeechRecognition || !hasSpeechSynthesis) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            "Live voice calls aren't available in this browser. You can still send a voice note, attach a photo, or type your message.",
        },
      ]);
      return;
    }

    callActiveRef.current = true;
    callMutedRef.current = false;
    setCallActive(true);
    setCallMuted(false);
    setMessages((m) => [
      ...m,
      {
        role: "assistant",
        content:
          "Voice call started. Just speak naturally — I'll reply out loud and show product cards here. Tap the square to interrupt me, or end the call any time.",
      },
    ]);
    startRecognition();
  }

  function toggleCallMute() {
    const next = !callMutedRef.current;
    callMutedRef.current = next;
    setCallMuted(next);
    if (next && recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        /* already stopped */
      }
      recognitionRef.current = null;
    } else if (!next) {
      startRecognition();
    }
  }

  const minsSecs = (s) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  function addResultToCart(r) {
    // A photo match with unconfirmed size/device compatibility, or a product
    // that requires a size/colour choice, must never be added as if verified.
    if (!r.available || r.requiresConfirmation || r.hasVariants) return;
    addItem({
      productId: r.id,
      variantId: null,
      name: r.name,
      price: r.price,
      quantity: 1,
      image: r.image,
      sellerId: r.sellerSlug || undefined,
    });
    trackInteraction({ eventType: "cart_add", path: typeof window !== "undefined" ? window.location.pathname : "/" });
  }

  function addRecommendationToCart(product) {
    if (!product?.id) return;
    if (product.type === "variable" || Number(product.stockQuantity ?? 1) < 1) return;
    addItem({
      productId: product.id,
      variantId: null,
      name: product.name,
      price: product.price,
      quantity: 1,
      image: product.thumbnail || null,
      sellerId: product.seller?.shopSlug || undefined,
    });
    setAddedRecs((prev) => (prev.includes(product.id) ? prev : [...prev, product.id]));
    trackInteraction({
      eventType: "cart_add",
      path: typeof window !== "undefined" ? window.location.pathname : "/",
    });
  }

  /** Track any order by code + email without leaving the assistant. */
  async function lookupChatOrder(event) {
    event?.preventDefault();
    const code = trackCode.trim();
    const email = trackEmail.trim();
    if (!code || !email) {
      setTrackError("Enter the order code and the email used at checkout.");
      return;
    }
    setTrackLoading(true);
    setTrackError("");
    setTrackResult(null);
    try {
      const res = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code, email }),
      });
      const json = await res.json();
      if (!json.success) {
        setTrackError(json.error || "I couldn't find that order.");
        return;
      }
      setTrackResult(json.data);
      setTrackPanelOpen(false);
    } catch {
      setTrackError("I couldn't reach order tracking. Please try again.");
    } finally {
      setTrackLoading(false);
    }
  }

  function updateCheckoutForm(field, value) {
    setCheckoutForm((prev) => ({ ...prev, [field]: value }));
  }

  function formatQuoteAmount(value, currency) {
    const amount = Number(value || 0);
    const formatted = amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return currency === "LRD" ? `LRD ${formatted}` : `$${formatted}`;
  }

  async function requestCheckoutQuote(overrides = {}) {
    const vk = visitorKey || getVisitorKey();
    if (!vk) return;
    if (cartItems.length === 0) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Your cart is empty. Add a product first, then I can prepare a checkout quote." },
      ]);
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError("");
    setCheckoutQuote(null);
    setCheckoutResult(null);
    setCheckoutApproved(false);

    try {
      const idempotencyKey = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch("/api/chat/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: JSON.stringify({
          idempotencyKey,
          items: cartItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            quantity: i.quantity,
          })),
          coupon: cartCoupon || "",
          pickupPointId: null,
          deliverySpeed: overrides.deliverySpeed ?? checkoutForm.deliverySpeed,
          displayCurrency: overrides.displayCurrency ?? checkoutForm.displayCurrency,
          deliveryCompanyId:
            overrides.deliveryCompanyId !== undefined
              ? overrides.deliveryCompanyId || null
              : checkoutForm.deliveryCompanyId || null,
          deliveryType: overrides.deliveryType ?? checkoutForm.deliveryType,
          county: overrides.county ?? checkoutForm.county,
          city: overrides.city ?? checkoutForm.city,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setCheckoutError(json.error || "I couldn't prepare a checkout quote.");
        return;
      }
      setCheckoutQuote(json.data);
      if (json.data.eligiblePayments?.length && !json.data.eligiblePayments.some((p) => p.id === checkoutForm.paymentMethod && p.available)) {
        updateCheckoutForm("paymentMethod", json.data.eligiblePayments.find((p) => p.available)?.id || "cod");
      }
    } catch {
      setCheckoutError("I couldn't reach the checkout service. Please try again.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function confirmChatCheckout() {
    const vk = visitorKey || getVisitorKey();
    if (!vk || !checkoutQuote || !checkoutApproved) return;
    if (!checkoutQuote.customerId) {
      setCheckoutError("Sign in to your account before placing this order.");
      return;
    }

    setCheckoutLoading(true);
    setCheckoutError("");
    try {
      const res = await fetch("/api/chat/checkout/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: JSON.stringify({
          idempotencyKey: checkoutQuote.idempotencyKey,
          quoteToken: checkoutQuote.quoteToken,
          explicitApproval: true,
          paymentMethod: checkoutForm.paymentMethod,
          shippingAddress: {
            firstName: checkoutForm.firstName,
            lastName: checkoutForm.lastName,
            phone: checkoutForm.phone,
            address: checkoutForm.address || "Pickup",
            city: checkoutForm.city || "Monrovia",
            country: checkoutForm.country || "Liberia",
            landmark: checkoutForm.county,
            county: checkoutForm.county,
          },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setCheckoutError(json.error || "I couldn't place the order.");
        return;
      }
      setCheckoutResult(json.data);
      setCheckoutQuote(null);
      clearCart();
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: `Order ${json.data.code} is created for $${Number(json.data.total).toFixed(2)}. ${json.data.note}`,
        },
      ]);
    } catch {
      setCheckoutError("I couldn't complete checkout. Your card has not been charged here.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function trackChatOrder() {
    const vk = visitorKey || getVisitorKey();
    if (!vk || !checkoutResult) return;
    try {
      const res = await fetch("/api/chat/orders/status", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: JSON.stringify({
          orderId: checkoutResult.orderId,
          handoffToken: checkoutResult.paymentHandoffToken,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setMessages((m) => [...m, { role: "assistant", content: json.error || "I couldn't track that order." }]);
        return;
      }
      const latest = json.data.timeline?.[json.data.timeline.length - 1];
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: `Order ${json.data.code}: ${json.data.orderStatus.replace(/_/g, " ")} / payment ${json.data.paymentStatus.replace(/_/g, " ")}.${latest?.comment ? ` Latest: ${latest.comment}.` : ""}${json.data.delivery?.company ? ` Delivery by ${json.data.delivery.company}.` : ""}`,
        },
      ]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "I couldn't reach order tracking. Please try again." }]);
    }
  }

  function openAssistant() {
    hasOpenedChatRef.current = true;
    proactiveHintRef.current = null;
    setProactiveHint(null);
    setOpen(true);
    trackInteraction({
      eventType: "chat_open",
      path: typeof window !== "undefined" ? window.location.pathname : "/",
    });
  }

  function dismissProactiveHint() {
    proactiveDismissedRef.current = true;
    proactiveHintRef.current = null;
    setProactiveHint(null);
    try {
      window.localStorage.setItem(
        PROACTIVE_STATE_KEY,
        JSON.stringify({ dismissed: true, lastShownAt: Date.now() })
      );
    } catch {
      /* storage may be disabled */
    }
    trackInteraction({
      eventType: "assistant_greeting_dismiss",
      path: typeof window !== "undefined" ? window.location.pathname : "/",
    });
  }

  const quickPrompts = [
    "Recommend products for me",
    "How do I track my order?",
    "Checkout my cart",
    "How do I add money to my wallet?",
    "What payment methods work?",
    "Contact support",
    "Show popular products",
  ];

  return (
    <>
      {proactiveHint && !open && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed bottom-36 right-4 z-50 w-[min(calc(100vw-2rem),20rem)] rounded-2xl border border-border bg-card p-3 shadow-xl md:bottom-24 md:right-6",
            !reducedMotion && "animate-in fade-in slide-in-from-bottom-2 duration-300"
          )}
        >
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
            <p className="flex-1 text-xs leading-snug text-foreground">{proactiveHint.text}</p>
            <button
              type="button"
              onClick={dismissProactiveHint}
              className="rounded-full p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Dismiss assistant suggestion"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </div>
          <div className="mt-2 flex justify-end">
            <Button type="button" size="sm" className="h-7 bg-primary text-primary-foreground text-[10px]" onClick={openAssistant}>
              Open assistant
            </Button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={openAssistant}
        className={cn(
          "fixed bottom-20 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition duration-300 md:bottom-6 md:right-6",
          "bg-primary text-primary-foreground hover:scale-105 hover:shadow-xl",
          open && "scale-0 opacity-0 pointer-events-none"
        )}
        aria-label="Open shop assistant"
      >
        <MessageCircle className="h-6 w-6" />
        {cartCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
            {cartCount > 99 ? "99+" : cartCount}
          </span>
        ) : null}
      </button>

      <div
        className={cn(
          "fixed bottom-20 right-4 z-50 flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xl ring-1 ring-black/5 transition-all duration-300 md:bottom-6 md:right-6",
          expanded
            ? "h-[min(88vh,46rem)] w-[min(100vw-1.5rem,54rem)]"
            : "w-[min(100vw-1.5rem,24rem)] sm:w-96",
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Shop assistant chat"
      >
        <header className="flex items-center justify-between gap-2 border-b bg-gradient-to-r from-primary to-primary/90 px-4 py-3 text-primary-foreground">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent" />
            <div>
              <p className="text-sm font-semibold">{SITE_NAME} Assistant</p>
              <p className="text-xs text-primary-foreground/80">Orders · picks · voice · image search · app guide</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-primary-foreground hover:bg-white/15"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? "Minimize chat" : "Expand chat"}
              aria-pressed={expanded}
            >
              {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "h-8 w-8 text-primary-foreground hover:bg-white/15",
                callActive && "bg-accent text-accent-foreground hover:bg-accent/90"
              )}
              onClick={callActive ? endCall : startCall}
              aria-label={callActive ? "End voice call" : "Start voice call"}
            >
              {callActive ? <PhoneOff className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-primary-foreground hover:bg-white/15"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {callActive && (
          <div className="flex items-center gap-2 border-b border-accent/20 bg-accent/10 px-3 py-2">
            <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" aria-hidden />
            <span className="text-xs font-semibold text-accent">
              {callMuted ? "Call muted" : "Live voice call"}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={toggleCallMute}
                className="rounded-full border border-accent/30 px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/10"
                aria-label={callMuted ? "Unmute call" : "Mute call"}
              >
                {callMuted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={stopTts}
                className="rounded-full border border-accent/30 px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/10"
                aria-label="Interrupt assistant speech"
              >
                <Square className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={endCall}
                className="rounded-full bg-accent px-2 py-1 text-[10px] font-semibold text-accent-foreground hover:bg-accent/90"
                aria-label="End voice call"
              >
                End
              </button>
            </div>
          </div>
        )}

        {/* Voice recording banner */}
        {voiceState === "recording" && (
          <div className="border-t border-accent/20 bg-accent/5 px-3 py-2 flex items-center gap-2 animate-pulse">
            <div className="flex h-2 w-2 rounded-full bg-accent animate-pulse" aria-hidden />
            <span className="text-xs font-semibold text-accent">Recording…</span>
            <span className="ml-auto text-xs text-muted-foreground">{minsSecs(recordingSeconds)}</span>
            <button
              type="button"
              onClick={stopVoiceRecording}
              className="text-xs font-medium text-accent hover:underline"
              aria-label="Stop recording"
            >
              Stop
            </button>
          </div>
        )}

        {/* Voice preview / transcript edit */}
        {voiceState === "preview" && recordedAudioUrl && (
          <div className="border-t border-primary/10 bg-muted/30 px-3 py-2 space-y-2 max-w-[92%] mr-auto">
            <audio controls className="w-full" preload="none" src={recordedAudioUrl} />
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Transcript (edit before sending)
              </label>
              <textarea
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                rows={2}
                className="w-full h-12 rounded-lg border border-input bg-background px-2 py-1.5 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                placeholder="What did you say? You can correct names, quantities, or prices before sending."
              />
              {voiceNote && (
                <p className="rounded-lg bg-background/80 p-2 text-[10px] leading-snug text-muted-foreground">
                  {voiceNote}
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">
                Never share payment PINs, OTPs, or verification codes here.
              </p>
            </div>
            {voiceTranscribing && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Transcribing…</span>
              </div>
            )}
            {voiceConfirming && voiceDetected && (
              <div className="rounded-lg border border-primary/10 bg-primary/5 p-2">
                <p className="text-[10px] font-semibold text-primary mb-1">Please confirm before I send:</p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  {voiceDetected.amounts.map((a, i) => (
                    <li key={`amt-${i}`}>
                      • Detected <span className="font-semibold text-primary">{a.raw}</span> &mdash; review and tap Send message to confirm.
                    </li>
                  ))}
                  {voiceDetected.quantities.map((q, i) => (
                    <li key={`qty-${i}`}>
                      • Detected quantity <span className="font-semibold text-primary">{q}</span> &mdash; review and tap Send message to confirm.
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex gap-2">
              {!voiceTranscript && (
                <Button
                  size="sm"
                  onClick={transcribeVoice}
                  disabled={voiceTranscribing}
                  className="flex-1 bg-primary text-primary-foreground text-[11px]"
                >
                  {voiceTranscribing ? "Transcribing…" : "Transcribe"}
                </Button>
              )}
              {voiceTranscript && (
                <Button
                  size="sm"
                  onClick={() => sendVoiceMessage(voiceTranscript)}
                  disabled={loading}
                  className="flex-1 bg-primary text-primary-foreground text-[11px]"
                >
                  {voiceConfirming ? "Confirm and send" : "Send message"}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={cancelVoiceRecording} className="flex-1 text-[11px]">
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div
          ref={listRef}
          className={cn(
            "flex flex-1 flex-col gap-3 overflow-y-auto p-4",
            expanded ? "max-h-none" : "max-h-[min(50vh,22rem)]"
          )}
        >
          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[92%] rounded-2xl px-3 py-2",
                msg.role === "user"
                  ? "ml-auto bg-primary text-primary-foreground"
                  : "mr-auto bg-muted text-foreground"
              )}
            >
              {msg.role === "user" ? (
                <p className="text-sm">{msg.content}</p>
              ) : (
                <div className="flex items-start gap-1.5">
                  <ChatMessageBody text={msg.content} />
                  <div className="flex items-start gap-1 mt-0.5">
                    <button
                      type="button"
                      onClick={() => speakText(msg.content)}
                      disabled={ttsSpeaking}
                      className="rounded-full border border-primary/20 bg-background px-1.5 py-0.5 text-[10px] text-primary hover:bg-primary/5 transition"
                      aria-label={ttsSpeaking ? "Stop reading aloud" : "Read aloud"}
                    >
                      {ttsSpeaking ? <Pause className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={stopTts}
                      className="rounded-full border border-primary/20 bg-background px-1.5 py-0.5 text-[10px] text-primary-foreground hover:bg-primary/5 transition"
                      aria-label="Stop reading aloud"
                    >
                      <VolumeX className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
              {msg.role === "assistant" && msg.intent ? (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-primary/10 pt-2">
                  {msg.intent === "track_order" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[10px]"
                      onClick={() => {
                        setTrackPanelOpen((value) => !value);
                        setTrackError("");
                      }}
                    >
                      <MapPin className="mr-1 h-3 w-3" aria-hidden />
                      {trackPanelOpen ? "Hide tracking form" : "Track an order here"}
                    </Button>
                  )}
                  {msg.intent === "how_to" && /checkout|cart/i.test(msg.content) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[10px]"
                      onClick={() => void requestCheckoutQuote()}
                      disabled={checkoutLoading}
                    >
                      <CreditCard className="mr-1 h-3 w-3" aria-hidden />
                      {cartCount > 0 ? "Review cart & checkout" : "Checkout my cart"}
                    </Button>
                  )}
                  {(msg.intent === "recommend" || msg.intent === "products") && (
                    <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                      <Link href="/products" onClick={() => setOpen(false)}>
                        Browse products
                      </Link>
                    </Button>
                  )}
                  {msg.intent === "sellers" && (
                    <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                      <Link href="/stores" onClick={() => setOpen(false)}>
                        Browse shops
                      </Link>
                    </Button>
                  )}
                  {msg.intent === "support" && proactiveConfig?.supportEmail && (
                    <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                      <a href={`mailto:${proactiveConfig.supportEmail}`}>
                        Email {proactiveConfig.supportEmail}
                      </a>
                    </Button>
                  )}
                  {msg.intent === "support" && proactiveConfig?.supportUrl && (
                    <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                      <a href={proactiveConfig.supportUrl} target="_blank" rel="noopener noreferrer">
                        Open support page
                      </a>
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
          ))}

          {trackPanelOpen && (
            <form
              onSubmit={lookupChatOrder}
              className="mr-auto w-full max-w-[92%] space-y-2 rounded-2xl border border-primary/15 bg-primary/5 p-3"
            >
              <p className="text-xs font-semibold">Track an order</p>
              <p className="text-[10px] text-muted-foreground">
                Use the order code and email from your confirmation. No PIN or one-time code is needed here.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="Order code (ORD-…)"
                  aria-label="Order code"
                  className="h-8 rounded-lg border border-input bg-background px-2 text-[11px]"
                />
                <input
                  type="email"
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  placeholder="Email used at checkout"
                  aria-label="Order email"
                  className="h-8 rounded-lg border border-input bg-background px-2 text-[11px]"
                />
              </div>
              {trackError && <p className="text-[10px] text-accent">{trackError}</p>}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  className="h-7 bg-primary text-primary-foreground text-[10px]"
                  disabled={trackLoading}
                >
                  {trackLoading ? "Checking…" : "Track order"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[10px]"
                  onClick={() => {
                    setTrackPanelOpen(false);
                    setTrackError("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {trackResult && (
            <div className="mr-auto w-full max-w-[92%] rounded-2xl border border-primary/15 bg-primary/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold">Order {trackResult.code}</p>
                <button
                  type="button"
                  onClick={() => setTrackResult(null)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                  aria-label="Dismiss order tracking result"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {String(trackResult.orderStatus || "").replace(/_/g, " ")} · payment{" "}
                {String(trackResult.paymentStatus || "").replace(/_/g, " ")} · $
                {Number(trackResult.total || 0).toFixed(2)}
              </p>
              {trackResult.items?.length > 0 && (
                <p className="mt-1 text-[10px] text-foreground">
                  {trackResult.items
                    .map((item) => `${item.name} ×${item.quantity} (${item.deliveryStatus})`)
                    .join(", ")}
                </p>
              )}
              {trackResult.statusHistory?.length > 0 && (
                <ol className="mt-2 space-y-1">
                  {trackResult.statusHistory.slice(0, 5).map((entry, index) => (
                    <li key={`${entry.status}-${index}`} className="text-[10px] text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {entry.label || String(entry.status || "").replace(/_/g, " ")}
                      </span>
                      {entry.comment ? ` — ${entry.comment}` : ""}
                      {entry.createdAt ? ` · ${new Date(entry.createdAt).toLocaleString()}` : ""}
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                  <Link
                    href={`/track-order?code=${encodeURIComponent(trackResult.code)}`}
                    onClick={() => setOpen(false)}
                  >
                    Full tracking page
                  </Link>
                </Button>
                {trackResult.trackingId && (
                  <span className="rounded-full border border-primary/20 px-2 py-1 text-[10px] text-primary">
                    Tracking ID: {trackResult.trackingId}
                  </span>
                )}
              </div>
            </div>
          )}
          {recommendations.length > 0 && (
            <div className="mr-auto w-full rounded-2xl border border-primary/10 bg-muted/60 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden />
                  Suggested for you
                </p>
                <button
                  type="button"
                  onClick={() => setRecommendations([])}
                  className="rounded-full p-1 text-muted-foreground hover:bg-background"
                  aria-label="Hide product suggestions"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {recommendations.map((product) => {
                  const outOfStock = Number(product.stockQuantity ?? 1) < 1;
                  const needsOptions = product.type === "variable";
                  const added = addedRecs.includes(product.id);
                  return (
                    <div key={product.id} className="flex gap-2 rounded-xl border bg-card p-2">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {product.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveMediaUrl(product.thumbnail)}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-primary/10 text-sm font-semibold text-primary">
                            {product.name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[11px] font-semibold leading-tight">{product.name}</p>
                        <p className="mt-0.5 line-clamp-1 text-[9px] text-muted-foreground">
                          {product.seller?.shopName || "Market Junction seller"}
                        </p>
                        <p className="mt-0.5 text-xs font-bold">${Number(product.price).toFixed(2)}</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Button asChild size="sm" variant="outline" className="h-6 px-2 text-[9px]">
                            <Link href={`/products/${product.slug}`} onClick={() => setOpen(false)}>
                              View
                            </Link>
                          </Button>
                          {needsOptions ? (
                            <Button asChild size="sm" variant="outline" className="h-6 px-2 text-[9px]">
                              <Link href={`/products/${product.slug}`} onClick={() => setOpen(false)}>
                                Choose options
                              </Link>
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              className="h-6 bg-primary px-2 text-[9px] text-primary-foreground"
                              disabled={outOfStock || added}
                              onClick={() => addRecommendationToCart(product)}
                            >
                              {outOfStock ? "Sold out" : added ? "Added" : "Add"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {checkoutLoading && !checkoutQuote && (
            <div className="mr-auto flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-xs">Preparing your checkout quote…</span>
            </div>
          )}

          {checkoutError && !checkoutQuote && (
            <div className="mr-auto max-w-[92%] rounded-2xl border border-accent/20 bg-accent/5 px-3 py-2">
              <p className="text-xs font-semibold text-accent">Checkout quote not ready</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{checkoutError}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[10px]"
                  onClick={() => void requestCheckoutQuote()}
                >
                  Try again
                </Button>
                <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                  <Link href="/cart" onClick={() => setOpen(false)}>
                    Open cart
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {checkoutQuote && !checkoutResult && (
            <div className="mr-auto max-w-[92%] rounded-2xl border border-primary/15 bg-primary/5 p-3 text-foreground">
              <div className="flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-accent" aria-hidden />
                <p className="text-xs font-semibold">Checkout quote</p>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Prices and fees checked against the live catalog in {checkoutQuote.currency}.
                Quote expires {new Date(checkoutQuote.expiresAt).toLocaleTimeString()}.
              </p>

              <label className="mt-2 flex items-center gap-2 text-[10px]">
                <span className="font-semibold text-muted-foreground">Show prices in</span>
                <select
                  value={checkoutForm.displayCurrency}
                  onChange={(e) => {
                    const next = e.target.value;
                    updateCheckoutForm("displayCurrency", next);
                    void requestCheckoutQuote({ displayCurrency: next });
                  }}
                  disabled={checkoutLoading}
                  className="h-7 rounded-lg border border-input bg-background px-2"
                  aria-label="Quote display currency"
                >
                  <option value="USD">USD ($)</option>
                  <option value="LRD">LRD (L$)</option>
                </select>
              </label>

              <div className="mt-2 space-y-1 rounded-lg bg-background/70 p-2">
                {checkoutQuote.items.map((item) => (
                  <div key={`${item.productId}|${item.variantId || ""}`} className="flex justify-between gap-2 text-[10px]">
                    <span className="line-clamp-1">{item.quantity} x {item.name}</span>
                    <span className="font-semibold">
                      {formatQuoteAmount(item.displayLineTotal ?? item.lineTotal, checkoutQuote.displayCurrency)}
                    </span>
                  </div>
                ))}
                <div className="mt-1 border-t pt-1 text-[10px] text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatQuoteAmount(checkoutQuote.displayAmounts?.merchandise ?? checkoutQuote.merchandise, checkoutQuote.displayCurrency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatQuoteAmount(checkoutQuote.displayAmounts?.discount ?? checkoutQuote.discount, checkoutQuote.displayCurrency)}</span>
                  </div>
                  {checkoutQuote.deliveryFeeOnArrival ? (
                    <div className="flex justify-between">
                      <span>Delivery fee (on arrival, estimate)</span>
                      <span>{formatQuoteAmount(checkoutQuote.displayAmounts?.deliveryFeeEstimate ?? checkoutQuote.deliveryFeeEstimate, checkoutQuote.displayCurrency)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between">
                      <span>Delivery fee</span>
                      <span>{formatQuoteAmount(checkoutQuote.displayAmounts?.deliveryFee ?? checkoutQuote.deliveryFee, checkoutQuote.displayCurrency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span>{formatQuoteAmount(checkoutQuote.displayAmounts?.shipping ?? checkoutQuote.shipping, checkoutQuote.displayCurrency)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-foreground">
                    <span>Total</span>
                    <span>{formatQuoteAmount(checkoutQuote.displayAmounts?.total ?? checkoutQuote.total, checkoutQuote.displayCurrency)} {checkoutQuote.displayCurrency || checkoutQuote.currency}</span>
                  </div>
                </div>
              </div>

              {checkoutQuote.deliveryFeeOnArrival && (
                <p className="mt-2 rounded-lg bg-accent/10 p-2 text-[10px] text-accent">
                  <MapPin className="mr-1 inline h-3 w-3" aria-hidden />
                  The delivery fee is not prepaid. The carrier collects the actual fee on arrival;
                  the estimate above is for planning only.
                </p>
              )}

              {checkoutQuote.serviceArea?.available === false && (
                <p className="mt-2 rounded-lg bg-accent/10 p-2 text-[10px] text-accent">
                  <MapPin className="mr-1 inline h-3 w-3" aria-hidden />
                  {checkoutQuote.serviceArea.note}
                </p>
              )}

              {checkoutQuote.rateNote && (
                <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
                  {checkoutQuote.rateNote} Payment is settled in {checkoutQuote.currency}.
                </p>
              )}

              <div className="mt-2 grid gap-2 text-[10px]">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-muted-foreground">Delivery method</span>
                  <select
                    value={checkoutForm.deliveryType}
                    onChange={(e) => {
                      const next = e.target.value;
                      updateCheckoutForm("deliveryType", next);
                      void requestCheckoutQuote({ deliveryType: next });
                    }}
                    disabled={checkoutLoading}
                    className="h-8 rounded-lg border border-input bg-background px-2"
                  >
                    <option value="shipping">Delivery</option>
                    <option value="pickup">Pickup</option>
                  </select>
                </label>
                {checkoutForm.deliveryType === "shipping" && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-muted-foreground">Delivery provider</span>
                      <select
                        value={checkoutForm.deliveryCompanyId}
                        onChange={(e) => {
                          const next = e.target.value;
                          updateCheckoutForm("deliveryCompanyId", next);
                          const company = deliveryCompanies.find((c) => c.id === next);
                          if (company?.county && !checkoutForm.county) {
                            updateCheckoutForm("county", company.county);
                          }
                          void requestCheckoutQuote({
                            deliveryCompanyId: next,
                            county: checkoutForm.county || company?.county || "",
                          });
                        }}
                        disabled={checkoutLoading}
                        className="h-8 rounded-lg border border-input bg-background px-2"
                      >
                        <option value="">Delivery fee on arrival</option>
                        {deliveryCompanies.map((company) => (
                          <option key={company.id} value={company.id}>
                            {company.name} {company.county ? `(${company.county})` : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-muted-foreground">Delivery speed</span>
                      <select
                        value={checkoutForm.deliverySpeed}
                        onChange={(e) => {
                          const next = e.target.value;
                          updateCheckoutForm("deliverySpeed", next);
                          void requestCheckoutQuote({ deliverySpeed: next });
                        }}
                        disabled={checkoutLoading}
                        className="h-8 rounded-lg border border-input bg-background px-2"
                      >
                        <option value="standard">Standard</option>
                        <option value="express">Express</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={checkoutForm.county}
                        onChange={(e) => updateCheckoutForm("county", e.target.value)}
                        onBlur={() => void requestCheckoutQuote({ county: checkoutForm.county, city: checkoutForm.city })}
                        placeholder="County"
                        className="h-8 rounded-lg border border-input bg-background px-2"
                      />
                      <input
                        value={checkoutForm.city}
                        onChange={(e) => updateCheckoutForm("city", e.target.value)}
                        onBlur={() => void requestCheckoutQuote({ county: checkoutForm.county, city: checkoutForm.city })}
                        placeholder="City"
                        className="h-8 rounded-lg border border-input bg-background px-2"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-[10px]"
                      disabled={checkoutLoading}
                      onClick={() =>
                        void requestCheckoutQuote({
                          county: checkoutForm.county,
                          city: checkoutForm.city,
                        })
                      }
                    >
                      {checkoutLoading ? "Updating quote…" : "Update quote with this destination"}
                    </Button>
                  </>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={checkoutForm.firstName}
                    onChange={(e) => updateCheckoutForm("firstName", e.target.value)}
                    placeholder="First name"
                    className="h-8 rounded-lg border border-input bg-background px-2"
                  />
                  <input
                    value={checkoutForm.lastName}
                    onChange={(e) => updateCheckoutForm("lastName", e.target.value)}
                    placeholder="Last name"
                    className="h-8 rounded-lg border border-input bg-background px-2"
                  />
                </div>
                <input
                  value={checkoutForm.phone}
                  onChange={(e) => updateCheckoutForm("phone", e.target.value)}
                  placeholder="Phone number"
                  className="h-8 rounded-lg border border-input bg-background px-2"
                />
                {checkoutForm.deliveryType === "shipping" && (
                  <input
                    value={checkoutForm.address}
                    onChange={(e) => updateCheckoutForm("address", e.target.value)}
                    placeholder="Delivery address"
                    className="h-8 rounded-lg border border-input bg-background px-2"
                  />
                )}
                {!checkoutQuote.customerId && (
                  <div className="col-span-2 rounded-lg border border-accent/30 bg-accent/10 p-2 text-[10px]">
                    <p className="font-semibold text-accent">Sign in required</p>
                    <p className="mt-0.5 text-muted-foreground">
                      You need an account to check out and receive a payment receipt. Your cart and
                      this quote are saved.
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <Link
                        href="/login?role=customer&callbackUrl=%2Fcheckout"
                        className="font-semibold text-primary underline underline-offset-2"
                      >
                        Sign in or create an account
                      </Link>
                      <button
                        type="button"
                        onClick={() => requestCheckoutQuote()}
                        disabled={checkoutLoading}
                        className="font-medium text-muted-foreground underline underline-offset-2 disabled:opacity-60"
                      >
                        I signed in — refresh quote
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2">
                <p className="mb-1 text-[10px] font-semibold text-muted-foreground">Payment method</p>
                <div className="flex flex-wrap gap-1.5">
                  {(checkoutQuote.eligiblePayments || []).filter((p) => p.available !== false).map((method) => (
                    <label
                      key={method.id}
                      className={cn(
                        "cursor-pointer rounded-full border px-2 py-1 text-[10px]",
                        checkoutForm.paymentMethod === method.id
                          ? "border-primary bg-primary/10 text-primary font-semibold"
                          : "border-border text-muted-foreground"
                      )}
                    >
                      <input
                        type="radio"
                        name="chat-payment-method"
                        className="sr-only"
                        checked={checkoutForm.paymentMethod === method.id}
                        onChange={() => updateCheckoutForm("paymentMethod", method.id)}
                      />
                      {method.displayName}
                    </label>
                  ))}
                </div>
              </div>

              <label className="mt-2 flex items-start gap-2 rounded-lg bg-background/70 p-2 text-[10px]">
                <input
                  type="checkbox"
                  checked={checkoutApproved}
                  onChange={(e) => setCheckoutApproved(e.target.checked)}
                  className="mt-0.5 h-3 w-3 accent-primary"
                />
                <span>
                  <Check className="mr-1 inline h-3 w-3" aria-hidden />
                  I approve this exact itemized quote, destination, and payment method.
                </span>
              </label>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Payment PINs and one-time codes are only entered in the secure provider page.
              </p>
              {checkoutError && <p className="mt-2 text-[10px] text-accent">{checkoutError}</p>}
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  className="flex-1 bg-primary text-primary-foreground text-[10px]"
                  disabled={
                    checkoutLoading ||
                    !checkoutQuote.customerId ||
                    !checkoutApproved ||
                    !checkoutForm.firstName.trim() ||
                    !checkoutForm.lastName.trim() ||
                    !checkoutForm.phone.trim()
                  }
                  onClick={confirmChatCheckout}
                >
                  {checkoutLoading ? "Placing order…" : "Place order"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-[10px]"
                  onClick={() => {
                    setCheckoutQuote(null);
                    setCheckoutError("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {checkoutResult && (
            <div className="mr-auto max-w-[92%] rounded-2xl border border-primary/15 bg-primary/5 p-3 text-foreground">
              <p className="text-xs font-semibold">Order created</p>
              <p className="mt-1 text-[11px]">
                Code <span className="font-bold text-primary">{checkoutResult.code}</span> · Total ${Number(checkoutResult.total).toFixed(2)}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">{checkoutResult.note}</p>
              {checkoutResult.paymentProvider === "winlib" &&
                !checkoutResult.clientSecret &&
                !checkoutResult.paid && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" /> Preparing secure card payment…
                  </p>
                )}
              {checkoutResult.paid && (
                <p className="mt-1 text-[10px] font-medium text-primary">Payment received.</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-[10px]"
                  onClick={trackChatOrder}
                >
                  Track order
                </Button>
                {checkoutResult.invoiceUrl && (
                  <Link
                    href={checkoutResult.invoiceUrl}
                    className="rounded-full border border-primary/20 px-2 py-1 text-[10px] text-primary"
                  >
                    Invoice
                  </Link>
                )}
                {checkoutResult.trackingUrl && (
                  <Link
                    href={checkoutResult.trackingUrl}
                    className="rounded-full border border-primary/20 px-2 py-1 text-[10px] text-primary"
                  >
                    Receipt and tracking
                  </Link>
                )}
              </div>
              {checkoutResult.clientSecret && (
                <div className="mt-3 rounded-lg bg-background/70 p-2">
                  <StripeChatPayment
                    clientSecret={checkoutResult.clientSecret}
                    publishableKey={checkoutResult.publishableKey}
                    provider={checkoutResult.paymentProvider}
                    orderCode={checkoutResult.code}
                    onPaid={trackChatOrder}
                  />
                </div>
              )}
              {checkoutResult.approvalUrl && (
                <a
                  href={checkoutResult.approvalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center justify-center gap-1 rounded-lg bg-accent px-2 py-2 text-[10px] font-semibold text-accent-foreground"
                >
                  Continue to secure PayPal checkout <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              )}
              {checkoutResult.mobileMoney?.paymentLink && (
                <a
                  href={checkoutResult.mobileMoney.paymentLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center justify-center gap-1 rounded-lg bg-accent px-2 py-2 text-[10px] font-semibold text-accent-foreground"
                >
                  Continue to secure payment <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              )}
              {checkoutResult.mobileMoney?.instructions && (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {checkoutResult.mobileMoney.instructions}
                </p>
              )}
            </div>
          )}

          {imageSearchResults.length > 0 && (
            <div className="mr-auto rounded-2xl bg-muted text-foreground p-3 max-w-[92%]">
              <p className="mb-1 text-xs font-semibold text-accent">
                Image search results
              </p>
              {imageSearchGroups.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Detected photo groups">
                  {imageSearchGroups.map((group) => (
                    <span
                      key={group.id}
                      className="rounded-full border border-primary/20 bg-background px-2 py-0.5 text-[9px] font-medium text-primary"
                    >
                      {group.label} · photos {group.imageIndexes.join(", ")}
                    </span>
                  ))}
                </div>
              )}
              {imageSearchNote && (
                <p className="mb-2 text-[10px] leading-snug text-muted-foreground">
                  {imageSearchNote}
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {imageSearchResults.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col gap-1.5 rounded-xl border bg-card p-2 shadow-sm"
                  >
                    <div className="relative aspect-square bg-muted overflow-hidden rounded-lg">
                      {r.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(r.image)}
                          alt={r.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-primary/10 text-primary text-xs font-semibold">
                          {r.name.slice(0, 1)}
                        </div>
                      )}
                      {!r.available && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-lg">
                          <span className="text-xs font-bold text-white">Sold out</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-semibold line-clamp-2">{r.name}</p>
                      <p className="text-[10px] text-muted-foreground leading-tight">
                        {r.seller || "Market Junction seller"}
                        {r.brand ? ` · ${r.brand}` : ""}
                        {r.category ? ` · ${r.category}` : ""}
                      </p>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-sm font-bold">{r.available ? `$${r.price.toFixed(2)}` : "—"}</span>
                        <span className="text-[10px] text-muted-foreground">{r.currency}</span>
                        <span
                          className={cn(
                            "text-[10px] font-semibold rounded px-1.5 py-0.5 leading-none",
                            r.matchLabel === "Exact match"
                              ? "bg-green-50/60 text-green-700 border border-green-200/60"
                              : r.matchLabel === "Looks similar"
                                ? "bg-amber-50/70 text-amber-700 border border-amber-200/60"
                                : r.matchLabel === "Sold out"
                                  ? "bg-red-50/60 text-red-700 border border-red-200/60"
                                  : "bg-primary/5 text-primary border border-primary/20"
                          )}
                        >
                          {r.matchLabel}
                        </span>
                        {r.groupId && imageSearchGroups.length > 1 ? (
                          <span className="text-[9px] text-muted-foreground">
                            {imageSearchGroups.find((g) => g.id === r.groupId)?.label || r.groupId}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                        {r.matchNote}
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        {!r.available ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled
                            className="flex-1 text-[10px] px-2 py-1.5 text-muted-foreground border-border/50"
                          >
                            Sold out
                          </Button>
                        ) : r.requiresConfirmation || r.hasVariants ? (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="flex-1 text-[10px] px-2 py-1.5"
                          >
                            <Link
                              href={r.url}
                              aria-label={`Review ${r.name} options before adding`}
                              onClick={() => setOpen(false)}
                            >
                              Review options
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => addResultToCart(r)}
                            className="flex-1 bg-primary text-primary-foreground text-[10px] px-2 py-1.5"
                          >
                            <ShoppingCart className="h-3 w-3 mr-1" aria-hidden /> Add
                          </Button>
                        )}
                        <Link
                          href={r.url}
                          className="flex-1 text-[10px] text-primary underline-offset-2 hover:underline px-2 py-1.5 text-center"
                          onClick={() => setOpen(false)}
                        >
                          View
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {imageSearchResults.some((r) => !r.available) && (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  Marked items are sold out — view the listing for in-stock alternatives.
                </p>
              )}
            </div>
          )}
          {imageSearchResults.length === 0 && imageSearchNote && (
            <div className="mr-auto max-w-[92%] rounded-2xl bg-muted px-3 py-2 text-[11px] text-muted-foreground">
              <p className="font-semibold text-foreground">No confirmed matches yet.</p>
              <p className="mt-1">{imageSearchNote}</p>
              <p className="mt-1">
                Try a clearer photo, add the brand or model, or remove a constraint such as size.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[10px]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Try another photo
                </Button>
                <Button asChild size="sm" variant="outline" className="h-7 text-[10px]">
                  <Link href="/products" onClick={() => setOpen(false)}>
                    Browse products
                  </Link>
                </Button>
              </div>
            </div>
          )}
          {loading && (
            <div className="mr-auto flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-xs">Thinking…</span>
            </div>
          )}
          {imageSearchLoading && (
            <div className="mr-auto flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-xs">Searching images…</span>
            </div>
          )}
        </div>

        {/* Image upload area */}
        {images.length > 0 && (
          <div className="border-t p-2 space-y-2">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Attached photos
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
              {images.map((img) => (
                <div
                  key={img.id}
                  className="relative flex-shrink-0 w-16 h-16 rounded-lg border bg-muted overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    className="absolute -right-1 -top-1 rounded-full bg-black/60 p-1"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="h-3 w-3 text-white" aria-hidden />
                  </button>
                </div>
              ))}
              <label
                className="flex-shrink-0 w-10 h-10 rounded-lg border border-dashed border-primary/40 bg-primary/5 flex items-center justify-center cursor-pointer hover:bg-primary/10 hover:border-primary/30 transition"
                aria-label="Take product photos with the camera"
              >
                <Camera className="h-4 w-4 text-primary" aria-hidden />
                <input
                  ref={cameraInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  capture="environment"
                  aria-label="Take product photos with the camera"
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    files.forEach(addImage);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            {images.length > 1 && (
              <div className="space-y-1 rounded-lg bg-muted/50 p-2">
                <p className="text-[10px] font-semibold text-muted-foreground">Photo groups</p>
                {images.map((img, index) => (
                  <div key={img.id} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-[10px] text-muted-foreground">Photo {index + 1}</span>
                    {index === 0 ? (
                      <span className="text-[10px] text-primary">Main item</span>
                    ) : (
                      <select
                        value={img.groupId}
                        onChange={(event) => updateImageGroup(img.id, event.target.value)}
                        className="h-7 flex-1 rounded-lg border border-input bg-background px-2 text-[10px]"
                        aria-label={`Group for photo ${index + 1}`}
                      >
                        <option value={images[0].groupId}>Same item as photo 1 (another angle)</option>
                        <option value={`item-${index + 1}`}>Separate item</option>
                      </select>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={imageInstructions}
                onChange={(e) => setImageInstructions(e.target.value)}
                placeholder="e.g. these shoes in black, size 42, under US$35"
                className="flex-1 h-8 rounded-lg border border-input bg-background px-2 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Button
                size="sm"
                onClick={searchByImages}
                disabled={imageSearchLoading}
                className="h-8 px-3 text-[11px]"
              >
                Search
              </Button>
            </div>
          </div>
        )}

        {documentPanelOpen && (
          <div className="border-t p-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Private document
              </p>
              <button
                type="button"
                onClick={() => setDocumentPanelOpen(false)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close document attachment"
              >
                <X className="h-3 w-3" aria-hidden />
              </button>
            </div>
            <label className="flex flex-col gap-1 text-[10px]">
              <span className="font-semibold text-muted-foreground">What is this?</span>
              <select
                value={documentPurpose}
                onChange={(event) => setDocumentPurpose(event.target.value)}
                className="h-8 rounded-lg border border-input bg-background px-2"
              >
                <option value="receipt">Receipt</option>
                <option value="invoice">Invoice</option>
                <option value="order_screenshot">Order screenshot</option>
                <option value="refund_evidence">Refund evidence</option>
                <option value="general">Other document</option>
              </select>
            </label>
            {documentPurpose !== "general" && (
              <label className="flex flex-col gap-1 text-[10px]">
                <span className="font-semibold text-muted-foreground">Order code</span>
                <input
                  value={documentOrderCode}
                  onChange={(event) => setDocumentOrderCode(event.target.value)}
                  placeholder="ORD-…"
                  className="h-8 rounded-lg border border-input bg-background px-2"
                />
              </label>
            )}
            <p className="text-[10px] leading-snug text-muted-foreground">
              Only attachments for your own orders are accepted. Never photograph payment PINs,
              OTPs, or verification codes. Attachments cannot authorize payments or refunds.
            </p>
            <input
              ref={documentInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.csv,application/pdf,text/plain,text/csv"
              aria-label="Choose a document or order proof"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                void uploadDocument(file);
                event.target.value = "";
              }}
            />
            <Button
              type="button"
              size="sm"
              className="w-full bg-primary text-primary-foreground text-[11px]"
              disabled={documentUploading}
              onClick={() => documentInputRef.current?.click()}
            >
              {documentUploading ? (
                <><Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden /> Saving…</>
              ) : (
                <><FileText className="mr-1 h-3 w-3" aria-hidden /> Choose document</>
              )}
            </Button>
          </div>
        )}

        {!messages.some((m) => m.role === "user") && imageSearchResults.length === 0 && (
          <div className="flex flex-wrap gap-1.5 border-t px-3 py-2">
            {quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                className="rounded-full border border-primary/20 bg-background px-2.5 py-1 text-xs text-foreground transition hover:bg-primary/5"
                onClick={() => (q === "Checkout my cart" ? requestCheckoutQuote() : sendMessage(q))}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (voiceState === "preview") return;
            if (input.trim()) sendMessage(input);
            if (images.length > 0) searchByImages();
            setInput("");
          }}
        >
          <div className="relative flex-1">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about orders, products, help… (or attach a photo)"
              aria-label="Message the shopping assistant"
              className="h-10 flex-1 text-sm pr-12"
              disabled={loading}
              maxLength={2000}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <label
                className="cursor-pointer text-primary hover:text-primary/80"
                aria-label="Attach photo"
              >
                <ImageIcon className="h-4 w-4" aria-hidden />
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  aria-label="Choose photos from this device"
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    files.forEach(addImage);
                    e.target.value = "";
                  }}
                />
              </label>
              <label
                className="cursor-pointer text-primary hover:text-primary/80"
                aria-label="Take a photo with the camera"
              >
                <Camera className="h-4 w-4" aria-hidden />
                <input
                  ref={cameraInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  capture="environment"
                  aria-label="Take product photos with the camera"
                  className="sr-only"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    files.forEach(addImage);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => setDocumentPanelOpen((value) => !value)}
                className={cn(
                  "cursor-pointer rounded-full p-1",
                  documentPanelOpen
                    ? "bg-primary/10 text-primary"
                    : "text-primary hover:text-primary/80 hover:bg-primary/5"
                )}
                aria-label="Attach document or receipt"
                aria-expanded={documentPanelOpen}
              >
                <FileText className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={voiceState === "idle" ? startVoiceRecording : cancelVoiceRecording}
                disabled={loading || voiceState === "preview"}
                className={cn(
                  "cursor-pointer rounded-full p-1",
                  voiceState === "idle"
                    ? "text-primary hover:text-primary/80 bg-primary/5"
                    : "text-accent hover:text-accent/90 bg-accent/10"
                )}
                aria-label={voiceState === "idle" ? "Record voice message" : "Cancel recording"}
              >
                {voiceState === "idle" ? (
                  <Mic className="h-4 w-4" aria-hidden />
                ) : (
                  <MicOff className="h-4 w-4" aria-hidden />
                )}
              </button>
            </div>
          </div>
          <Button
            type="submit"
            size="icon"
            disabled={loading || imageSearchLoading || voiceTranscribing || voiceState !== "idle" || (!input.trim() && images.length === 0)}
            aria-label="Send"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </>
  );
}
