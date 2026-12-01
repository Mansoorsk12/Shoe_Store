import { useCallback, useEffect, useState } from 'react';
import { notificationApi } from '../services/api';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Custom hook managing Web Push API browser permission, Service Worker registration,
 * and subscription persistence in MongoDB.
 */
export function usePushNotifications(user) {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [permission, setPermission] = useState(
    supported ? Notification.permission : 'unsupported'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supported || !user) {
      setIsSubscribed(false);
      return;
    }

    let cancelled = false;
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (!cancelled) {
          setIsSubscribed(Boolean(sub));
          setPermission(Notification.permission);
        }
      })
      .catch(() => {
        // Ignore if service worker blocked in restricted context
      });

    return () => {
      cancelled = true;
    };
  }, [supported, user]);

  const enablePush = useCallback(async () => {
    if (!supported) {
      setError('Browser push notifications are not supported on this device.');
      return false;
    }
    setBusy(true);
    setError('');
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        setError('Notification permission was declined. Enable notifications in browser settings.');
        return false;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const { publicKey } = await notificationApi.getVapidPublicKey();
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      await notificationApi.subscribePush(subscription.toJSON());
      setIsSubscribed(true);
      return true;
    } catch (err) {
      setError(err.message || 'Unable to enable push notifications.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [supported]);

  const disablePush = useCallback(async () => {
    if (!supported) return;
    setBusy(true);
    setError('');
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      const endpoint = sub?.endpoint || '';
      if (sub) {
        await sub.unsubscribe();
      }
      await notificationApi.unsubscribePush(endpoint);
      setIsSubscribed(false);
    } catch (err) {
      setError(err.message || 'Failed to disable push notifications.');
    } finally {
      setBusy(false);
    }
  }, [supported]);

  return {
    supported,
    permission,
    isSubscribed,
    busy,
    error,
    enablePush,
    disablePush,
  };
}
