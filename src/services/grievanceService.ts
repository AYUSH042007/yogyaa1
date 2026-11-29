import {
  doc,
  getDoc,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { cleanIndianPhoneNumber, isValidIndianPhoneNumber } from './dataService';
import { GrievanceStatusDoc } from '../types';

const RATE_LIMIT_KEY = 'yogya_grievance_last_submit_v1';
const CLIENT_COOLDOWN_MS = 60 * 1000;

export function generateTicketId(date: Date = new Date()): string {
  const year = date.getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const randomValues = new Uint32Array(6);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(randomValues);
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[randomValues[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `YG-${year}-${suffix}`;
}

export async function hashEmailSha256(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const encoded = new TextEncoder().encode(normalized);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hex string if SubtleCrypto unavailable in non-secure context
  let h1 = 0x811c9dc5;
  for (let i = 0; i < encoded.length; i++) {
    h1 ^= encoded[i];
    h1 = Math.imul(h1, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}_${normalized.length}`;
}

export interface SubmitGrievanceInput {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export interface SubmitGrievanceResult {
  success: boolean;
  ticketId?: string;
  error?: string;
}

export async function submitGrievance(input: SubmitGrievanceInput): Promise<SubmitGrievanceResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = cleanIndianPhoneNumber(input.phone);
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (name.length < 2 || name.length > 100) {
    return { success: false, error: 'Please enter your full name (2 to 100 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { success: false, error: 'Please enter a valid email address.' };
  }
  const phoneCheck = isValidIndianPhoneNumber(phone);
  if (!phoneCheck.valid) {
    return { success: false, error: phoneCheck.error || 'Please enter a valid 10-digit Indian phone number.' };
  }
  if (subject.length < 3 || subject.length > 160) {
    return { success: false, error: 'Please enter a subject (3 to 160 characters).' };
  }
  if (message.length < 10 || message.length > 2000) {
    return { success: false, error: 'Please describe your issue in at least 10 characters (max 2000).' };
  }

  try {
    const rawLast = localStorage.getItem(RATE_LIMIT_KEY);
    if (rawLast) {
      const parsed = JSON.parse(rawLast) as { email?: string; ts?: number };
      if (parsed.email === email && parsed.ts && Date.now() - parsed.ts < CLIENT_COOLDOWN_MS) {
        const waitSec = Math.ceil((CLIENT_COOLDOWN_MS - (Date.now() - parsed.ts)) / 1000);
        return {
          success: false,
          error: `Please wait ${waitSec}s before submitting another grievance with this email.`
        };
      }
    }
  } catch {
    // Ignore storage errors
  }

  try {
    const emailHash = await hashEmailSha256(email);
    const ticketId = generateTicketId();
    const uid = auth.currentUser?.uid || null;

    const batch = writeBatch(db);
    batch.set(doc(db, 'grievances', ticketId), {
      ticketId,
      name,
      email,
      emailHash,
      phone,
      subject,
      message,
      status: 'Open',
      replies: [],
      uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    batch.set(doc(db, 'grievanceStatus', ticketId), {
      ticketId,
      emailHash,
      status: 'Open',
      subject,
      latestReply: '',
      latestReplyAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    batch.set(doc(db, 'grievanceRateLimits', emailHash), {
      lastSubmittedAt: serverTimestamp()
    });

    await batch.commit();

    try {
      localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify({ email, ts: Date.now() }));
    } catch {
      // Ignore storage errors
    }

    return { success: true, ticketId };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code === 'permission-denied') {
      return {
        success: false,
        error: 'Rate limit active or validation rejected. Please wait 60 seconds and check all fields.'
      };
    }
    return {
      success: false,
      error: err?.message || 'Could not submit your grievance. Please try again.'
    };
  }
}

export interface TrackGrievanceResult {
  found: boolean;
  record?: GrievanceStatusDoc;
  error?: string;
}

export async function trackGrievance(ticketId: string, email: string): Promise<TrackGrievanceResult> {
  const normalizedId = ticketId.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  if (!/^YG-\d{4}-[A-Z0-9]{6}$/.test(normalizedId)) {
    return {
      found: false,
      error: 'Ticket ID must follow the format YG-YYYY-XXXXXX (e.g., YG-2026-A7K9M2).'
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return {
      found: false,
      error: 'Please enter the email address you used while submitting the ticket.'
    };
  }

  try {
    const snap = await getDoc(doc(db, 'grievanceStatus', normalizedId));
    if (!snap.exists()) {
      return {
        found: false,
        error: 'No grievance ticket found with that Ticket ID.'
      };
    }
    const data = snap.data() as GrievanceStatusDoc;
    const expectedHash = await hashEmailSha256(normalizedEmail);
    if (data.emailHash !== expectedHash) {
      return {
        found: false,
        error: 'Ticket ID and email address do not match.'
      };
    }
    return {
      found: true,
      record: {
        ...data,
        ticketId: snap.id
      }
    };
  } catch (err: any) {
    return {
      found: false,
      error: err?.message || 'Unable to check ticket status right now.'
    };
  }
}
