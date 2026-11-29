import React, { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';
import { useApp } from './AppContext';
import {
  fetchUserNotificationsFromFirestore,
  markUserNotificationReadInFirestore,
  deleteUserNotificationFromFirestore,
  clearAllUserNotificationsFromFirestore
} from '../services/dataService';
import { UserNotificationDoc } from '../types';

export type NotificationKind = 'deadline' | 'status' | 'info' | 'grievance' | 'verification';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  timestamp: string;
  link: string;
  unread: boolean;
  urgency: 'warning' | 'success' | 'danger' | 'pending' | 'info';
  source: 'firestore' | 'local';
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  dismissNotification: (id: string) => void;
  clearAllNotifications: () => void;
  refreshNotifications: () => Promise<void>;
}

const READ_STORAGE_KEY = 'yogya_read_notifications_v1';
const DISMISSED_STORAGE_KEY = 'yogya_dismissed_notifications_v1';

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

function formatFirestoreTimestamp(ts: any): string {
  if (!ts) return new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  if (typeof ts?.toDate === 'function') {
    return ts.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  if (typeof ts === 'string') return ts;
  return 'Recent';
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, scholarships, bookmarks, userDoc } = useApp();
  const [firestoreNotifs, setFirestoreNotifs] = useState<UserNotificationDoc[]>([]);

  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(readIds));
    } catch {
      // Ignore storage errors
    }
  }, [readIds]);

  useEffect(() => {
    try {
      localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(dismissedIds));
    } catch {
      // Ignore storage errors
    }
  }, [dismissedIds]);

  const refreshNotifications = useCallback(async () => {
    if (!user?.id) {
      setFirestoreNotifs([]);
      return;
    }
    const items = await fetchUserNotificationsFromFirestore(user.id);
    setFirestoreNotifs(items);
  }, [user?.id]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  const notifications = useMemo<AppNotification[]>(() => {
    if (!isAuthenticated || !user) return [];

    const items: AppNotification[] = [];
    const now = Date.now();

    const deadlineAlertsEnabled = user?.deadlineAlerts !== false;

    // 1. Persisted staff replies / verification updates / admin alerts from Firestore
    firestoreNotifs.forEach((docItem) => {
      if (!deadlineAlertsEnabled && docItem.kind === 'deadline') return;
      const id = `fs-${docItem.id}`;
      if (dismissedIds.includes(id)) return;
      items.push({
        id,
        kind: docItem.kind || 'info',
        title: docItem.title,
        body: docItem.body,
        timestamp: formatFirestoreTimestamp(docItem.createdAt),
        link: docItem.link || '/notifications',
        unread: !docItem.read && !readIds.includes(id),
        urgency: docItem.urgency || 'info',
        source: 'firestore'
      });
    });

    // 2. Live deadline alerts strictly for schemes saved/tracked by the student closing within 14 days
    if (deadlineAlertsEnabled) {
      Object.keys(bookmarks).forEach((schId) => {
        const s = scholarships.find((item) => item.id === schId);
        if (!s || !s.deadline || s.status === 'CLOSED' || s.status === 'DISCONTINUED') return;
        const t = new Date(s.deadline).getTime();
        if (Number.isNaN(t)) return;
        const daysLeft = Math.ceil((t - now) / (1000 * 60 * 60 * 24));
        if (daysLeft >= 0 && daysLeft <= 14) {
          const id = `deadline-${s.id}`;
          if (dismissedIds.includes(id)) return;
          items.push({
            id,
            kind: 'deadline',
            title:
              daysLeft <= 1
                ? `${s.name} closes today`
                : `${s.name} closes in ${daysLeft} days`,
            body: `Submit your saved application before ${s.deadline} on the official ${s.provider} portal.`,
            timestamp: s.deadline,
            link: `/scholarships/${s.id}`,
            unread: !readIds.includes(id),
            urgency: daysLeft <= 7 ? 'warning' : 'info',
            source: 'local'
          });
        }
      });
    }

    // 3. Status updates strictly from student's real tracked bookmarks
    Object.entries(bookmarks).forEach(([schId, bm]) => {
      const s = scholarships.find((item) => item.id === schId);
      if (!s) return;
      if (bm.status === 'awarded') {
        const id = `status-awarded-${schId}`;
        if (!dismissedIds.includes(id)) {
          items.push({
            id,
            kind: 'status',
            title: `Approved: ${s.name}`,
            body: 'Your tracked application is marked as Approved / Awarded. Check PFMS / bank updates.',
            timestamp: bm.appliedDate || bm.savedAt,
            link: `/scholarships/${schId}`,
            unread: !readIds.includes(id),
            urgency: 'success',
            source: 'local'
          });
        }
      } else if (bm.status === 'applied' || bm.status === 'in_progress') {
        const id = `status-review-${schId}`;
        if (!dismissedIds.includes(id)) {
          items.push({
            id,
            kind: 'status',
            title: `In review: ${s.name}`,
            body: 'Keep your Bonafide certificate and income certificate ready for institute verification.',
            timestamp: bm.appliedDate || bm.savedAt,
            link: `/scholarships/${schId}`,
            unread: !readIds.includes(id),
            urgency: 'pending',
            source: 'local'
          });
        }
      } else if (bm.status === 'rejected') {
        const id = `status-rejected-${schId}`;
        if (!dismissedIds.includes(id)) {
          items.push({
            id,
            kind: 'status',
            title: `Action needed: ${s.name}`,
            body: 'Marked as Rejected / Not successful. Review missing documents before the next cycle.',
            timestamp: bm.savedAt,
            link: `/documents`,
            unread: !readIds.includes(id),
            urgency: 'danger',
            source: 'local'
          });
        }
      }
    });

    return items.slice(0, 25);
  }, [isAuthenticated, user, firestoreNotifs, scholarships, bookmarks, userDoc, readIds, dismissedIds]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const markAsRead = useCallback(
    (id: string) => {
      setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (id.startsWith('fs-') && user?.id) {
        const rawId = id.slice(3);
        setFirestoreNotifs((prev) => prev.map((n) => (n.id === rawId ? { ...n, read: true } : n)));
        markUserNotificationReadInFirestore(user.id, rawId);
      }
    },
    [user?.id]
  );

  const markAllAsRead = useCallback(() => {
    setReadIds((prev) => Array.from(new Set([...prev, ...notifications.map((n) => n.id)])));
    if (user?.id) {
      firestoreNotifs.forEach((n) => {
        if (!n.read) {
          markUserNotificationReadInFirestore(user.id, n.id);
        }
      });
      setFirestoreNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }, [notifications, firestoreNotifs, user?.id]);

  const dismissNotification = useCallback(
    (id: string) => {
      setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (id.startsWith('fs-') && user?.id) {
        const rawId = id.slice(3);
        setFirestoreNotifs((prev) => prev.filter((n) => n.id !== rawId));
        deleteUserNotificationFromFirestore(user.id, rawId);
      }
    },
    [user?.id]
  );

  const clearAllNotifications = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    setDismissedIds((prev) => Array.from(new Set([...prev, ...allIds])));
    if (user?.id && firestoreNotifs.length > 0) {
      const fsIds = firestoreNotifs.map((n) => n.id);
      setFirestoreNotifs([]);
      clearAllUserNotificationsFromFirestore(user.id, fsIds);
    }
  }, [notifications, firestoreNotifs, user?.id]);

  const contextValue = useMemo(
    () => ({
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
      dismissNotification,
      clearAllNotifications,
      refreshNotifications
    }),
    [
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
      dismissNotification,
      clearAllNotifications,
      refreshNotifications
    ]
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
}
