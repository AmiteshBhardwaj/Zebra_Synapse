import { useEffect, useRef, useState, useCallback } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Loader2,
  MonitorUp,
  MonitorOff,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  ShieldCheck,
  Radio,
  Clock,
  Sparkles,
  Info,
  RefreshCw,
} from "lucide-react";
import { getSupabase } from "../../../lib/supabase";
import { safeLocalStorage } from "../../../lib/safeStorage";
import { toast } from "sonner";

interface VideoCallProps {
  consultationId: string;
  role: "DOCTOR" | "PATIENT";
  onLeave: (durationSec?: number) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    // Fast public Google & Cloudflare STUN servers
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
    { urls: ["stun:stun.cloudflare.com:3478"] },
    { urls: ["stun:global.stun.twilio.com:3478"] },
    // Free OpenRelay TURN servers for cross-network NAT traversal (UDP, TCP & TLS Port 443)
    {
      urls: [
        "turn:openrelay.metered.ca:80",
        "turn:openrelay.metered.ca:443",
        "turn:openrelay.metered.ca:443?transport=tcp",
      ],
      username: "openrelay",
      credential: "openrelay",
    },
    {
      urls: "turns:openrelay.metered.ca:443?transport=tcp",
      username: "openrelay",
      credential: "openrelay",
    },
  ],
  iceCandidatePoolSize: 10,
};

// Generates an animated high-fidelity canvas video stream + silent audio track
// Used when the physical camera is locked by another window/tab or unavailable
function createSimulatedStream(role: "DOCTOR" | "PATIENT"): { stream: MediaStream; cleanup: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  let animId: number;
  let frame = 0;

  const draw = () => {
    if (!ctx) return;
    frame++;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    if (role === "DOCTOR") {
      grad.addColorStop(0, "#0b0f19");
      grad.addColorStop(0.5, "#181e36");
      grad.addColorStop(1, "#272262");
    } else {
      grad.addColorStop(0, "#06130d");
      grad.addColorStop(0.5, "#0b291b");
      grad.addColorStop(1, "#12422b");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid dots pattern
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    for (let x = 20; x < canvas.width; x += 30) {
      for (let y = 20; y < canvas.height; y += 30) {
        ctx.beginPath();
        ctx.arc(x, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pulsing outer aura ring
    const pulse = (Math.sin(frame * 0.05) + 1) * 0.5;
    const radius = 64 + pulse * 12;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2 - 25, radius + 20, 0, Math.PI * 2);
    ctx.fillStyle =
      role === "DOCTOR"
        ? `rgba(99, 102, 241, ${0.12 + pulse * 0.15})`
        : `rgba(16, 185, 129, ${0.12 + pulse * 0.15})`;
    ctx.fill();

    // Inner avatar circle
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2 - 25, radius, 0, Math.PI * 2);
    ctx.fillStyle = role === "DOCTOR" ? "#3E36B0" : "#15803d";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = role === "DOCTOR" ? "#A8DEF7" : "#86efac";
    ctx.stroke();

    // User Avatar Initials
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(role === "DOCTOR" ? "DR" : "PT", canvas.width / 2, canvas.height / 2 - 25);

    // Feed Title
    ctx.font = "bold 17px sans-serif";
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(
      role === "DOCTOR" ? "Dr. Amelia Hart (Virtual Video Feed)" : "Patient Feed (Active Teleconsult)",
      canvas.width / 2,
      canvas.height / 2 + 75
    );

    // Status subtitle
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Encrypted P2P HD Telehealth Stream", canvas.width / 2, canvas.height / 2 + 98);

    // Waveform simulation bars at bottom
    const barCount = 18;
    const barWidth = 6;
    const barGap = 6;
    const startX = (canvas.width - barCount * (barWidth + barGap)) / 2;
    for (let i = 0; i < barCount; i++) {
      const h = 8 + Math.sin(frame * 0.08 + i * 0.45) * 14 + Math.random() * 6;
      ctx.fillStyle = role === "DOCTOR" ? "#60a5fa" : "#4ade80";
      ctx.fillRect(startX + i * (barWidth + barGap), canvas.height - 35 - h, barWidth, h);
    }

    animId = requestAnimationFrame(draw);
  };

  draw();

  const videoStream = canvas.captureStream(30);

  // Generate silent audio track so WebRTC audio channel is always valid
  let audioContext: AudioContext | null = null;
  let audioTracks: MediaStreamTrack[] = [];
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
      const dest = audioContext.createMediaStreamDestination();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      gain.gain.value = 0; // complete silence
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      audioTracks = dest.stream.getAudioTracks();
    }
  } catch (err) {
    console.warn("AudioContext fallback error:", err);
  }

  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioTracks,
  ]);

  return {
    stream: combinedStream,
    cleanup: () => {
      cancelAnimationFrame(animId);
      if (audioContext) {
        audioContext.close().catch(() => {});
      }
      combinedStream.getTracks().forEach((t) => t.stop());
    },
  };
}

export default function VideoCall({ consultationId, role, onLeave }: VideoCallProps) {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [usingSimulatedCamera, setUsingSimulatedCamera] = useState(false);
  const [hardwareBadge, setHardwareBadge] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "reconnecting" | "disconnected"
  >("connecting");
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [connectingElapsedSec, setConnectingElapsedSec] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const simulatedStreamCleanupRef = useRef<(() => void) | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);

  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const supabaseChannelRef = useRef<any>(null);
  const isSupabaseSubscribedRef = useRef(false);
  const pendingSupabaseSignalsRef = useRef<any[]>([]);
  const iceCandidatesQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const peerIdRef = useRef<string>(
    `${role}-${Math.random().toString(36).substring(2, 9)}-${Date.now().toString().slice(-4)}`
  );

  const isPolite = role === "PATIENT"; // Patient is polite peer; Doctor is impolite peer (caller)
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const isSettingRemoteAnswerPendingRef = useRef(false);
  const seqRef = useRef(0);
  const seenMessagesRef = useRef<Set<string>>(new Set());
  const remoteMediaStreamRef = useRef<MediaStream>(new MediaStream());

  // Timer for connection waiting / negotiation phase
  useEffect(() => {
    if (connectionStatus === "connected") {
      setConnectingElapsedSec(0);
      return;
    }
    const interval = setInterval(() => {
      setConnectingElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [connectionStatus]);

  // Timer for active call duration
  useEffect(() => {
    if (connectionStatus !== "connected") {
      setCallDurationSec(0);
      return;
    }
    const interval = setInterval(() => {
      setCallDurationSec((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [connectionStatus]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleUnblockAutoplay = () => {
    const videoEl = remoteVideoRef.current;
    if (videoEl) {
      videoEl
        .play()
        .then(() => {
          setAutoplayBlocked(false);
        })
        .catch((err) => {
          console.warn("Autoplay unblock retry failed:", err);
        });
    }
  };

  // Bind remote stream to video element
  useEffect(() => {
    const videoEl = remoteVideoRef.current;
    if (videoEl && remoteStream) {
      if (videoEl.srcObject !== remoteStream) {
        videoEl.srcObject = remoteStream;
      }
      const p = videoEl.play();
      if (p !== undefined) {
        p.catch((err) => {
          if (err.name !== "AbortError") {
            console.warn("Remote autoplay waiting for user interaction:", err);
            if (err.name === "NotAllowedError") {
              setAutoplayBlocked(true);
            }
          }
        });
      }
    }
  }, [remoteStream]);

  // Bind local stream to PIP video element
  useEffect(() => {
    const videoEl = localVideoRef.current;
    if (videoEl && localStreamRef.current) {
      if (videoEl.srcObject !== localStreamRef.current) {
        videoEl.srcObject = localStreamRef.current;
      }
      const p = videoEl.play();
      if (p !== undefined) {
        p.catch((err) => {
          if (err.name !== "AbortError") {
            console.warn("Local play error:", err);
          }
        });
      }
    }
  }, [localStreamRef.current, usingSimulatedCamera]);

  // Multi-transport signal dispatcher with message deduplication ID and Supabase queueing
  const sendSignal = useCallback(
    (signal: { type: string; [key: string]: any }) => {
      seqRef.current += 1;
      const msgId = `${peerIdRef.current}_${Date.now()}_${seqRef.current}_${Math.random().toString(36).substring(2, 7)}`;
      const payload = {
        ...signal,
        msgId,
        senderPeerId: peerIdRef.current,
        senderRole: role,
        consultationId,
        timestamp: Date.now(),
      };

      // 1. BroadcastChannel (instant zero-latency cross-tab communication)
      try {
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage(payload);
        }
      } catch (err) {
        console.warn("BroadcastChannel send error:", err);
      }

      // 2. Supabase Realtime Broadcast (remote / cross-network communication)
      try {
        if (supabaseChannelRef.current && isSupabaseSubscribedRef.current) {
          void supabaseChannelRef.current.send({
            type: "broadcast",
            event: "webrtc-signal",
            payload,
          });
        } else if (supabaseChannelRef.current) {
          // Channel is still joining/subscribing; queue for delivery once SUBSCRIBED
          pendingSupabaseSignalsRef.current.push(payload);
          if (pendingSupabaseSignalsRef.current.length > 50) {
            pendingSupabaseSignalsRef.current.shift();
          }
        }
      } catch (err) {
        console.warn("Supabase signal send error:", err);
      }

      // 3. SafeStorage fallback for maximum cross-tab resilience
      try {
        safeLocalStorage.setItem(
          `zebra_rtc_sig_${consultationId}`,
          JSON.stringify({ ...payload, _nonce: Math.random() })
        );
      } catch {
        // ignore storage errors
      }
    },
    [consultationId, role]
  );

  // Initialize WebRTC & Multi-tier Media Streams
  useEffect(() => {
    let isMounted = true;

    async function initCall() {
      // Clear any previous call-ended flag for fresh session
      safeLocalStorage.removeItem(`zebra_call_ended_${consultationId}`);

      // 1. Adaptive Hardware Discovery for Desktop
      let stream: MediaStream | null = null;
      let videoTrack: MediaStreamTrack | null = null;
      let audioTrack: MediaStreamTrack | null = null;

      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        // Step 1A: Attempt full video + audio acquisition
        try {
          const fullStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
          videoTrack = fullStream.getVideoTracks()[0] ?? null;
          audioTrack = fullStream.getAudioTracks()[0] ?? null;
        } catch (fullErr: any) {
          console.warn("[VideoCall] Full device probe failed, checking individual media devices:", fullErr?.name || fullErr);

          // Step 1B: Attempt video-only (e.g. desktop tower with webcam but no mic)
          try {
            const vStream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
              audio: false,
            });
            videoTrack = vStream.getVideoTracks()[0] ?? null;
            if (videoTrack && isMounted) {
              setHardwareBadge("Camera only (Mic synthesized)");
            }
          } catch {
            // Camera not found or occupied
          }

          // Step 1C: Attempt audio-only (e.g. desktop tower with headset/mic but no webcam)
          try {
            const aStream = await navigator.mediaDevices.getUserMedia({
              video: false,
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            audioTrack = aStream.getAudioTracks()[0] ?? null;
            if (audioTrack && isMounted) {
              setHardwareBadge("Microphone only (Virtual avatar video)");
            }
          } catch {
            // Microphone not found or occupied
          }
        }
      }

      // Step 1D: If partial hardware was found, synthesize the missing stream channel
      if (videoTrack || audioTrack) {
        const sim = createSimulatedStream(role);
        simulatedStreamCleanupRef.current = sim.cleanup;

        const finalVideo = videoTrack || sim.stream.getVideoTracks()[0];
        const finalAudio = audioTrack || sim.stream.getAudioTracks()[0];

        stream = new MediaStream([finalVideo, finalAudio].filter(Boolean));
        if (!videoTrack && isMounted) {
          setUsingSimulatedCamera(true);
        }
      } else {
        // Step 1E: Completely unavailable (no physical devices or user denied permissions)
        console.warn("[VideoCall] No physical devices accessible. Engaging virtual avatar stream fallback.");
        const sim = createSimulatedStream(role);
        stream = sim.stream;
        simulatedStreamCleanupRef.current = sim.cleanup;
        if (isMounted) {
          setUsingSimulatedCamera(true);
          setHardwareBadge("Virtual Telehealth Feed");
        }
      }

      if (!isMounted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      // 2. Create RTCPeerConnection
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      // Add local audio and video tracks to PeerConnection
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      // Handle incoming remote media tracks (accumulate stably in remoteMediaStream)
      pc.ontrack = (event) => {
        console.log("[VideoCall] Received remote track:", event.track.kind);
        const remoteMS = remoteMediaStreamRef.current;
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!remoteMS.getTracks().some((t) => t.id === track.id)) {
              remoteMS.addTrack(track);
            }
          });
        } else if (event.track) {
          if (!remoteMS.getTracks().some((t) => t.id === event.track.id)) {
            remoteMS.addTrack(event.track);
          }
        }
        // Always instantiate a new MediaStream instance so React detects change and binds cleanly in Safari/Chrome
        const freshStream = new MediaStream(remoteMS.getTracks());
        setRemoteStream(freshStream);
        setConnectionStatus("connected");

        if (remoteVideoRef.current) {
          if (remoteVideoRef.current.srcObject !== freshStream) {
            remoteVideoRef.current.srcObject = freshStream;
          }
          remoteVideoRef.current.play().catch((playErr) => {
            if (playErr.name === "NotAllowedError") {
              setAutoplayBlocked(true);
            }
          });
        }
      };

      // Handle ICE Candidate generation with cross-browser safe serialization
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          const cand = event.candidate;
          const candidateData =
            typeof cand.toJSON === "function"
              ? cand.toJSON()
              : {
                  candidate: cand.candidate,
                  sdpMid: cand.sdpMid,
                  sdpMLineIndex: cand.sdpMLineIndex,
                  usernameFragment: cand.usernameFragment,
                };
          sendSignal({
            type: "ice-candidate",
            candidate: candidateData,
          });
        }
      };

      // Monitor connection state
      pc.oniceconnectionstatechange = () => {
        console.log("[VideoCall] ICE Connection State:", pc.iceConnectionState);
        if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
          setConnectionStatus("connected");
        } else if (pc.iceConnectionState === "disconnected") {
          setConnectionStatus("reconnecting");
        } else if (pc.iceConnectionState === "failed") {
          setConnectionStatus("reconnecting");
          // Attempt ICE restart
          void (async () => {
            try {
              makingOfferRef.current = true;
              const offer = await pc.createOffer({ iceRestart: true });
              await pc.setLocalDescription(offer);
              sendSignal({ type: "offer", sdp: pc.localDescription });
            } catch (e) {
              console.warn("[VideoCall] ICE restart failed:", e);
            } finally {
              makingOfferRef.current = false;
            }
          })();
        }
      };

      // Perfect Negotiation: onnegotiationneeded triggers local offer creation cleanly
      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current = true;
          console.log("[VideoCall] Negotiation needed: creating WebRTC offer...");
          const offer = await pc.createOffer();
          if (pc.signalingState !== "stable") return;
          await pc.setLocalDescription(offer);
          sendSignal({ type: "offer", sdp: pc.localDescription });
        } catch (err) {
          console.error("[VideoCall] Negotiation needed error:", err);
        } finally {
          makingOfferRef.current = false;
        }
      };

      // Flush buffered ICE candidates once remote description is set
      const flushIceCandidates = async () => {
        if (!pc.remoteDescription) return;
        while (iceCandidatesQueueRef.current.length > 0) {
          const candidate = iceCandidatesQueueRef.current.shift();
          if (candidate && (candidate.candidate || candidate.candidate === "")) {
            try {
              await pc.addIceCandidate(candidate);
            } catch (err) {
              console.warn("[VideoCall] Error adding queued ICE candidate:", err);
            }
          }
        }
      };

      // Signal Handler for incoming offers, answers, candidates, and presence with Perfect Negotiation
      const handleSignalMessage = async (msg: any) => {
        if (!msg || msg.senderPeerId === peerIdRef.current) return;
        if (msg.consultationId && msg.consultationId !== consultationId) return;

        // Deduplicate messages received across multiple transports (BroadcastChannel, Supabase, localStorage)
        if (msg.msgId) {
          if (seenMessagesRef.current.has(msg.msgId)) return;
          seenMessagesRef.current.add(msg.msgId);
          if (seenMessagesRef.current.size > 300) {
            const first = seenMessagesRef.current.values().next().value;
            if (first) seenMessagesRef.current.delete(first);
          }
        }

        try {
          if (msg.type === "peer-ready") {
            console.log("[VideoCall] Peer ready received from:", msg.senderRole);
            // Reply with ack
            sendSignal({ type: "peer-ready-ack" });

            // Impolite peer (Doctor) initiates or re-transmits offer when peer is ready
            if (!isPolite) {
              if (pc.signalingState === "have-local-offer" && pc.localDescription) {
                console.log("[VideoCall] Doctor re-transmitting pending local offer to newly joined patient...");
                sendSignal({ type: "offer", sdp: pc.localDescription });
              } else if (pc.signalingState === "stable") {
                try {
                  makingOfferRef.current = true;
                  console.log("[VideoCall] Doctor creating fresh offer after receiving peer-ready...");
                  const offer = await pc.createOffer();
                  await pc.setLocalDescription(offer);
                  sendSignal({ type: "offer", sdp: pc.localDescription });
                } catch (err) {
                  console.warn("[VideoCall] Failed to create offer on peer-ready:", err);
                } finally {
                  makingOfferRef.current = false;
                }
              }
            }
          } else if (msg.type === "peer-ready-ack") {
            console.log("[VideoCall] Peer ready ack received from:", msg.senderRole);
            // Impolite peer (Doctor) initiates or re-transmits offer if peer acknowledged readiness
            if (!isPolite) {
              if (pc.signalingState === "have-local-offer" && pc.localDescription) {
                console.log("[VideoCall] Doctor re-transmitting pending local offer on peer-ready-ack...");
                sendSignal({ type: "offer", sdp: pc.localDescription });
              } else if (pc.signalingState === "stable") {
                try {
                  makingOfferRef.current = true;
                  console.log("[VideoCall] Doctor creating offer after receiving peer-ready-ack...");
                  const offer = await pc.createOffer();
                  await pc.setLocalDescription(offer);
                  sendSignal({ type: "offer", sdp: pc.localDescription });
                } catch (err) {
                  console.warn("[VideoCall] Failed to create offer on peer-ready-ack:", err);
                } finally {
                  makingOfferRef.current = false;
                }
              }
            }
          } else if (msg.type === "offer" && msg.sdp) {
            console.log("[VideoCall] Received WebRTC Offer from:", msg.senderRole);
            const readyForOffer =
              !makingOfferRef.current &&
              (pc.signalingState === "stable" || isSettingRemoteAnswerPendingRef.current);
            const offerCollision = !readyForOffer;

            ignoreOfferRef.current = !isPolite && offerCollision;
            if (ignoreOfferRef.current) {
              console.log("[VideoCall] Glare collision: impolite peer ignoring incoming offer");
              return;
            }

            if (offerCollision) {
              console.log("[VideoCall] Glare collision: polite peer rolling back local description");
              await pc.setLocalDescription({ type: "rollback" });
            }

            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceCandidates();

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal({ type: "answer", sdp: pc.localDescription });
          } else if (msg.type === "answer" && msg.sdp) {
            console.log("[VideoCall] Received WebRTC Answer from:", msg.senderRole);
            if (pc.signalingState === "have-local-offer") {
              isSettingRemoteAnswerPendingRef.current = true;
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              isSettingRemoteAnswerPendingRef.current = false;
              await flushIceCandidates();
            } else {
              console.warn("[VideoCall] Ignoring answer received in unexpected state:", pc.signalingState);
            }
          } else if (msg.type === "ice-candidate" && msg.candidate) {
            try {
              const cand = msg.candidate;
              if (cand && (cand.candidate || cand.candidate === "")) {
                if (pc.remoteDescription && pc.remoteDescription.type) {
                  await pc.addIceCandidate(cand);
                } else {
                  iceCandidatesQueueRef.current.push(cand);
                }
              }
            } catch (err) {
              if (!ignoreOfferRef.current) {
                console.warn("[VideoCall] Failed to add ICE candidate:", err);
              }
            }
          } else if (msg.type === "peer-leave") {
            console.log("[VideoCall] Remote peer left the call.");
            remoteMediaStreamRef.current = new MediaStream();
            setRemoteStream(null);
            setConnectionStatus("disconnected");
            if (pcRef.current) pcRef.current.close();
            if (localStreamRef.current) {
              localStreamRef.current.getTracks().forEach((t) => t.stop());
            }
            if (simulatedStreamCleanupRef.current) {
              simulatedStreamCleanupRef.current();
            }
            toast.info(role === "DOCTOR" ? "The patient has concluded the call." : "The doctor has concluded the call.");
            onLeave(callDurationSec);
          }
        } catch (err) {
          console.error("[VideoCall] Error processing WebRTC signal message:", err);
        }
      };

      // 3. Setup BroadcastChannel for Instant Local Signaling
      let bc: BroadcastChannel | null = null;
      try {
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          bc = new BroadcastChannel(`zebra-teleconsult-rtc-${consultationId}`);
          broadcastChannelRef.current = bc;
          bc.onmessage = (event) => {
            void handleSignalMessage(event.data);
          };
        }
      } catch (err) {
        console.warn("[VideoCall] BroadcastChannel initialization error:", err);
      }

      // 4. Setup Supabase Realtime Broadcast Signaling
      const sb = getSupabase();
      let sbChannel: any = null;
      if (sb) {
        sbChannel = sb.channel(`zebra-teleconsult-rtc-${consultationId}`, {
          config: { broadcast: { self: false } },
        });
        supabaseChannelRef.current = sbChannel;

        sbChannel.on("broadcast", { event: "webrtc-signal" }, (event: any) => {
          void handleSignalMessage(event.payload);
        });

        sbChannel.subscribe((status: string) => {
          if (status === "SUBSCRIBED") {
            isSupabaseSubscribedRef.current = true;
            // Flush any signals queued while subscribing
            while (pendingSupabaseSignalsRef.current.length > 0) {
              const queued = pendingSupabaseSignalsRef.current.shift();
              if (queued && supabaseChannelRef.current) {
                void supabaseChannelRef.current.send({
                  type: "broadcast",
                  event: "webrtc-signal",
                  payload: queued,
                });
              }
            }
            // Announce presence once subscribed
            sendSignal({ type: "peer-ready" });
          }
        });
      }

      // 5. Setup LocalStorage Storage Listener for Fallback & Immediate Call Ending
      const handleStorageSignal = (e: StorageEvent) => {
        if (e.key === `zebra_call_ended_${consultationId}` && e.newValue) {
          try {
            const data = JSON.parse(e.newValue);
            if (data && data.endedBy !== role) {
              if (pcRef.current) pcRef.current.close();
              if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((t) => t.stop());
              }
              if (simulatedStreamCleanupRef.current) {
                simulatedStreamCleanupRef.current();
              }
              toast.info(role === "DOCTOR" ? "The patient has concluded the call." : "The doctor has concluded the call.");
              onLeave(callDurationSec);
              return;
            }
          } catch {
            // ignore
          }
        }
        if (e.key === `zebra_rtc_sig_${consultationId}` && e.newValue) {
          try {
            const data = JSON.parse(e.newValue);
            void handleSignalMessage(data);
          } catch {}
        }
      };
      window.addEventListener("storage", handleStorageSignal);

      // 6. Broadcast initial readiness signal immediately
      sendSignal({ type: "peer-ready" });

      // 7. Periodic ping to ensure connection if peer joins shortly after (stops once connected)
      const pingInterval = setInterval(() => {
        if (
          pc.iceConnectionState !== "connected" &&
          pc.iceConnectionState !== "completed" &&
          pc.connectionState !== "connected"
        ) {
          sendSignal({ type: "peer-ready" });
        }
      }, 3000);

      // Cleanup
      return () => {
        clearInterval(pingInterval);
        window.removeEventListener("storage", handleStorageSignal);
        isSupabaseSubscribedRef.current = false;
        pendingSupabaseSignalsRef.current = [];
        if (bc) bc.close();
        if (sbChannel && sb) void sb.removeChannel(sbChannel);
      };
    }

    let cleanupPromise: Promise<(() => void) | undefined> | undefined;
    cleanupPromise = initCall().then((cleanup) => cleanup);

    return () => {
      isMounted = false;
      sendSignal({ type: "peer-leave" });

      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
      }

      if (simulatedStreamCleanupRef.current) {
        simulatedStreamCleanupRef.current();
      }

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      if (pcRef.current) {
        pcRef.current.close();
      }

      remoteMediaStreamRef.current = new MediaStream();

      cleanupPromise?.then((cleanup) => {
        if (cleanup) cleanup();
      });
    };
  }, [consultationId, role, sendSignal, isPolite]);

  // Controls
  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      if (audioTracks.length > 0) {
        const nextState = !audioTracks[0].enabled;
        audioTracks.forEach((t) => (t.enabled = nextState));
        setIsMuted(!nextState);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        const nextState = !videoTracks[0].enabled;
        videoTracks.forEach((t) => (t.enabled = nextState));
        setIsVideoOff(!nextState);
      }
    }
  };

  const toggleSpeaker = () => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.muted = !remoteVideoRef.current.muted;
      setIsSpeakerMuted(remoteVideoRef.current.muted);
    }
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current || !localStreamRef.current) return;

    if (isScreenSharing) {
      // Stop Screen Share -> Revert to camera
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      const cameraTrack = localStreamRef.current.getVideoTracks()[0];
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
      if (sender && cameraTrack) {
        await sender.replaceTrack(cameraTrack);
      }
      setIsScreenSharing(false);
    } else {
      // Start Screen Share
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = displayStream.getVideoTracks()[0];
        screenTrackRef.current = screenTrack;

        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(screenTrack);
        }

        screenTrack.onended = () => {
          void toggleScreenShare();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.warn("Screen sharing cancelled or unavailable:", err);
      }
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleHangup = () => {
    try {
      safeLocalStorage.setItem(
        `zebra_call_ended_${consultationId}`,
        JSON.stringify({ endedBy: role, timestamp: Date.now() })
      );
    } catch {
      // ignore
    }
    sendSignal({ type: "peer-leave" });
    if (pcRef.current) pcRef.current.close();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (simulatedStreamCleanupRef.current) {
      simulatedStreamCleanupRef.current();
    }
    onLeave(callDurationSec);
  };

  const handleForceReconnect = async () => {
    const pc = pcRef.current;
    if (!pc) return;
    toast.info("Re-negotiating WebRTC peer-to-peer connection...");
    try {
      makingOfferRef.current = true;
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      sendSignal({ type: "offer", sdp: pc.localDescription });
      sendSignal({ type: "peer-ready" });
    } catch (err) {
      console.warn("[VideoCall] Re-negotiate error:", err);
    } finally {
      makingOfferRef.current = false;
    }
  };

  const controls = [
    { label: isMuted ? "Unmute microphone" : "Mute microphone", icon: isMuted ? MicOff : Mic, active: isMuted, onClick: toggleMute },
    { label: isVideoOff ? "Turn camera on" : "Turn camera off", icon: isVideoOff ? VideoOff : Video, active: isVideoOff, onClick: toggleVideo },
    { label: isScreenSharing ? "Stop sharing screen" : "Share screen", icon: isScreenSharing ? MonitorOff : MonitorUp, active: isScreenSharing, onClick: toggleScreenShare },
    { label: isSpeakerMuted ? "Unmute speaker" : "Mute speaker", icon: isSpeakerMuted ? VolumeX : Volume2, active: isSpeakerMuted, onClick: toggleSpeaker },
  ];
  const connected = connectionStatus === "connected";

  return (
    <div ref={containerRef} className={`relative flex w-full items-center justify-center overflow-hidden border border-[#d3e0fa] bg-[#e6efff] text-[#101c38] ${isFullscreen ? "h-dvh" : "h-[clamp(520px,72dvh,800px)] rounded-[20px]"}`}>
      {remoteStream ? (
        <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full bg-slate-900 object-contain" />
      ) : (
        <div className="flex max-w-md flex-col items-center px-5 pb-24 text-center" role="status">
          <div className="relative mb-5 flex size-16 items-center justify-center rounded-full bg-white text-[#2856eb] shadow-sm">
            <Video size={26} strokeWidth={1.7} />
            <div className="absolute -inset-2 rounded-full border border-[#2856eb]/20 motion-safe:animate-pulse" />
          </div>
          <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">
            {role === "DOCTOR" ? "Waiting for your patient" : "Connecting to your doctor"}
          </h3>
          <p className="mt-2 max-w-xs text-sm text-slate-600 leading-relaxed">
            {connectingElapsedSec >= 8 ? "Check that your browser has permission to use your camera and microphone." : "Your video will appear here when you’re both connected."}
          </p>
          {connectingElapsedSec >= 5 && (
            <button type="button" onClick={handleForceReconnect} className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-white text-[#2856eb] text-sm font-semibold cursor-pointer hover:bg-blue-50">
              <RefreshCw size={15} />Reconnect
            </button>
          )}
        </div>
      )}
      {autoplayBlocked && (
        <button type="button" onClick={handleUnblockAutoplay} className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-md text-white cursor-pointer p-4 text-center">
          <Volume2 size={32} className="mb-3" />Tap to start audio and video
        </button>
      )}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
        <div className="flex flex-col items-start gap-2">
          <div className="flex items-center gap-2 bg-white/95 px-3 py-2 rounded-full shadow-sm text-xs font-medium">
            <span className={`size-2 rounded-full ${connected ? "bg-emerald-500" : "bg-amber-500 motion-safe:animate-pulse"}`} />
            <span className="capitalize">{connectionStatus}</span>
            <span className="tabular-nums text-slate-600">{formatDuration(connected ? callDurationSec : connectingElapsedSec)}</span>
          </div>
          {(hardwareBadge || usingSimulatedCamera) && (
            <span className="text-xs font-medium px-3 py-1.5 border border-blue-100 bg-white/95 rounded-xl">
              {hardwareBadge || "Virtual camera"}
            </span>
          )}
        </div>
        <button type="button" onClick={toggleFullscreen} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          className="p-2.5 rounded-xl bg-white/95 shadow-sm hover:bg-white cursor-pointer">
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      </div>
      <div className={`absolute bottom-[84px] right-3 aspect-video w-[32%] rounded-xl overflow-hidden bg-slate-800 border border-white/70 shadow-lg ${remoteStream ? "max-w-52" : "max-w-40"}`}>
        <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${isVideoOff ? "hidden" : "block"}`} />
        {isVideoOff && <div className="grid h-full place-items-center text-white"><VideoOff size={19} /></div>}
        <div className="absolute bottom-1 left-1 px-2 py-0.5 rounded-md bg-slate-950/60 text-[11px] font-medium text-white">You</div>
      </div>
      <div className="absolute bottom-3 flex items-center gap-1.5 sm:gap-3 bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-lg">
        {controls.map(({ label, icon: Icon, active, onClick }) => (
          <button key={label} type="button" title={label} aria-pressed={active} onClick={onClick}
            className={`size-9 sm:size-11 rounded-xl grid place-items-center transition-colors cursor-pointer ${active ? "bg-[#2856eb] text-white" : "bg-slate-100 hover:bg-blue-100"}`}>
            <Icon size={18} />
          </button>
        ))}
        <button type="button" onClick={handleHangup} title="End teleconsultation"
          className="size-9 sm:size-11 rounded-xl grid place-items-center bg-rose-600 text-white hover:bg-rose-700 cursor-pointer transition-colors">
          <PhoneOff size={18} />
        </button>
      </div>
    </div>
  );
}
