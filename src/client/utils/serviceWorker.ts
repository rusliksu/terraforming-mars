export async function registerServiceWorker(): Promise<void> {
  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    console.log('registered the service worker', registration);
  } catch (err) {
    console.warn('Failed to register the service worker', err);
  }
}
