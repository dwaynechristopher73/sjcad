import type { PrecisionProfileId } from '../precision/precision-profile.js';

/**
 * Valid namespace prefix: lowercase ASCII letter followed by lowercase letters,
 * digits, or hyphens (e.g. `leather`, `horology`, `assembly`, `cam`, `interchange`).
 */
const NAMESPACE_SEGMENT_PATTERN = /^[a-z][a-z0-9-]*$/;

/**
 * Valid local feature name within a namespace: ASCII letter followed by letters,
 * digits, hyphens, or underscores (e.g. `stitchLine`, `gear`, `instance`, `pocket-2d`).
 */
const FEATURE_NAME_SEGMENT_PATTERN = /^[a-z][a-zA-Z0-9_-]*$/;

/** Structured components of a validated `<namespace>.<name>` extension feature kind. */
export interface ParsedFeatureExtensionKind {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}

/** Validation diagnostic emitted by a feature extension's parameter validator. */
export interface FeatureExtensionValidationIssue {
  readonly path: string;
  readonly message: string;
  readonly severity?: 'error' | 'warning';
}

/** Validation outcome returned by a feature extension's `validateParams` hook. */
export interface FeatureExtensionValidationResult {
  readonly valid: boolean;
  readonly issues: readonly FeatureExtensionValidationIssue[];
}

/** Context passed into a domain feature extension's headless evaluator hook. */
export interface FeatureExtensionEvaluationContext<TKernel = unknown> {
  readonly precisionProfileId: PrecisionProfileId;
  readonly kernel?: TKernel;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Extensible descriptor enabling domain packages (`@sjcad/leather`, `@sjcad/horology`,
 * `@sjcad/assembly`, `@sjcad/cam`, `@sjcad/interchange`) to register namespaced
 * feature validators and evaluators without modifying core kernel switch tables.
 */
export interface FeatureExtensionDescriptor<
  TParams = unknown,
  TResult = unknown,
  TKernel = unknown,
> {
  /** Namespaced feature kind in `<namespace>.<name>` format (e.g. `leather.stitchLine`). */
  readonly kind: string;
  /** Optional explicit namespace; when provided it must match the `<namespace>` prefix of `kind`. */
  readonly namespace?: string;
  /** Human-readable display label for UI PropertyManagers and feature trees. */
  readonly displayName: string;
  /** Positive integer schema version for deterministic serialization & migration. */
  readonly version: number;
  /** Optional human-readable description of the feature extension. */
  readonly description?: string;
  /** Optional default precision profile preferred by this extension. */
  readonly defaultPrecisionProfile?: PrecisionProfileId;
  /** Optional parameter normalizer producing canonical immutable parameters. */
  readonly normalizeParams?: (raw: unknown) => TParams;
  /** Optional parameter validator reporting structured diagnostics. */
  readonly validateParams?: (params: TParams) => FeatureExtensionValidationResult;
  /** Optional deterministic parameter-signature builder for evaluation caching. */
  readonly getSignature?: (params: TParams) => string;
  /** Optional headless geometry/domain evaluator hook. */
  readonly evaluate?: (
    params: TParams,
    context: FeatureExtensionEvaluationContext<TKernel>,
  ) => TResult | Promise<TResult>;
}

/** Normalized descriptor stored inside a `FeatureExtensionRegistry` with resolved `namespace`. */
export interface RegisteredFeatureExtensionDescriptor<
  TParams = unknown,
  TResult = unknown,
  TKernel = unknown,
> extends FeatureExtensionDescriptor<TParams, TResult, TKernel> {
  readonly namespace: string;
}

export type FeatureExtensionRegistryErrorCode =
  | 'INVALID_KIND'
  | 'NAMESPACE_MISMATCH'
  | 'INVALID_DESCRIPTOR'
  | 'DUPLICATE_KIND';

/** Structured error thrown on invalid or conflicting feature extension registrations. */
export class FeatureExtensionRegistryError extends Error {
  readonly code: FeatureExtensionRegistryErrorCode;
  readonly kind?: string;

  constructor(code: FeatureExtensionRegistryErrorCode, message: string, kind?: string) {
    super(message);
    this.name = 'FeatureExtensionRegistryError';
    this.code = code;
    if (kind !== undefined) {
      this.kind = kind;
    }
  }
}

/** Validate a domain namespace identifier (e.g. `leather`, `horology`, `assembly`). */
export function isValidFeatureExtensionNamespace(namespace: string): boolean {
  return (
    typeof namespace === 'string' &&
    namespace.length > 0 &&
    !namespace.endsWith('-') &&
    !namespace.includes('--') &&
    NAMESPACE_SEGMENT_PATTERN.test(namespace)
  );
}

/**
 * Parse and validate a namespaced extension feature kind (`<namespace>.<name>`).
 * Throws `FeatureExtensionRegistryError` with code `'INVALID_KIND'` when malformed.
 */
export function parseFeatureExtensionKind(kind: string): ParsedFeatureExtensionKind {
  if (typeof kind !== 'string' || kind.length === 0) {
    throw new FeatureExtensionRegistryError(
      'INVALID_KIND',
      'Feature extension kind must be a non-empty "<namespace>.<name>" string.',
    );
  }

  const dotIndex = kind.indexOf('.');
  if (dotIndex <= 0 || dotIndex !== kind.lastIndexOf('.') || dotIndex === kind.length - 1) {
    throw new FeatureExtensionRegistryError(
      'INVALID_KIND',
      `Feature extension kind "${kind}" must contain exactly one "." separating "<namespace>.<name>".`,
      kind,
    );
  }

  const namespace = kind.slice(0, dotIndex);
  const name = kind.slice(dotIndex + 1);

  if (!isValidFeatureExtensionNamespace(namespace)) {
    throw new FeatureExtensionRegistryError(
      'INVALID_KIND',
      `Feature extension namespace "${namespace}" in "${kind}" must match lowercase kebab-case starting with a letter.`,
      kind,
    );
  }

  if (!FEATURE_NAME_SEGMENT_PATTERN.test(name)) {
    throw new FeatureExtensionRegistryError(
      'INVALID_KIND',
      `Feature extension name "${name}" in "${kind}" must start with a lowercase letter and contain only [a-zA-Z0-9_-].`,
      kind,
    );
  }

  return Object.freeze({ kind, namespace, name });
}

/** Runtime predicate checking whether a string is a valid `<namespace>.<name>` feature kind. */
export function isValidFeatureExtensionKind(kind: string): boolean {
  try {
    parseFeatureExtensionKind(kind);
    return true;
  } catch {
    return false;
  }
}

function normalizeAndFreezeDescriptor<TParams, TResult, TKernel>(
  descriptor: FeatureExtensionDescriptor<TParams, TResult, TKernel>,
): RegisteredFeatureExtensionDescriptor<TParams, TResult, TKernel> {
  const parsed = parseFeatureExtensionKind(descriptor.kind);

  if (descriptor.namespace !== undefined && descriptor.namespace !== parsed.namespace) {
    throw new FeatureExtensionRegistryError(
      'NAMESPACE_MISMATCH',
      `Feature extension "${descriptor.kind}" declared namespace "${descriptor.namespace}", expected "${parsed.namespace}".`,
      descriptor.kind,
    );
  }

  if (typeof descriptor.displayName !== 'string' || descriptor.displayName.trim().length === 0) {
    throw new FeatureExtensionRegistryError(
      'INVALID_DESCRIPTOR',
      `Feature extension "${descriptor.kind}" requires a non-empty displayName.`,
      descriptor.kind,
    );
  }

  if (!Number.isInteger(descriptor.version) || descriptor.version < 1) {
    throw new FeatureExtensionRegistryError(
      'INVALID_DESCRIPTOR',
      `Feature extension "${descriptor.kind}" requires an integer version >= 1, received ${String(descriptor.version)}.`,
      descriptor.kind,
    );
  }

  const normalized: RegisteredFeatureExtensionDescriptor<TParams, TResult, TKernel> = {
    ...descriptor,
    kind: parsed.kind,
    namespace: parsed.namespace,
    displayName: descriptor.displayName.trim(),
  };

  return Object.freeze(normalized);
}

/**
 * Headless, immutable-friendly registry of namespaced domain feature extensions.
 *
 * Supports both in-place registration (`register` / `unregister`) and pure
 * copy-on-write transitions (`withRegistered` / `withUnregistered` / `clone`).
 */
export class FeatureExtensionRegistry {
  readonly #entries: Map<string, RegisteredFeatureExtensionDescriptor>;

  constructor(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    initialDescriptors?: Iterable<FeatureExtensionDescriptor<any, any, any>>,
  ) {
    this.#entries = new Map<string, RegisteredFeatureExtensionDescriptor>();
    if (initialDescriptors !== undefined) {
      for (const descriptor of initialDescriptors) {
        this.register(descriptor);
      }
    }
  }

  /** Number of currently registered extension feature kinds. */
  get size(): number {
    return this.#entries.size;
  }

  /**
   * Register a namespaced feature extension descriptor.
   * Rejects malformed kinds, namespace mismatches, invalid metadata, and duplicate kinds.
   */
  register<TParams = unknown, TResult = unknown, TKernel = unknown>(
    descriptor: FeatureExtensionDescriptor<TParams, TResult, TKernel>,
  ): this {
    const normalized = normalizeAndFreezeDescriptor(descriptor);
    if (this.#entries.has(normalized.kind)) {
      throw new FeatureExtensionRegistryError(
        'DUPLICATE_KIND',
        `Feature extension kind "${normalized.kind}" is already registered.`,
        normalized.kind,
      );
    }
    this.#entries.set(
      normalized.kind,
      normalized as unknown as RegisteredFeatureExtensionDescriptor,
    );
    return this;
  }

  /** Check whether an extension kind is currently registered. */
  has(kind: string): boolean {
    return this.#entries.has(kind);
  }

  /** Look up a registered extension descriptor by kind, returning `undefined` when absent. */
  lookup<TParams = unknown, TResult = unknown, TKernel = unknown>(
    kind: string,
  ): RegisteredFeatureExtensionDescriptor<TParams, TResult, TKernel> | undefined {
    return this.#entries.get(kind) as
      | RegisteredFeatureExtensionDescriptor<TParams, TResult, TKernel>
      | undefined;
  }

  /**
   * List registered extension descriptors in deterministic lexicographic order by `kind`.
   * Pass `namespace` to filter to a single domain namespace (e.g. `'leather'`).
   */
  list(namespace?: string): readonly RegisteredFeatureExtensionDescriptor[] {
    if (namespace !== undefined && !isValidFeatureExtensionNamespace(namespace)) {
      throw new FeatureExtensionRegistryError(
        'INVALID_KIND',
        `Invalid feature extension namespace filter "${namespace}".`,
      );
    }

    const items: RegisteredFeatureExtensionDescriptor[] = [];
    for (const descriptor of this.#entries.values()) {
      if (namespace === undefined || descriptor.namespace === namespace) {
        items.push(descriptor);
      }
    }

    items.sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
    return Object.freeze(items);
  }

  /** Remove a registered extension kind. Returns `true` if removed, `false` if not present. */
  unregister(kind: string): boolean {
    return this.#entries.delete(kind);
  }

  /** Create an independent shallow clone of this registry. */
  clone(): FeatureExtensionRegistry {
    const copy = new FeatureExtensionRegistry();
    for (const [kind, descriptor] of this.#entries.entries()) {
      copy.#entries.set(kind, descriptor);
    }
    return copy;
  }

  /** Immutable-style registration returning a new registry instance without mutating `this`. */
  withRegistered<TParams = unknown, TResult = unknown, TKernel = unknown>(
    descriptor: FeatureExtensionDescriptor<TParams, TResult, TKernel>,
  ): FeatureExtensionRegistry {
    const next = this.clone();
    next.register(descriptor);
    return next;
  }

  /** Immutable-style removal returning a new registry instance without mutating `this`. */
  withUnregistered(kind: string): FeatureExtensionRegistry {
    const next = this.clone();
    next.unregister(kind);
    return next;
  }
}

/** Factory helper for creating a `FeatureExtensionRegistry`. */
export function createFeatureExtensionRegistry(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialDescriptors?: Iterable<FeatureExtensionDescriptor<any, any, any>>,
): FeatureExtensionRegistry {
  return new FeatureExtensionRegistry(initialDescriptors);
}
