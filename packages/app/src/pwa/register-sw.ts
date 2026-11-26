export interface ServiceWorkerContainerLike {
  register(scriptURL: string, options?: RegistrationOptions): Promise<ServiceWorkerRegistration>;
}

export interface RegisterServiceWorkerOptions {
  readonly isProd?: boolean | undefined;
  readonly serviceWorker?: ServiceWorkerContainerLike | undefined;
  readonly swUrl?: string | undefined;
  readonly scope?: string | undefined;
}

function detectProdMode(): boolean {
  try {
    return Boolean((import.meta as ImportMeta & { readonly env?: { readonly PROD?: boolean } }).env?.PROD);
  } catch {
    return false;
  }
}

function resolveDefaultServiceWorker(): ServiceWorkerContainerLike | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }
  return 'serviceWorker' in navigator ? navigator.serviceWorker : undefined;
}

/**
 * Register the production SJ Cad precaching Service Worker (`/sw.js`) cleanly.
 * Skips registration in dev or unsupported runtimes and never rejects or throws.
 */
export async function registerServiceWorker(
  options: RegisterServiceWorkerOptions = {},
): Promise<ServiceWorkerRegistration | null> {
  const isProd = options.isProd ?? detectProdMode();
  if (!isProd) {
    return null;
  }

  const container =
    'serviceWorker' in options ? options.serviceWorker : resolveDefaultServiceWorker();
  if (container === undefined || typeof container.register !== 'function') {
    return null;
  }

  const swUrl = options.swUrl ?? '/sw.js';
  const scope = options.scope ?? '/';

  try {
    return await container.register(swUrl, { scope });
  } catch {
    return null;
  }
}
