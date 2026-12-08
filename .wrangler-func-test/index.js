var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../node_modules/jose/dist/browser/runtime/webcrypto.js
var webcrypto_default = crypto;
var isCryptoKey = /* @__PURE__ */ __name((key) => key instanceof CryptoKey, "isCryptoKey");

// ../node_modules/jose/dist/browser/lib/buffer_utils.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var MAX_INT32 = 2 ** 32;
function concat(...buffers) {
  const size = buffers.reduce((acc, { length }) => acc + length, 0);
  const buf = new Uint8Array(size);
  let i = 0;
  for (const buffer of buffers) {
    buf.set(buffer, i);
    i += buffer.length;
  }
  return buf;
}
__name(concat, "concat");

// ../node_modules/jose/dist/browser/runtime/base64url.js
var decodeBase64 = /* @__PURE__ */ __name((encoded) => {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}, "decodeBase64");
var decode = /* @__PURE__ */ __name((input) => {
  let encoded = input;
  if (encoded instanceof Uint8Array) {
    encoded = decoder.decode(encoded);
  }
  encoded = encoded.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  try {
    return decodeBase64(encoded);
  } catch {
    throw new TypeError("The input to be decoded is not correctly encoded.");
  }
}, "decode");

// ../node_modules/jose/dist/browser/util/errors.js
var JOSEError = class extends Error {
  static {
    __name(this, "JOSEError");
  }
  constructor(message2, options) {
    super(message2, options);
    this.code = "ERR_JOSE_GENERIC";
    this.name = this.constructor.name;
    Error.captureStackTrace?.(this, this.constructor);
  }
};
JOSEError.code = "ERR_JOSE_GENERIC";
var JWTClaimValidationFailed = class extends JOSEError {
  static {
    __name(this, "JWTClaimValidationFailed");
  }
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } });
    this.code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
    this.claim = claim;
    this.reason = reason;
    this.payload = payload;
  }
};
JWTClaimValidationFailed.code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
var JWTExpired = class extends JOSEError {
  static {
    __name(this, "JWTExpired");
  }
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } });
    this.code = "ERR_JWT_EXPIRED";
    this.claim = claim;
    this.reason = reason;
    this.payload = payload;
  }
};
JWTExpired.code = "ERR_JWT_EXPIRED";
var JOSEAlgNotAllowed = class extends JOSEError {
  static {
    __name(this, "JOSEAlgNotAllowed");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JOSE_ALG_NOT_ALLOWED";
  }
};
JOSEAlgNotAllowed.code = "ERR_JOSE_ALG_NOT_ALLOWED";
var JOSENotSupported = class extends JOSEError {
  static {
    __name(this, "JOSENotSupported");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JOSE_NOT_SUPPORTED";
  }
};
JOSENotSupported.code = "ERR_JOSE_NOT_SUPPORTED";
var JWEDecryptionFailed = class extends JOSEError {
  static {
    __name(this, "JWEDecryptionFailed");
  }
  constructor(message2 = "decryption operation failed", options) {
    super(message2, options);
    this.code = "ERR_JWE_DECRYPTION_FAILED";
  }
};
JWEDecryptionFailed.code = "ERR_JWE_DECRYPTION_FAILED";
var JWEInvalid = class extends JOSEError {
  static {
    __name(this, "JWEInvalid");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JWE_INVALID";
  }
};
JWEInvalid.code = "ERR_JWE_INVALID";
var JWSInvalid = class extends JOSEError {
  static {
    __name(this, "JWSInvalid");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JWS_INVALID";
  }
};
JWSInvalid.code = "ERR_JWS_INVALID";
var JWTInvalid = class extends JOSEError {
  static {
    __name(this, "JWTInvalid");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JWT_INVALID";
  }
};
JWTInvalid.code = "ERR_JWT_INVALID";
var JWKInvalid = class extends JOSEError {
  static {
    __name(this, "JWKInvalid");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JWK_INVALID";
  }
};
JWKInvalid.code = "ERR_JWK_INVALID";
var JWKSInvalid = class extends JOSEError {
  static {
    __name(this, "JWKSInvalid");
  }
  constructor() {
    super(...arguments);
    this.code = "ERR_JWKS_INVALID";
  }
};
JWKSInvalid.code = "ERR_JWKS_INVALID";
var JWKSNoMatchingKey = class extends JOSEError {
  static {
    __name(this, "JWKSNoMatchingKey");
  }
  constructor(message2 = "no applicable key found in the JSON Web Key Set", options) {
    super(message2, options);
    this.code = "ERR_JWKS_NO_MATCHING_KEY";
  }
};
JWKSNoMatchingKey.code = "ERR_JWKS_NO_MATCHING_KEY";
var JWKSMultipleMatchingKeys = class extends JOSEError {
  static {
    __name(this, "JWKSMultipleMatchingKeys");
  }
  constructor(message2 = "multiple matching keys found in the JSON Web Key Set", options) {
    super(message2, options);
    this.code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  }
};
JWKSMultipleMatchingKeys.code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
var JWKSTimeout = class extends JOSEError {
  static {
    __name(this, "JWKSTimeout");
  }
  constructor(message2 = "request timed out", options) {
    super(message2, options);
    this.code = "ERR_JWKS_TIMEOUT";
  }
};
JWKSTimeout.code = "ERR_JWKS_TIMEOUT";
var JWSSignatureVerificationFailed = class extends JOSEError {
  static {
    __name(this, "JWSSignatureVerificationFailed");
  }
  constructor(message2 = "signature verification failed", options) {
    super(message2, options);
    this.code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  }
};
JWSSignatureVerificationFailed.code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";

// ../node_modules/jose/dist/browser/lib/crypto_key.js
function unusable(name, prop = "algorithm.name") {
  return new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
}
__name(unusable, "unusable");
function isAlgorithm(algorithm, name) {
  return algorithm.name === name;
}
__name(isAlgorithm, "isAlgorithm");
function getHashLength(hash) {
  return parseInt(hash.name.slice(4), 10);
}
__name(getHashLength, "getHashLength");
function getNamedCurve(alg) {
  switch (alg) {
    case "ES256":
      return "P-256";
    case "ES384":
      return "P-384";
    case "ES512":
      return "P-521";
    default:
      throw new Error("unreachable");
  }
}
__name(getNamedCurve, "getNamedCurve");
function checkUsage(key, usages) {
  if (usages.length && !usages.some((expected) => key.usages.includes(expected))) {
    let msg = "CryptoKey does not support this operation, its usages must include ";
    if (usages.length > 2) {
      const last = usages.pop();
      msg += `one of ${usages.join(", ")}, or ${last}.`;
    } else if (usages.length === 2) {
      msg += `one of ${usages[0]} or ${usages[1]}.`;
    } else {
      msg += `${usages[0]}.`;
    }
    throw new TypeError(msg);
  }
}
__name(checkUsage, "checkUsage");
function checkSigCryptoKey(key, alg, ...usages) {
  switch (alg) {
    case "HS256":
    case "HS384":
    case "HS512": {
      if (!isAlgorithm(key.algorithm, "HMAC"))
        throw unusable("HMAC");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "RS256":
    case "RS384":
    case "RS512": {
      if (!isAlgorithm(key.algorithm, "RSASSA-PKCS1-v1_5"))
        throw unusable("RSASSA-PKCS1-v1_5");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "PS256":
    case "PS384":
    case "PS512": {
      if (!isAlgorithm(key.algorithm, "RSA-PSS"))
        throw unusable("RSA-PSS");
      const expected = parseInt(alg.slice(2), 10);
      const actual = getHashLength(key.algorithm.hash);
      if (actual !== expected)
        throw unusable(`SHA-${expected}`, "algorithm.hash");
      break;
    }
    case "EdDSA": {
      if (key.algorithm.name !== "Ed25519" && key.algorithm.name !== "Ed448") {
        throw unusable("Ed25519 or Ed448");
      }
      break;
    }
    case "Ed25519": {
      if (!isAlgorithm(key.algorithm, "Ed25519"))
        throw unusable("Ed25519");
      break;
    }
    case "ES256":
    case "ES384":
    case "ES512": {
      if (!isAlgorithm(key.algorithm, "ECDSA"))
        throw unusable("ECDSA");
      const expected = getNamedCurve(alg);
      const actual = key.algorithm.namedCurve;
      if (actual !== expected)
        throw unusable(expected, "algorithm.namedCurve");
      break;
    }
    default:
      throw new TypeError("CryptoKey does not support this operation");
  }
  checkUsage(key, usages);
}
__name(checkSigCryptoKey, "checkSigCryptoKey");

// ../node_modules/jose/dist/browser/lib/invalid_key_input.js
function message(msg, actual, ...types2) {
  types2 = types2.filter(Boolean);
  if (types2.length > 2) {
    const last = types2.pop();
    msg += `one of type ${types2.join(", ")}, or ${last}.`;
  } else if (types2.length === 2) {
    msg += `one of type ${types2[0]} or ${types2[1]}.`;
  } else {
    msg += `of type ${types2[0]}.`;
  }
  if (actual == null) {
    msg += ` Received ${actual}`;
  } else if (typeof actual === "function" && actual.name) {
    msg += ` Received function ${actual.name}`;
  } else if (typeof actual === "object" && actual != null) {
    if (actual.constructor?.name) {
      msg += ` Received an instance of ${actual.constructor.name}`;
    }
  }
  return msg;
}
__name(message, "message");
var invalid_key_input_default = /* @__PURE__ */ __name((actual, ...types2) => {
  return message("Key must be ", actual, ...types2);
}, "default");
function withAlg(alg, actual, ...types2) {
  return message(`Key for the ${alg} algorithm must be `, actual, ...types2);
}
__name(withAlg, "withAlg");

// ../node_modules/jose/dist/browser/runtime/is_key_like.js
var is_key_like_default = /* @__PURE__ */ __name((key) => {
  if (isCryptoKey(key)) {
    return true;
  }
  return key?.[Symbol.toStringTag] === "KeyObject";
}, "default");
var types = ["CryptoKey"];

// ../node_modules/jose/dist/browser/lib/is_disjoint.js
var isDisjoint = /* @__PURE__ */ __name((...headers) => {
  const sources = headers.filter(Boolean);
  if (sources.length === 0 || sources.length === 1) {
    return true;
  }
  let acc;
  for (const header of sources) {
    const parameters = Object.keys(header);
    if (!acc || acc.size === 0) {
      acc = new Set(parameters);
      continue;
    }
    for (const parameter of parameters) {
      if (acc.has(parameter)) {
        return false;
      }
      acc.add(parameter);
    }
  }
  return true;
}, "isDisjoint");
var is_disjoint_default = isDisjoint;

// ../node_modules/jose/dist/browser/lib/is_object.js
function isObjectLike(value) {
  return typeof value === "object" && value !== null;
}
__name(isObjectLike, "isObjectLike");
function isObject(input) {
  if (!isObjectLike(input) || Object.prototype.toString.call(input) !== "[object Object]") {
    return false;
  }
  if (Object.getPrototypeOf(input) === null) {
    return true;
  }
  let proto = input;
  while (Object.getPrototypeOf(proto) !== null) {
    proto = Object.getPrototypeOf(proto);
  }
  return Object.getPrototypeOf(input) === proto;
}
__name(isObject, "isObject");

// ../node_modules/jose/dist/browser/runtime/check_key_length.js
var check_key_length_default = /* @__PURE__ */ __name((alg, key) => {
  if (alg.startsWith("RS") || alg.startsWith("PS")) {
    const { modulusLength } = key.algorithm;
    if (typeof modulusLength !== "number" || modulusLength < 2048) {
      throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
    }
  }
}, "default");

// ../node_modules/jose/dist/browser/lib/is_jwk.js
function isJWK(key) {
  return isObject(key) && typeof key.kty === "string";
}
__name(isJWK, "isJWK");
function isPrivateJWK(key) {
  return key.kty !== "oct" && typeof key.d === "string";
}
__name(isPrivateJWK, "isPrivateJWK");
function isPublicJWK(key) {
  return key.kty !== "oct" && typeof key.d === "undefined";
}
__name(isPublicJWK, "isPublicJWK");
function isSecretJWK(key) {
  return isJWK(key) && key.kty === "oct" && typeof key.k === "string";
}
__name(isSecretJWK, "isSecretJWK");

// ../node_modules/jose/dist/browser/runtime/jwk_to_key.js
function subtleMapping(jwk) {
  let algorithm;
  let keyUsages;
  switch (jwk.kty) {
    case "RSA": {
      switch (jwk.alg) {
        case "PS256":
        case "PS384":
        case "PS512":
          algorithm = { name: "RSA-PSS", hash: `SHA-${jwk.alg.slice(-3)}` };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "RS256":
        case "RS384":
        case "RS512":
          algorithm = { name: "RSASSA-PKCS1-v1_5", hash: `SHA-${jwk.alg.slice(-3)}` };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "RSA-OAEP":
        case "RSA-OAEP-256":
        case "RSA-OAEP-384":
        case "RSA-OAEP-512":
          algorithm = {
            name: "RSA-OAEP",
            hash: `SHA-${parseInt(jwk.alg.slice(-3), 10) || 1}`
          };
          keyUsages = jwk.d ? ["decrypt", "unwrapKey"] : ["encrypt", "wrapKey"];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    case "EC": {
      switch (jwk.alg) {
        case "ES256":
          algorithm = { name: "ECDSA", namedCurve: "P-256" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ES384":
          algorithm = { name: "ECDSA", namedCurve: "P-384" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ES512":
          algorithm = { name: "ECDSA", namedCurve: "P-521" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ECDH-ES":
        case "ECDH-ES+A128KW":
        case "ECDH-ES+A192KW":
        case "ECDH-ES+A256KW":
          algorithm = { name: "ECDH", namedCurve: jwk.crv };
          keyUsages = jwk.d ? ["deriveBits"] : [];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    case "OKP": {
      switch (jwk.alg) {
        case "Ed25519":
          algorithm = { name: "Ed25519" };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "EdDSA":
          algorithm = { name: jwk.crv };
          keyUsages = jwk.d ? ["sign"] : ["verify"];
          break;
        case "ECDH-ES":
        case "ECDH-ES+A128KW":
        case "ECDH-ES+A192KW":
        case "ECDH-ES+A256KW":
          algorithm = { name: jwk.crv };
          keyUsages = jwk.d ? ["deriveBits"] : [];
          break;
        default:
          throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      }
      break;
    }
    default:
      throw new JOSENotSupported('Invalid or unsupported JWK "kty" (Key Type) Parameter value');
  }
  return { algorithm, keyUsages };
}
__name(subtleMapping, "subtleMapping");
var parse = /* @__PURE__ */ __name(async (jwk) => {
  if (!jwk.alg) {
    throw new TypeError('"alg" argument is required when "jwk.alg" is not present');
  }
  const { algorithm, keyUsages } = subtleMapping(jwk);
  const rest = [
    algorithm,
    jwk.ext ?? false,
    jwk.key_ops ?? keyUsages
  ];
  const keyData = { ...jwk };
  delete keyData.alg;
  delete keyData.use;
  return webcrypto_default.subtle.importKey("jwk", keyData, ...rest);
}, "parse");
var jwk_to_key_default = parse;

// ../node_modules/jose/dist/browser/runtime/normalize_key.js
var exportKeyValue = /* @__PURE__ */ __name((k) => decode(k), "exportKeyValue");
var privCache;
var pubCache;
var isKeyObject = /* @__PURE__ */ __name((key) => {
  return key?.[Symbol.toStringTag] === "KeyObject";
}, "isKeyObject");
var importAndCache = /* @__PURE__ */ __name(async (cache, key, jwk, alg, freeze = false) => {
  let cached = cache.get(key);
  if (cached?.[alg]) {
    return cached[alg];
  }
  const cryptoKey = await jwk_to_key_default({ ...jwk, alg });
  if (freeze)
    Object.freeze(key);
  if (!cached) {
    cache.set(key, { [alg]: cryptoKey });
  } else {
    cached[alg] = cryptoKey;
  }
  return cryptoKey;
}, "importAndCache");
var normalizePublicKey = /* @__PURE__ */ __name((key, alg) => {
  if (isKeyObject(key)) {
    let jwk = key.export({ format: "jwk" });
    delete jwk.d;
    delete jwk.dp;
    delete jwk.dq;
    delete jwk.p;
    delete jwk.q;
    delete jwk.qi;
    if (jwk.k) {
      return exportKeyValue(jwk.k);
    }
    pubCache || (pubCache = /* @__PURE__ */ new WeakMap());
    return importAndCache(pubCache, key, jwk, alg);
  }
  if (isJWK(key)) {
    if (key.k)
      return decode(key.k);
    pubCache || (pubCache = /* @__PURE__ */ new WeakMap());
    const cryptoKey = importAndCache(pubCache, key, key, alg, true);
    return cryptoKey;
  }
  return key;
}, "normalizePublicKey");
var normalizePrivateKey = /* @__PURE__ */ __name((key, alg) => {
  if (isKeyObject(key)) {
    let jwk = key.export({ format: "jwk" });
    if (jwk.k) {
      return exportKeyValue(jwk.k);
    }
    privCache || (privCache = /* @__PURE__ */ new WeakMap());
    return importAndCache(privCache, key, jwk, alg);
  }
  if (isJWK(key)) {
    if (key.k)
      return decode(key.k);
    privCache || (privCache = /* @__PURE__ */ new WeakMap());
    const cryptoKey = importAndCache(privCache, key, key, alg, true);
    return cryptoKey;
  }
  return key;
}, "normalizePrivateKey");
var normalize_key_default = { normalizePublicKey, normalizePrivateKey };

// ../node_modules/jose/dist/browser/key/import.js
async function importJWK(jwk, alg) {
  if (!isObject(jwk)) {
    throw new TypeError("JWK must be an object");
  }
  alg || (alg = jwk.alg);
  switch (jwk.kty) {
    case "oct":
      if (typeof jwk.k !== "string" || !jwk.k) {
        throw new TypeError('missing "k" (Key Value) Parameter value');
      }
      return decode(jwk.k);
    case "RSA":
      if ("oth" in jwk && jwk.oth !== void 0) {
        throw new JOSENotSupported('RSA JWK "oth" (Other Primes Info) Parameter value is not supported');
      }
    case "EC":
    case "OKP":
      return jwk_to_key_default({ ...jwk, alg });
    default:
      throw new JOSENotSupported('Unsupported "kty" (Key Type) Parameter value');
  }
}
__name(importJWK, "importJWK");

// ../node_modules/jose/dist/browser/lib/check_key_type.js
var tag = /* @__PURE__ */ __name((key) => key?.[Symbol.toStringTag], "tag");
var jwkMatchesOp = /* @__PURE__ */ __name((alg, key, usage) => {
  if (key.use !== void 0 && key.use !== "sig") {
    throw new TypeError("Invalid key for this operation, when present its use must be sig");
  }
  if (key.key_ops !== void 0 && key.key_ops.includes?.(usage) !== true) {
    throw new TypeError(`Invalid key for this operation, when present its key_ops must include ${usage}`);
  }
  if (key.alg !== void 0 && key.alg !== alg) {
    throw new TypeError(`Invalid key for this operation, when present its alg must be ${alg}`);
  }
  return true;
}, "jwkMatchesOp");
var symmetricTypeCheck = /* @__PURE__ */ __name((alg, key, usage, allowJwk) => {
  if (key instanceof Uint8Array)
    return;
  if (allowJwk && isJWK(key)) {
    if (isSecretJWK(key) && jwkMatchesOp(alg, key, usage))
      return;
    throw new TypeError(`JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present`);
  }
  if (!is_key_like_default(key)) {
    throw new TypeError(withAlg(alg, key, ...types, "Uint8Array", allowJwk ? "JSON Web Key" : null));
  }
  if (key.type !== "secret") {
    throw new TypeError(`${tag(key)} instances for symmetric algorithms must be of type "secret"`);
  }
}, "symmetricTypeCheck");
var asymmetricTypeCheck = /* @__PURE__ */ __name((alg, key, usage, allowJwk) => {
  if (allowJwk && isJWK(key)) {
    switch (usage) {
      case "sign":
        if (isPrivateJWK(key) && jwkMatchesOp(alg, key, usage))
          return;
        throw new TypeError(`JSON Web Key for this operation be a private JWK`);
      case "verify":
        if (isPublicJWK(key) && jwkMatchesOp(alg, key, usage))
          return;
        throw new TypeError(`JSON Web Key for this operation be a public JWK`);
    }
  }
  if (!is_key_like_default(key)) {
    throw new TypeError(withAlg(alg, key, ...types, allowJwk ? "JSON Web Key" : null));
  }
  if (key.type === "secret") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithms must not be of type "secret"`);
  }
  if (usage === "sign" && key.type === "public") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm signing must be of type "private"`);
  }
  if (usage === "decrypt" && key.type === "public") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm decryption must be of type "private"`);
  }
  if (key.algorithm && usage === "verify" && key.type === "private") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm verifying must be of type "public"`);
  }
  if (key.algorithm && usage === "encrypt" && key.type === "private") {
    throw new TypeError(`${tag(key)} instances for asymmetric algorithm encryption must be of type "public"`);
  }
}, "asymmetricTypeCheck");
function checkKeyType(allowJwk, alg, key, usage) {
  const symmetric = alg.startsWith("HS") || alg === "dir" || alg.startsWith("PBES2") || /^A\d{3}(?:GCM)?KW$/.test(alg);
  if (symmetric) {
    symmetricTypeCheck(alg, key, usage, allowJwk);
  } else {
    asymmetricTypeCheck(alg, key, usage, allowJwk);
  }
}
__name(checkKeyType, "checkKeyType");
var check_key_type_default = checkKeyType.bind(void 0, false);
var checkKeyTypeWithJwk = checkKeyType.bind(void 0, true);

// ../node_modules/jose/dist/browser/lib/validate_crit.js
function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
  if (joseHeader.crit !== void 0 && protectedHeader?.crit === void 0) {
    throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
  }
  if (!protectedHeader || protectedHeader.crit === void 0) {
    return /* @__PURE__ */ new Set();
  }
  if (!Array.isArray(protectedHeader.crit) || protectedHeader.crit.length === 0 || protectedHeader.crit.some((input) => typeof input !== "string" || input.length === 0)) {
    throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
  }
  let recognized;
  if (recognizedOption !== void 0) {
    recognized = new Map([...Object.entries(recognizedOption), ...recognizedDefault.entries()]);
  } else {
    recognized = recognizedDefault;
  }
  for (const parameter of protectedHeader.crit) {
    if (!recognized.has(parameter)) {
      throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
    }
    if (joseHeader[parameter] === void 0) {
      throw new Err(`Extension Header Parameter "${parameter}" is missing`);
    }
    if (recognized.get(parameter) && protectedHeader[parameter] === void 0) {
      throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
    }
  }
  return new Set(protectedHeader.crit);
}
__name(validateCrit, "validateCrit");
var validate_crit_default = validateCrit;

// ../node_modules/jose/dist/browser/lib/validate_algorithms.js
var validateAlgorithms = /* @__PURE__ */ __name((option, algorithms) => {
  if (algorithms !== void 0 && (!Array.isArray(algorithms) || algorithms.some((s) => typeof s !== "string"))) {
    throw new TypeError(`"${option}" option must be an array of strings`);
  }
  if (!algorithms) {
    return void 0;
  }
  return new Set(algorithms);
}, "validateAlgorithms");
var validate_algorithms_default = validateAlgorithms;

// ../node_modules/jose/dist/browser/runtime/subtle_dsa.js
function subtleDsa(alg, algorithm) {
  const hash = `SHA-${alg.slice(-3)}`;
  switch (alg) {
    case "HS256":
    case "HS384":
    case "HS512":
      return { hash, name: "HMAC" };
    case "PS256":
    case "PS384":
    case "PS512":
      return { hash, name: "RSA-PSS", saltLength: alg.slice(-3) >> 3 };
    case "RS256":
    case "RS384":
    case "RS512":
      return { hash, name: "RSASSA-PKCS1-v1_5" };
    case "ES256":
    case "ES384":
    case "ES512":
      return { hash, name: "ECDSA", namedCurve: algorithm.namedCurve };
    case "Ed25519":
      return { name: "Ed25519" };
    case "EdDSA":
      return { name: algorithm.name };
    default:
      throw new JOSENotSupported(`alg ${alg} is not supported either by JOSE or your javascript runtime`);
  }
}
__name(subtleDsa, "subtleDsa");

// ../node_modules/jose/dist/browser/runtime/get_sign_verify_key.js
async function getCryptoKey(alg, key, usage) {
  if (usage === "sign") {
    key = await normalize_key_default.normalizePrivateKey(key, alg);
  }
  if (usage === "verify") {
    key = await normalize_key_default.normalizePublicKey(key, alg);
  }
  if (isCryptoKey(key)) {
    checkSigCryptoKey(key, alg, usage);
    return key;
  }
  if (key instanceof Uint8Array) {
    if (!alg.startsWith("HS")) {
      throw new TypeError(invalid_key_input_default(key, ...types));
    }
    return webcrypto_default.subtle.importKey("raw", key, { hash: `SHA-${alg.slice(-3)}`, name: "HMAC" }, false, [usage]);
  }
  throw new TypeError(invalid_key_input_default(key, ...types, "Uint8Array", "JSON Web Key"));
}
__name(getCryptoKey, "getCryptoKey");

// ../node_modules/jose/dist/browser/runtime/verify.js
var verify = /* @__PURE__ */ __name(async (alg, key, signature, data) => {
  const cryptoKey = await getCryptoKey(alg, key, "verify");
  check_key_length_default(alg, cryptoKey);
  const algorithm = subtleDsa(alg, cryptoKey.algorithm);
  try {
    return await webcrypto_default.subtle.verify(algorithm, cryptoKey, signature, data);
  } catch {
    return false;
  }
}, "verify");
var verify_default = verify;

// ../node_modules/jose/dist/browser/jws/flattened/verify.js
async function flattenedVerify(jws, key, options) {
  if (!isObject(jws)) {
    throw new JWSInvalid("Flattened JWS must be an object");
  }
  if (jws.protected === void 0 && jws.header === void 0) {
    throw new JWSInvalid('Flattened JWS must have either of the "protected" or "header" members');
  }
  if (jws.protected !== void 0 && typeof jws.protected !== "string") {
    throw new JWSInvalid("JWS Protected Header incorrect type");
  }
  if (jws.payload === void 0) {
    throw new JWSInvalid("JWS Payload missing");
  }
  if (typeof jws.signature !== "string") {
    throw new JWSInvalid("JWS Signature missing or incorrect type");
  }
  if (jws.header !== void 0 && !isObject(jws.header)) {
    throw new JWSInvalid("JWS Unprotected Header incorrect type");
  }
  let parsedProt = {};
  if (jws.protected) {
    try {
      const protectedHeader = decode(jws.protected);
      parsedProt = JSON.parse(decoder.decode(protectedHeader));
    } catch {
      throw new JWSInvalid("JWS Protected Header is invalid");
    }
  }
  if (!is_disjoint_default(parsedProt, jws.header)) {
    throw new JWSInvalid("JWS Protected and JWS Unprotected Header Parameter names must be disjoint");
  }
  const joseHeader = {
    ...parsedProt,
    ...jws.header
  };
  const extensions = validate_crit_default(JWSInvalid, /* @__PURE__ */ new Map([["b64", true]]), options?.crit, parsedProt, joseHeader);
  let b642 = true;
  if (extensions.has("b64")) {
    b642 = parsedProt.b64;
    if (typeof b642 !== "boolean") {
      throw new JWSInvalid('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
    }
  }
  const { alg } = joseHeader;
  if (typeof alg !== "string" || !alg) {
    throw new JWSInvalid('JWS "alg" (Algorithm) Header Parameter missing or invalid');
  }
  const algorithms = options && validate_algorithms_default("algorithms", options.algorithms);
  if (algorithms && !algorithms.has(alg)) {
    throw new JOSEAlgNotAllowed('"alg" (Algorithm) Header Parameter value not allowed');
  }
  if (b642) {
    if (typeof jws.payload !== "string") {
      throw new JWSInvalid("JWS Payload must be a string");
    }
  } else if (typeof jws.payload !== "string" && !(jws.payload instanceof Uint8Array)) {
    throw new JWSInvalid("JWS Payload must be a string or an Uint8Array instance");
  }
  let resolvedKey = false;
  if (typeof key === "function") {
    key = await key(parsedProt, jws);
    resolvedKey = true;
    checkKeyTypeWithJwk(alg, key, "verify");
    if (isJWK(key)) {
      key = await importJWK(key, alg);
    }
  } else {
    checkKeyTypeWithJwk(alg, key, "verify");
  }
  const data = concat(encoder.encode(jws.protected ?? ""), encoder.encode("."), typeof jws.payload === "string" ? encoder.encode(jws.payload) : jws.payload);
  let signature;
  try {
    signature = decode(jws.signature);
  } catch {
    throw new JWSInvalid("Failed to base64url decode the signature");
  }
  const verified = await verify_default(alg, key, signature, data);
  if (!verified) {
    throw new JWSSignatureVerificationFailed();
  }
  let payload;
  if (b642) {
    try {
      payload = decode(jws.payload);
    } catch {
      throw new JWSInvalid("Failed to base64url decode the payload");
    }
  } else if (typeof jws.payload === "string") {
    payload = encoder.encode(jws.payload);
  } else {
    payload = jws.payload;
  }
  const result = { payload };
  if (jws.protected !== void 0) {
    result.protectedHeader = parsedProt;
  }
  if (jws.header !== void 0) {
    result.unprotectedHeader = jws.header;
  }
  if (resolvedKey) {
    return { ...result, key };
  }
  return result;
}
__name(flattenedVerify, "flattenedVerify");

// ../node_modules/jose/dist/browser/jws/compact/verify.js
async function compactVerify(jws, key, options) {
  if (jws instanceof Uint8Array) {
    jws = decoder.decode(jws);
  }
  if (typeof jws !== "string") {
    throw new JWSInvalid("Compact JWS must be a string or Uint8Array");
  }
  const { 0: protectedHeader, 1: payload, 2: signature, length } = jws.split(".");
  if (length !== 3) {
    throw new JWSInvalid("Invalid Compact JWS");
  }
  const verified = await flattenedVerify({ payload, protected: protectedHeader, signature }, key, options);
  const result = { payload: verified.payload, protectedHeader: verified.protectedHeader };
  if (typeof key === "function") {
    return { ...result, key: verified.key };
  }
  return result;
}
__name(compactVerify, "compactVerify");

// ../node_modules/jose/dist/browser/lib/epoch.js
var epoch_default = /* @__PURE__ */ __name((date) => Math.floor(date.getTime() / 1e3), "default");

// ../node_modules/jose/dist/browser/lib/secs.js
var minute = 60;
var hour = minute * 60;
var day = hour * 24;
var week = day * 7;
var year = day * 365.25;
var REGEX = /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i;
var secs_default = /* @__PURE__ */ __name((str) => {
  const matched = REGEX.exec(str);
  if (!matched || matched[4] && matched[1]) {
    throw new TypeError("Invalid time period format");
  }
  const value = parseFloat(matched[2]);
  const unit = matched[3].toLowerCase();
  let numericDate;
  switch (unit) {
    case "sec":
    case "secs":
    case "second":
    case "seconds":
    case "s":
      numericDate = Math.round(value);
      break;
    case "minute":
    case "minutes":
    case "min":
    case "mins":
    case "m":
      numericDate = Math.round(value * minute);
      break;
    case "hour":
    case "hours":
    case "hr":
    case "hrs":
    case "h":
      numericDate = Math.round(value * hour);
      break;
    case "day":
    case "days":
    case "d":
      numericDate = Math.round(value * day);
      break;
    case "week":
    case "weeks":
    case "w":
      numericDate = Math.round(value * week);
      break;
    default:
      numericDate = Math.round(value * year);
      break;
  }
  if (matched[1] === "-" || matched[4] === "ago") {
    return -numericDate;
  }
  return numericDate;
}, "default");

// ../node_modules/jose/dist/browser/lib/jwt_claims_set.js
var normalizeTyp = /* @__PURE__ */ __name((value) => value.toLowerCase().replace(/^application\//, ""), "normalizeTyp");
var checkAudiencePresence = /* @__PURE__ */ __name((audPayload, audOption) => {
  if (typeof audPayload === "string") {
    return audOption.includes(audPayload);
  }
  if (Array.isArray(audPayload)) {
    return audOption.some(Set.prototype.has.bind(new Set(audPayload)));
  }
  return false;
}, "checkAudiencePresence");
var jwt_claims_set_default = /* @__PURE__ */ __name((protectedHeader, encodedPayload, options = {}) => {
  let payload;
  try {
    payload = JSON.parse(decoder.decode(encodedPayload));
  } catch {
  }
  if (!isObject(payload)) {
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object");
  }
  const { typ } = options;
  if (typ && (typeof protectedHeader.typ !== "string" || normalizeTyp(protectedHeader.typ) !== normalizeTyp(typ))) {
    throw new JWTClaimValidationFailed('unexpected "typ" JWT header value', payload, "typ", "check_failed");
  }
  const { requiredClaims = [], issuer, subject, audience, maxTokenAge } = options;
  const presenceCheck = [...requiredClaims];
  if (maxTokenAge !== void 0)
    presenceCheck.push("iat");
  if (audience !== void 0)
    presenceCheck.push("aud");
  if (subject !== void 0)
    presenceCheck.push("sub");
  if (issuer !== void 0)
    presenceCheck.push("iss");
  for (const claim of new Set(presenceCheck.reverse())) {
    if (!(claim in payload)) {
      throw new JWTClaimValidationFailed(`missing required "${claim}" claim`, payload, claim, "missing");
    }
  }
  if (issuer && !(Array.isArray(issuer) ? issuer : [issuer]).includes(payload.iss)) {
    throw new JWTClaimValidationFailed('unexpected "iss" claim value', payload, "iss", "check_failed");
  }
  if (subject && payload.sub !== subject) {
    throw new JWTClaimValidationFailed('unexpected "sub" claim value', payload, "sub", "check_failed");
  }
  if (audience && !checkAudiencePresence(payload.aud, typeof audience === "string" ? [audience] : audience)) {
    throw new JWTClaimValidationFailed('unexpected "aud" claim value', payload, "aud", "check_failed");
  }
  let tolerance;
  switch (typeof options.clockTolerance) {
    case "string":
      tolerance = secs_default(options.clockTolerance);
      break;
    case "number":
      tolerance = options.clockTolerance;
      break;
    case "undefined":
      tolerance = 0;
      break;
    default:
      throw new TypeError("Invalid clockTolerance option type");
  }
  const { currentDate } = options;
  const now = epoch_default(currentDate || /* @__PURE__ */ new Date());
  if ((payload.iat !== void 0 || maxTokenAge) && typeof payload.iat !== "number") {
    throw new JWTClaimValidationFailed('"iat" claim must be a number', payload, "iat", "invalid");
  }
  if (payload.nbf !== void 0) {
    if (typeof payload.nbf !== "number") {
      throw new JWTClaimValidationFailed('"nbf" claim must be a number', payload, "nbf", "invalid");
    }
    if (payload.nbf > now + tolerance) {
      throw new JWTClaimValidationFailed('"nbf" claim timestamp check failed', payload, "nbf", "check_failed");
    }
  }
  if (payload.exp !== void 0) {
    if (typeof payload.exp !== "number") {
      throw new JWTClaimValidationFailed('"exp" claim must be a number', payload, "exp", "invalid");
    }
    if (payload.exp <= now - tolerance) {
      throw new JWTExpired('"exp" claim timestamp check failed', payload, "exp", "check_failed");
    }
  }
  if (maxTokenAge) {
    const age = now - payload.iat;
    const max = typeof maxTokenAge === "number" ? maxTokenAge : secs_default(maxTokenAge);
    if (age - tolerance > max) {
      throw new JWTExpired('"iat" claim timestamp check failed (too far in the past)', payload, "iat", "check_failed");
    }
    if (age < 0 - tolerance) {
      throw new JWTClaimValidationFailed('"iat" claim timestamp check failed (it should be in the past)', payload, "iat", "check_failed");
    }
  }
  return payload;
}, "default");

// ../node_modules/jose/dist/browser/jwt/verify.js
async function jwtVerify(jwt, key, options) {
  const verified = await compactVerify(jwt, key, options);
  if (verified.protectedHeader.crit?.includes("b64") && verified.protectedHeader.b64 === false) {
    throw new JWTInvalid("JWTs MUST NOT use unencoded payload");
  }
  const payload = jwt_claims_set_default(verified.protectedHeader, verified.payload, options);
  const result = { payload, protectedHeader: verified.protectedHeader };
  if (typeof key === "function") {
    return { ...result, key: verified.key };
  }
  return result;
}
__name(jwtVerify, "jwtVerify");

// ../node_modules/jose/dist/browser/jwks/local.js
function getKtyFromAlg(alg) {
  switch (typeof alg === "string" && alg.slice(0, 2)) {
    case "RS":
    case "PS":
      return "RSA";
    case "ES":
      return "EC";
    case "Ed":
      return "OKP";
    default:
      throw new JOSENotSupported('Unsupported "alg" value for a JSON Web Key Set');
  }
}
__name(getKtyFromAlg, "getKtyFromAlg");
function isJWKSLike(jwks) {
  return jwks && typeof jwks === "object" && Array.isArray(jwks.keys) && jwks.keys.every(isJWKLike);
}
__name(isJWKSLike, "isJWKSLike");
function isJWKLike(key) {
  return isObject(key);
}
__name(isJWKLike, "isJWKLike");
function clone(obj) {
  if (typeof structuredClone === "function") {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
}
__name(clone, "clone");
var LocalJWKSet = class {
  static {
    __name(this, "LocalJWKSet");
  }
  constructor(jwks) {
    this._cached = /* @__PURE__ */ new WeakMap();
    if (!isJWKSLike(jwks)) {
      throw new JWKSInvalid("JSON Web Key Set malformed");
    }
    this._jwks = clone(jwks);
  }
  async getKey(protectedHeader, token) {
    const { alg, kid } = { ...protectedHeader, ...token?.header };
    const kty = getKtyFromAlg(alg);
    const candidates = this._jwks.keys.filter((jwk2) => {
      let candidate = kty === jwk2.kty;
      if (candidate && typeof kid === "string") {
        candidate = kid === jwk2.kid;
      }
      if (candidate && typeof jwk2.alg === "string") {
        candidate = alg === jwk2.alg;
      }
      if (candidate && typeof jwk2.use === "string") {
        candidate = jwk2.use === "sig";
      }
      if (candidate && Array.isArray(jwk2.key_ops)) {
        candidate = jwk2.key_ops.includes("verify");
      }
      if (candidate) {
        switch (alg) {
          case "ES256":
            candidate = jwk2.crv === "P-256";
            break;
          case "ES256K":
            candidate = jwk2.crv === "secp256k1";
            break;
          case "ES384":
            candidate = jwk2.crv === "P-384";
            break;
          case "ES512":
            candidate = jwk2.crv === "P-521";
            break;
          case "Ed25519":
            candidate = jwk2.crv === "Ed25519";
            break;
          case "EdDSA":
            candidate = jwk2.crv === "Ed25519" || jwk2.crv === "Ed448";
            break;
        }
      }
      return candidate;
    });
    const { 0: jwk, length } = candidates;
    if (length === 0) {
      throw new JWKSNoMatchingKey();
    }
    if (length !== 1) {
      const error = new JWKSMultipleMatchingKeys();
      const { _cached } = this;
      error[Symbol.asyncIterator] = async function* () {
        for (const jwk2 of candidates) {
          try {
            yield await importWithAlgCache(_cached, jwk2, alg);
          } catch {
          }
        }
      };
      throw error;
    }
    return importWithAlgCache(this._cached, jwk, alg);
  }
};
async function importWithAlgCache(cache, jwk, alg) {
  const cached = cache.get(jwk) || cache.set(jwk, {}).get(jwk);
  if (cached[alg] === void 0) {
    const key = await importJWK({ ...jwk, ext: true }, alg);
    if (key instanceof Uint8Array || key.type !== "public") {
      throw new JWKSInvalid("JSON Web Key Set members must be public keys");
    }
    cached[alg] = key;
  }
  return cached[alg];
}
__name(importWithAlgCache, "importWithAlgCache");
function createLocalJWKSet(jwks) {
  const set = new LocalJWKSet(jwks);
  const localJWKSet = /* @__PURE__ */ __name(async (protectedHeader, token) => set.getKey(protectedHeader, token), "localJWKSet");
  Object.defineProperties(localJWKSet, {
    jwks: {
      value: /* @__PURE__ */ __name(() => clone(set._jwks), "value"),
      enumerable: true,
      configurable: false,
      writable: false
    }
  });
  return localJWKSet;
}
__name(createLocalJWKSet, "createLocalJWKSet");

// ../node_modules/jose/dist/browser/runtime/fetch_jwks.js
var fetchJwks = /* @__PURE__ */ __name(async (url, timeout, options) => {
  let controller;
  let id;
  let timedOut = false;
  if (typeof AbortController === "function") {
    controller = new AbortController();
    id = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeout);
  }
  const response = await fetch(url.href, {
    signal: controller ? controller.signal : void 0,
    redirect: "manual",
    headers: options.headers
  }).catch((err) => {
    if (timedOut)
      throw new JWKSTimeout();
    throw err;
  });
  if (id !== void 0)
    clearTimeout(id);
  if (response.status !== 200) {
    throw new JOSEError("Expected 200 OK from the JSON Web Key Set HTTP response");
  }
  try {
    return await response.json();
  } catch {
    throw new JOSEError("Failed to parse the JSON Web Key Set HTTP response as JSON");
  }
}, "fetchJwks");
var fetch_jwks_default = fetchJwks;

// ../node_modules/jose/dist/browser/jwks/remote.js
function isCloudflareWorkers() {
  return typeof WebSocketPair !== "undefined" || typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers" || typeof EdgeRuntime !== "undefined" && EdgeRuntime === "vercel";
}
__name(isCloudflareWorkers, "isCloudflareWorkers");
var USER_AGENT;
if (typeof navigator === "undefined" || !navigator.userAgent?.startsWith?.("Mozilla/5.0 ")) {
  const NAME = "jose";
  const VERSION = "v5.10.0";
  USER_AGENT = `${NAME}/${VERSION}`;
}
var jwksCache = /* @__PURE__ */ Symbol();
function isFreshJwksCache(input, cacheMaxAge) {
  if (typeof input !== "object" || input === null) {
    return false;
  }
  if (!("uat" in input) || typeof input.uat !== "number" || Date.now() - input.uat >= cacheMaxAge) {
    return false;
  }
  if (!("jwks" in input) || !isObject(input.jwks) || !Array.isArray(input.jwks.keys) || !Array.prototype.every.call(input.jwks.keys, isObject)) {
    return false;
  }
  return true;
}
__name(isFreshJwksCache, "isFreshJwksCache");
var RemoteJWKSet = class {
  static {
    __name(this, "RemoteJWKSet");
  }
  constructor(url, options) {
    if (!(url instanceof URL)) {
      throw new TypeError("url must be an instance of URL");
    }
    this._url = new URL(url.href);
    this._options = { agent: options?.agent, headers: options?.headers };
    this._timeoutDuration = typeof options?.timeoutDuration === "number" ? options?.timeoutDuration : 5e3;
    this._cooldownDuration = typeof options?.cooldownDuration === "number" ? options?.cooldownDuration : 3e4;
    this._cacheMaxAge = typeof options?.cacheMaxAge === "number" ? options?.cacheMaxAge : 6e5;
    if (options?.[jwksCache] !== void 0) {
      this._cache = options?.[jwksCache];
      if (isFreshJwksCache(options?.[jwksCache], this._cacheMaxAge)) {
        this._jwksTimestamp = this._cache.uat;
        this._local = createLocalJWKSet(this._cache.jwks);
      }
    }
  }
  coolingDown() {
    return typeof this._jwksTimestamp === "number" ? Date.now() < this._jwksTimestamp + this._cooldownDuration : false;
  }
  fresh() {
    return typeof this._jwksTimestamp === "number" ? Date.now() < this._jwksTimestamp + this._cacheMaxAge : false;
  }
  async getKey(protectedHeader, token) {
    if (!this._local || !this.fresh()) {
      await this.reload();
    }
    try {
      return await this._local(protectedHeader, token);
    } catch (err) {
      if (err instanceof JWKSNoMatchingKey) {
        if (this.coolingDown() === false) {
          await this.reload();
          return this._local(protectedHeader, token);
        }
      }
      throw err;
    }
  }
  async reload() {
    if (this._pendingFetch && isCloudflareWorkers()) {
      this._pendingFetch = void 0;
    }
    const headers = new Headers(this._options.headers);
    if (USER_AGENT && !headers.has("User-Agent")) {
      headers.set("User-Agent", USER_AGENT);
      this._options.headers = Object.fromEntries(headers.entries());
    }
    this._pendingFetch || (this._pendingFetch = fetch_jwks_default(this._url, this._timeoutDuration, this._options).then((json) => {
      this._local = createLocalJWKSet(json);
      if (this._cache) {
        this._cache.uat = Date.now();
        this._cache.jwks = json;
      }
      this._jwksTimestamp = Date.now();
      this._pendingFetch = void 0;
    }).catch((err) => {
      this._pendingFetch = void 0;
      throw err;
    }));
    await this._pendingFetch;
  }
};
function createRemoteJWKSet(url, options) {
  const set = new RemoteJWKSet(url, options);
  const remoteJWKSet = /* @__PURE__ */ __name(async (protectedHeader, token) => set.getKey(protectedHeader, token), "remoteJWKSet");
  Object.defineProperties(remoteJWKSet, {
    coolingDown: {
      get: /* @__PURE__ */ __name(() => set.coolingDown(), "get"),
      enumerable: true,
      configurable: false
    },
    fresh: {
      get: /* @__PURE__ */ __name(() => set.fresh(), "get"),
      enumerable: true,
      configurable: false
    },
    reload: {
      value: /* @__PURE__ */ __name(() => set.reload(), "value"),
      enumerable: true,
      configurable: false,
      writable: false
    },
    reloading: {
      get: /* @__PURE__ */ __name(() => !!set._pendingFetch, "get"),
      enumerable: true,
      configurable: false
    },
    jwks: {
      value: /* @__PURE__ */ __name(() => set._local?.jwks(), "value"),
      enumerable: true,
      configurable: false,
      writable: false
    }
  });
  return remoteJWKSet;
}
__name(createRemoteJWKSet, "createRemoteJWKSet");

// api/admin/_auth.ts
async function requireAdmin(request, env) {
  const team = env.ACCESS_TEAM ?? "";
  const aud = env.ACCESS_AUD ?? "";
  if (!team) return "dev@local";
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) throw new Response("no token", { status: 401 });
  const jwks = createRemoteJWKSet(new URL(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`));
  let payload;
  try {
    const res = await jwtVerify(token, jwks, {
      issuer: `https://${team}.cloudflareaccess.com`,
      // AUD tag（新版 dashboard 好難搵到）係可選：有設就多驗一層，冇設靠 issuer + email 白名單
      ...aud ? { audience: aud } : {}
    });
    payload = res.payload;
  } catch {
    throw new Response("invalid token", { status: 401 });
  }
  const email = String(payload.email ?? "").toLowerCase();
  if (!email) throw new Response("no email in token", { status: 403 });
  const allow = String(env.ALLOW_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allow.length && !allow.includes(email)) throw new Response("email not allowed", { status: 403 });
  return email;
}
__name(requireAdmin, "requireAdmin");
function withAuth(handler) {
  return async (ctx) => {
    try {
      return await handler(ctx);
    } catch (e) {
      if (e instanceof Response) return e;
      throw e;
    }
  };
}
__name(withAuth, "withAuth");

// api/admin/audit.ts
var onRequestGet = withAuth(async ({ request, env }) => {
  await requireAdmin(request, env);
  if (!env.DB) return Response.json([]);
  try {
    const res = await env.DB.prepare("SELECT * FROM audit ORDER BY id DESC LIMIT 50").all();
    return Response.json(res.results ?? []);
  } catch {
    return Response.json([]);
  }
});

// api/admin/deploy.ts
var onRequestPost = withAuth(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DEPLOY_HOOK) return Response.json({ ok: false, error: "DEPLOY_HOOK \u672A\u8A2D\u5B9A" }, { status: 500 });
  if (env.DB) {
    const last = await env.DB.prepare(`SELECT at FROM audit WHERE action = 'deploy' ORDER BY id DESC LIMIT 1`).first().catch(() => null);
    if (last && Date.now() - Date.parse(last.at) < 6e4) {
      return Response.json({ ok: true, skipped: true, reason: "60 \u79D2\u5167\u5DF2\u89F8\u767C" });
    }
  }
  const r = await fetch(env.DEPLOY_HOOK, { method: "POST" });
  if (env.DB) {
    await env.DB.prepare("INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)").bind((/* @__PURE__ */ new Date()).toISOString(), actor, "deploy", String(r.status)).run().catch(() => {
    });
  }
  return Response.json({ ok: r.ok, status: r.status });
});

// api/admin/_validate.ts
var KINDS = /* @__PURE__ */ new Set(["tv", "movie", "short", "anime", "variety"]);
var slugify = /* @__PURE__ */ __name((s, y) => `${String(s).replace(/[^\p{Script=Han}\w]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40)}-${y || 0}`, "slugify");
function normalize(raw, i) {
  if (!raw || typeof raw !== "object") return `\u7B2C ${i + 1} \u7B46\u5514\u4FC2\u7269\u4EF6`;
  const r = raw;
  const name = String(r.name ?? r.vod_name ?? "").trim();
  if (!name) return `\u7B2C ${i + 1} \u7B46\u5187\u7247\u540D`;
  const kind = KINDS.has(r.kind) ? r.kind : "tv";
  const year2 = Math.max(0, Math.min(2100, Number(r.year ?? String(r.vod_year ?? "").slice(0, 4)) || 0));
  const rawLines = Array.isArray(r.lines) ? r.lines : [];
  const lines = rawLines.map((l, li) => ({
    name: String(l?.name ?? `\u7DDA\u8DEF ${li + 1}`).slice(0, 24),
    episodes: (Array.isArray(l?.episodes) ? l.episodes : []).map((e, ei) => ({
      n: Number(e?.n) || ei + 1,
      label: String(e?.label ?? ei + 1).slice(0, 24),
      url: String(e?.url ?? "").trim()
    })).filter((e) => /^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(e.url))
  })).filter((l) => l.episodes.length);
  if (!lines.length) return `\u7B2C ${i + 1} \u7B46\u300C${name}\u300D\u5187\u6709\u6548 m3u8\uFF0Fmp4 \u5730\u5740`;
  const genres = (Array.isArray(r.genres) ? r.genres : String(r.genres ?? r.vod_class ?? "").split(/[,，/]/)).map((g) => String(g).trim()).filter(Boolean).slice(0, 4).join(",");
  return {
    slug: String(r.slug || slugify(name, year2)).slice(0, 80),
    kind,
    name: name.slice(0, 120),
    name_tw: r.nameTw ?? r.name_tw ? String(r.nameTw ?? r.name_tw).slice(0, 120) : null,
    year: year2,
    rating: Math.max(0, Math.min(10, Number(r.rating) || 0)),
    status: r.status ? String(r.status).slice(0, 40) : null,
    episodes: Math.max(1, ...lines.map((l) => l.episodes.length)),
    genres,
    region: r.region ? String(r.region).slice(0, 20) : null,
    poster: r.poster ? String(r.poster).slice(0, 400) : null,
    synopsis: r.synopsis ? String(r.synopsis).slice(0, 400) : null,
    lines: JSON.stringify(lines)
  };
}
__name(normalize, "normalize");

// api/admin/import.ts
var MAX = 500;
var onRequestPost2 = withAuth(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: "D1 \u672A\u7D81\u5B9A" }, { status: 500 });
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  const arr = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : body ? [body] : [];
  if (!arr.length) return Response.json({ ok: false, error: "\u5187\u8CC7\u6599" }, { status: 400 });
  if (arr.length > MAX) return Response.json({ ok: false, error: `\u4E00\u6B21\u6700\u591A ${MAX} \u7B46` }, { status: 413 });
  const rows = [];
  const errors = [];
  arr.forEach((raw, i) => {
    const r = normalize(raw, i);
    if (typeof r === "string") errors.push(r);
    else rows.push(r);
  });
  if (!rows.length) return Response.json({ ok: false, errors }, { status: 422 });
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const stmts = rows.map(
    (r) => env.DB.prepare(
      `INSERT INTO titles (slug, kind, name, name_tw, year, rating, status, episodes,
         genres, region, poster, synopsis, lines, hidden, source, created_at, updated_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,0,'import',?14,?14)
       ON CONFLICT(slug) DO UPDATE SET
         kind=excluded.kind, name=excluded.name, name_tw=excluded.name_tw,
         year=excluded.year, rating=excluded.rating, status=excluded.status,
         episodes=excluded.episodes, genres=excluded.genres, region=excluded.region,
         poster=excluded.poster, synopsis=excluded.synopsis, lines=excluded.lines,
         hidden=0, updated_at=excluded.updated_at`
    ).bind(
      r.slug,
      r.kind,
      r.name,
      r.name_tw,
      r.year,
      r.rating,
      r.status,
      r.episodes,
      r.genres,
      r.region,
      r.poster,
      r.synopsis,
      r.lines,
      now
    )
  );
  for (let i = 0; i < stmts.length; i += 20) {
    await env.DB.batch(stmts.slice(i, i + 20));
  }
  await env.DB.prepare("INSERT INTO audit (at, actor, action, target, detail) VALUES (?1,?2,?3,?4,?5)").bind(now, actor, "import", `${rows.length} \u7B46`, errors.slice(0, 5).join(" | ")).run().catch(() => {
  });
  let deploy = null;
  if (env.DEPLOY_HOOK) {
    try {
      const r = await fetch(env.DEPLOY_HOOK, { method: "POST" });
      deploy = { ok: r.ok, status: r.status };
    } catch {
      deploy = { ok: false };
    }
  }
  return Response.json({ ok: true, imported: rows.length, errors, deploy });
});

// api/admin/overrides.ts
var PATH = "src/data/overrides.json";
var memStore = { data: {} };
var hasGH = /* @__PURE__ */ __name((env) => !!(env.GH_OWNER && env.GH_REPO && env.GH_TOKEN), "hasGH");
var api = /* @__PURE__ */ __name((env) => `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${PATH}`, "api");
var ghHeaders = /* @__PURE__ */ __name((env) => ({
  Authorization: `Bearer ${env.GH_TOKEN}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "juhui-admin"
}), "ghHeaders");
var decodeB64 = /* @__PURE__ */ __name((b642) => new TextDecoder().decode(Uint8Array.from(atob(b642.replace(/\n/g, "")), (c) => c.charCodeAt(0))), "decodeB64");
var encodeB64 = /* @__PURE__ */ __name((text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}, "encodeB64");
async function readFile(env) {
  if (!hasGH(env)) return { data: memStore.data };
  const r = await fetch(`${api(env)}?ref=${env.GH_BRANCH ?? "main"}`, { headers: ghHeaders(env) });
  if (r.status === 404) return { data: {} };
  if (!r.ok) throw new Response("github read failed", { status: 502 });
  const j = await r.json();
  return { data: JSON.parse(decodeB64(j.content)), sha: j.sha };
}
__name(readFile, "readFile");
var b64 = /* @__PURE__ */ __name((s) => encodeB64(s), "b64");
var onRequestGet2 = withAuth(async ({ request, env }) => {
  await requireAdmin(request, env);
  const { data } = await readFile(env);
  return Response.json(data);
});
var onRequestPut = withAuth(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  let patch;
  try {
    patch = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  const { data, sha } = await readFile(env);
  for (const [slug, v] of Object.entries(patch)) {
    if (!slug || typeof v !== "object" || v === null) continue;
    const cur = data[slug] ?? {};
    const next = { ...cur, ...v };
    for (const k of Object.keys(next)) if (next[k] === null || next[k] === "") delete next[k];
    if (Object.keys(next).length) data[slug] = next;
    else delete data[slug];
  }
  if (hasGH(env)) {
    const r = await fetch(api(env), {
      method: "PUT",
      headers: ghHeaders(env),
      body: JSON.stringify({
        message: `admin: ${Object.keys(patch).length} \u9805\u8ABF\u6574`,
        content: b64(JSON.stringify(data, null, 2)),
        branch: env.GH_BRANCH ?? "main",
        ...sha ? { sha } : {}
      })
    });
    if (!r.ok) return new Response(await r.text(), { status: 502 });
  } else {
    memStore.data = data;
  }
  if (env.DB) {
    await env.DB.prepare("INSERT INTO audit (at, actor, action, target, detail) VALUES (?1,?2,?3,?4,?5)").bind(
      (/* @__PURE__ */ new Date()).toISOString(),
      actor,
      "override",
      Object.keys(patch).join(","),
      (hasGH(env) ? JSON.stringify(patch) : `local: ${JSON.stringify(patch)}`).slice(0, 800)
    ).run().catch(() => {
    });
  }
  return Response.json({ ok: true, count: Object.keys(data).length, local: !hasGH(env) });
});

// api/admin/titles.ts
var onRequestGet3 = withAuth(async ({ request, env }) => {
  await requireAdmin(request, env);
  if (!env.DB) return Response.json([]);
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const res = await env.DB.prepare(
      `SELECT slug, kind, name, year, episodes, hidden, updated_at FROM titles
       WHERE name LIKE ?1 ORDER BY updated_at DESC LIMIT 200`
    ).bind(`%${q}%`).all();
    return Response.json(res.results ?? []);
  } catch {
    return Response.json([]);
  }
});
var onRequestPatch = withAuth(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: "no db" }, { status: 500 });
  const { slug, hidden } = await request.json();
  if (!slug) return Response.json({ ok: false, error: "no slug" }, { status: 400 });
  await env.DB.prepare("UPDATE titles SET hidden = ?1, updated_at = ?2 WHERE slug = ?3").bind(hidden ? 1 : 0, (/* @__PURE__ */ new Date()).toISOString(), slug).run();
  await env.DB.prepare("INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)").bind((/* @__PURE__ */ new Date()).toISOString(), actor, hidden ? "unpublish" : "publish", slug).run().catch(() => {
  });
  return Response.json({ ok: true });
});
var onRequestDelete = withAuth(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: "no db" }, { status: 500 });
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) return Response.json({ ok: false, error: "no slug" }, { status: 400 });
  await env.DB.prepare("DELETE FROM titles WHERE slug = ?1").bind(slug).run();
  await env.DB.prepare("INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)").bind((/* @__PURE__ */ new Date()).toISOString(), actor, "delete", slug).run().catch(() => {
  });
  return Response.json({ ok: true });
});

// api/play.ts
var CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST,OPTIONS"
};
var onRequestOptions = /* @__PURE__ */ __name(async () => new Response(null, { status: 204, headers: CORS }), "onRequestOptions");
var onRequestPost3 = /* @__PURE__ */ __name(async ({ request, env }) => {
  if (!env.DB) return new Response(null, { status: 204, headers: CORS });
  let slug = "";
  let ep = 1;
  try {
    const body = await request.json();
    slug = String(body.slug ?? "").slice(0, 80);
    ep = Math.max(1, Math.min(9999, Number(body.ep) || 1));
  } catch {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (!slug) return new Response(null, { status: 204, headers: CORS });
  const ip = request.headers.get("cf-connecting-ip") ?? "0";
  const bucket = Math.floor(Date.now() / 36e5);
  const dk = `${ip}:${slug}:${bucket}`;
  const day2 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  try {
    const seen = await env.DB.prepare("SELECT 1 AS hit FROM dedupe WHERE key = ?1").bind(dk).first();
    if (seen) return new Response(null, { status: 204, headers: CORS });
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO dedupe (key, at) VALUES (?1, ?2)").bind(dk, Date.now()),
      env.DB.prepare(
        `INSERT INTO plays (slug, ep, day, n) VALUES (?1, ?2, ?3, 1)
         ON CONFLICT (slug, ep, day) DO UPDATE SET n = n + 1`
      ).bind(slug, ep, day2)
    ]);
  } catch {
  }
  return new Response(null, { status: 204, headers: CORS });
}, "onRequestPost");

// api/rank.ts
var onRequestGet4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const url = new URL(request.url);
  const hours = Math.min(720, Math.max(1, Number(url.searchParams.get("h")) || 24));
  const kind = url.searchParams.get("kind") ?? "";
  if (!env.DB) return Response.json({ rows: [], hours, reason: "no-db" });
  const since = new Date(Date.now() - hours * 36e5).toISOString().slice(0, 10);
  let rows = [];
  try {
    const res = await env.DB.prepare(
      `SELECT slug, SUM(n) AS n FROM plays WHERE day >= ?1 GROUP BY slug ORDER BY n DESC LIMIT 200`
    ).bind(since).all();
    rows = res.results ?? [];
  } catch {
    return Response.json({ rows: [], hours, reason: "query-failed" });
  }
  if (!rows.length) return Response.json({ rows: [], hours });
  let meta = {};
  try {
    const res = await env.DB.prepare(
      `SELECT slug, name, kind, year, rating, poster FROM titles`
    ).all();
    for (const t of res.results ?? []) meta[t.slug] = t;
  } catch {
  }
  const out = rows.map((r) => {
    const m = meta[r.slug];
    return {
      slug: r.slug,
      plays: r.n,
      name: m?.name ?? r.slug,
      kind: m?.kind ?? "",
      year: m?.year ?? 0,
      rating: m?.rating ?? 0,
      poster: m?.poster ?? ""
    };
  }).filter((t) => !kind || t.kind === kind);
  return Response.json(
    { rows: out, hours },
    { headers: { "cache-control": "public, max-age=120, s-maxage=300" } }
  );
}, "onRequestGet");

// _static-slugs.json
var static_slugs_default = ["11\u70B9\u70ED\u5435\u5E97-2020", "aodesai", "dazhou", "guangyin", "guifei", "guyu", "houhui", "J-Music-2023", "liangjing15", "mogu", "nijinchai", "nimen", "PSYREN\u51B3\u6218\u6E38\u620F-2026", "qianlong", "qiling", "Running-Man-2010", "shenghua", "taiyangyu", "This-is-\u70AB\u8302\u8DEF-2026", "wanjie", "WTO\u59D0\u59B9\u4F1A-2023", "wusheng", "xianzai", "xiaocheng", "yaowu", "yehuo", "youzui", "yuling", "yuzhe", "zhengzheng", "\u4E00\u5200\u5165\u5BAB-\u4E00\u624B\u906E\u5929-2026", "\u4E00\u5468\u661F\u661F-2025", "\u4E00\u5FF5\u6C38\u6052\u5B8C\u7ED3\u5B63-2026", "\u4E00\u5FF5\u95EA\u5A5A\u884D\u5B9A\u7EC8\u8EAB-2026", "\u4E00\u65A9\u82CD\u7A79-2026", "\u4E00\u65E5\u7834\u4E94\u5883-\u4EBA\u95F4\u592A\u5C81\u795E-\u7B2C\u4E8C\u5B63-2026", "\u4E00\u671D\u7A7F\u6210\u9A78\u9A6C\u7237-\u516C\u4E3B\u8C01\u7231\u5A36\u8C01\u5A36\u7B2C\u4E8C\u5B63-2026", "\u4E00\u6C60\u6625\u6C34\u76B1-2026", "\u4E00\u6DA8\u623F\u8865\u5C31\u6DA8\u79DF-\u6211\u76F4\u63A5\u642C\u8D70\u516C\u53F8-2026", "\u4E00\u7434\u4E00\u522B\u56DB\u5E74\u6625-2026", "\u4E00\u7EB8\u5951\u7EA6-\u9996\u5BCC\u8001\u516C\u5BF9\u6211\u6B65\u6B65\u6CA6\u9677-2026", "\u4E00\u89C9\u9192\u6765\u5750\u62E5\u795E\u88C5\u548C\u98DE\u8239-\u6211\u51B3\u5B9A\u4EE5\u4E70\u4E00\u5957\u72EC\u95E8\u72EC\u6237\u7684\u623F\u5B50\u4E3A\u76EE\u6807\u4F5C\u4E3A\u4F63\u5175\u81EA\u7531\u5730\u6D3B\u4E0B\u53BB-2026", "\u4E03\u96F6\u5E26\u5D3D\u5BFB\u592B-\u6EE1\u9662\u4EB2\u621A\u5168\u662F\u4E0A\u53E4\u5927\u5996-2026", "\u4E03\u96F6\u5E74\u4EE3\u786C\u6838\u592B\u5987-2026", "\u4E03\u9F99\u73E0\u8D85-\u6BD4\u9C81\u65AF-2026", "\u4E07\u53E4\u795E\u5E1D-AI\u6F2B\u5267-2026", "\u4E07\u754C\u72EC\u5C0A-2021", "\u4E08\u6BCD\u5A18\u6025\u62DB-\u6211\u7684\u51B0\u5C71\u7F8E\u5973\u8001\u5A46-2026", "\u4E08\u6BCD\u5A18\u6025\u62DB-\u6211\u7684\u51B0\u5C71\u7F8E\u5973\u8001\u5A462-2026", "\u4E09\u4E16\u504F\u7231-\u7EC8\u662F\u5979-2026", "\u4E09\u5C81\u534A-\u5979\u9009\u4E86\u4E00\u4E2A\u7238\u7238-2026", "\u4E09\u5C81\u5C0F\u840C\u5B9D\u88AB\u5168\u5BB6\u56E2\u5BA0-2026", "\u4E0B\u5348\u7684\u65E9\u9910\u5E97\u7B2C\u4E94\u5B63-2026", "\u4E0D\u4E3A\u4EBA\u77E5\u7684\u6545\u4E8B-2026", "\u4E0D\u591C\u6E2F-2026", "\u4E0D\u5999-\u88AB\u604B\u7231\u8111\u53CD\u6D3E\u7F20\u4E0A\u4E86-2026", "\u4E0D\u60DC\u4E00\u5207\u4EE3\u4EF7-2026", "\u4E0D\u62E9\u624B\u6BB5-2026", "\u4E0D\u64C5\u4EA4\u9645\u7684\u672A\u4EA1\u4EBA\u96EA\u5973\u4E0E\u8BC5\u5492\u6212\u6307-2026", "\u4E0D\u65B9\u4FBF\u7684\u8BB0\u5FC6-\u7535\u5F71\u89E3\u8BF4-2024", "\u4E0D\u7740\u8FB9\u9645\u7684\u4F60-2026", "\u4E0D\u7F20\u72D7\u8840\u7EA0\u845B-\u6211\u7A33\u9010\u6E05\u5317-2026", "\u4E0E\u541B\u5171\u5C71\u5C45\u7B2C\u4E00\u5B63-2026", "\u4E0E\u541B\u671D\u671D\u8D74\u660E\u6708-2026", "\u4E16\u5B50\u593A\u6211\u5165\u6000\u6211\u6210\u4E86\u4ED6\u7684\u638C\u5FC3\u5A07-2026", "\u4E1D\u7F15\u7F16\u7EC7\u524D\u5C18\u68A6-2026", "\u4E24\u5929\u4E00\u591C4-2019", "\u4E24\u773C\u4E00\u7741\u5C31\u662F\u5E72-\u53CD\u6D3E\u4E0D\u5E72\u6211\u6765\u5E72\u7B2C\u4E00\u5B63-2026", "\u4E30\u81E3\u5144\u5F1F-2026", "\u4E3A\u4E86\u66F4\u7F8E\u597D\u7684\u660E\u5929\u800C\u8BBE\u7684\u9A97\u5C40-2026", "\u4E4C\u6258\u90A62024-\u7535\u5F71\u89E3\u8BF4-2024", "\u4E5D\u96F6\u9ED1\u6CB3-\u6211\u5BB6\u7076\u53F0\u901A\u4FC4\u7F57\u65AF\u65E9\u5E02-2026", "\u4E66\u9047\u826F\u7F18-2026", "\u4E8C\u5341\u4E03\u53E5\u5916-2026", "\u4E91\u9526\u79C0-\u76F8\u5E9C\u5C0F\u59D0\u6709\u70B9\u51F6\u7B2C\u4E09\u5B63-2026", "\u4E94\u7075\u6839\u5E9F\u67F4-\u9760\u91CF\u5B50\u8BA1\u7B97\u673A\u4FEE\u4ED9-2026", "\u4E9A\u51A0\u7CBE\u82F1\u8054\u8D5B\u9636\u6BB5-\u6CF0\u6E2FVS\u9E7F\u5C9B\u9E7F\u89D220261202-0", "\u4ECE\u90AA\u6076\u4E2D\u62EF\u6551\u62112026-2026", "\u4ED6\u4E3A\u5979\u5378\u4E0B\u51B7\u786C\u94E0\u7532-2026", "\u4ED6\u53C8\u75AF\u53C8\u5BA0-2026", "\u4ED9\u9006-2023", "\u4EE3\u7801-G-\u6CE8\u76EE\u7684\u5F00\u59CB-\u7535\u5F71\u89E3\u8BF4-2025", "\u4EE3\u8003\u98CE\u66B4-2026", "\u4F50\u8D3A\u5076\u50CF\u662F\u4F20\u5947\u68A6\u60F3\u94F6\u6CB3\u4E50\u56ED-2025", "\u4F60\u4E2D\u72B6\u5143\u4E0A\u6BBF-\u4F46\u7687\u4F4D\u4E0A\u662F\u4F60\u8001\u5A46-2026", "\u4F60\u5374\u7231\u7740\u4E00\u4E2A\u4ED6-2026", "\u4F60\u597D-\u6211\u662F\u53D7\u5FC3\u4E0A\u4EBA\u6240\u6258\u6765\u505A\u604B\u7231\u836F\u7684\u9B54\u5973-2026", "\u4F60\u597D-\u6211\u662F\u8B66\u5BDF-2026", "\u4F60\u5A36\u5E73\u59BB-\u6211\u8F6C\u8EAB\u548C\u79BB\u642C\u7A7A\u5C06\u519B\u5E9C-2026", "\u4F60\u7684\u4FDD\u5B89\u674E\u5B9D\u5B89-2026", "\u4F8F\u7F57\u7EAA\u6E38\u620F-\u706D\u7EDD-\u7535\u5F71\u89E3\u8BF4-2025", "\u4FAF\u9619\u5F52\u6765\u65F6-2026", "\u504F\u504F\u5FC3\u52A8\u662F\u5BBF\u654C-2026", "\u504F\u7231\u4E4B\u604B2-2026", "\u5076\u7136\u56DE\u6765\u7684\u4E00\u5929-2026", "\u5085\u59BB\u707C\u707C-2026", "\u50B2\u98CE-2026", "\u514B\u62C9\u62C9\u4E0E\u592A\u9633-2026", "\u5168\u5458\u6EBA\u7231\u624B\u518C-\u6BD4\u683C\u5927\u738B\u840C\u7FFB\u5168\u4E16\u754C-2026", "\u5168\u5BB6\u5927\u4F6C\u72EC\u5BA0\u5C0F\u5976\u56E2\u7B2C\u4E8C\u5B63-2026", "\u5168\u5BB6\u7686\u9876\u6D41-\u552F\u6211\u771F\u5B66\u9738-2026", "\u5168\u6C11\u661F\u653B\u7565-2020", "\u5168\u6C11\u6C42\u751F-\u6211\u7684\u6280\u80FD\u6709\u4EBF\u70B9\u70B9\u591A-2026", "\u5168\u7403\u6B7B\u8003-\u521A\u4E0B\u5211\u573A\u4F60\u8BA9\u6211\u53BB\u8003\u8BD5\u7B2C\u4E00\u5B63-2026", "\u5168\u7403\u8EB2\u732B\u732B-\u5230\u5E95\u8C01\u624D\u662F\u8BE1\u5F02\u554A-\u7B2C\u4E00\u5B63-2026", "\u5168\u7403\u8EB2\u732B\u732B\u5230\u5E95\u8C01\u624D\u662F\u8BE1\u5F02\u554A-2026", "\u5168\u77E5\u5E72\u9884\u89C6\u89D2-2017", "\u5168\u84DD\u661F\u90FD\u5728\u62A2\u7684\u5927\u4F6C\u662FSSS\u7EA7\u602A\u7B2C\u4E00\u5B63-2026", "\u5192\u724C\u738B\u5983-2026", "\u519C\u573A\u840C\u5BA0-\u7B2C\u516D\u5B63-2026", "\u519C\u573A\u901A\u672B\u4E16-\u771F\u5343\u91D1\u9760\u79CD\u83DC\u81F4\u5BCC\u4E86-2026", "\u519C\u6751\u517D\u795E-\u5E26\u5168\u5BB6\u8131\u8D2B\u5403\u8089-2026", "\u519C\u6751\u517D\u795E-\u5E26\u5168\u5BB6\u8131\u8D2B\u5403\u8089\u7B2C2\u5B63-2026", "\u519C\u6751\u517D\u795E-\u5E26\u5168\u5BB6\u8131\u8D2B\u5403\u8089\u7B2C3\u5B63-2026", "\u51B0\u5C01\u964D\u4E34-\u91CD\u751F\u672B\u4E16\u6211\u5728\u5341\u516B\u697C\u5F53\u5973\u738B2-2026", "\u51B7\u51B0\u51B0\u7684\u6218\u795E\u738B\u7237\u5BF9\u5C0F\u519C\u59BB\u70ED\u60C5\u4F3C\u706B-2026", "\u51E4\u70EC\u6C42\u4F59\u751F-2026", "\u51E4\u8D77\u5343\u5173-\u5DFE\u5E3C\u5B88\u5C71\u6CB3-2026", "\u51E4\u8FD8\u671D\u771F\u516C\u4E3B\u5BB9\u592D-2026", "\u51E4\u9E23\u5929\u4EAC-2026", "\u5200\u541F\u4E1D\u8DEF-2026", "\u5206\u5A29\u76D1\u7981-2026", "\u5207\u6362\u5427\u6D4E\u5DDE\u751F\u6D3B-2026", "\u522B\u62FF\u732A\u5A46\u9F99\u4E0D\u5F53\u795E\u517D\u7B2C\u4E8C\u5B63-2026", "\u524D\u5973\u53CB\u662F\u526F\u672CBOSS\u600E\u4E48\u529E-2026", "\u524D\u95E8\u7167\u76F8\u9986-2026", "\u5251\u4E4B\u5316\u8EAB\u7B2C\u56DB\u5B63-2026", "\u52A8\u6001\u6F2B\u753B-\u5168\u6C11\u8BE1\u5F02-\u5F00\u5C40\u638C\u63E1\u96F6\u5143\u8D2D-2025", "\u5341\u516D\u591C\u81B3\u623F-2026", "\u5341\u5EA7\u57CE\u4E70\u6765\u7684\u7537\u4EBA-\u7ED9\u4E86\u5979\u6574\u4E2A\u6C5F\u5C71\u7B2C\u4E00\u5B63-2026", "\u5341\u91CC\u957F\u6CB3\u82B1\u6EE1\u679D-2026", "\u5343\u91D1\u5F52\u6765-\u5979\u88AB\u5168\u4E16\u754C\u5BA0\u7231\u7B2C\u56DB\u5B63-2026", "\u5357\u661F\u638C\u706F-\u6B63\u59BB\u4E09\u95EE\u5B9A\u4E7E\u5764-2026", "\u5357\u98CE\u77E5\u6800\u610F-2026", "\u5367\u5BA4\u901A\u53E4\u4EE3-\u9B54\u5C0A\u6697\u604B\u6211\u5343\u5E74-2026", "\u53CD\u604B\u7231\u8111\u662F\u5DE5\u4F5C-\u604B\u7231\u8111\u662F\u751F\u6D3BAI\u771F\u4EBA\u72482-2026", "\u53CD\u6D3E\u5927\u4F6C\u6210\u4E86\u5973\u513F\u5974\u7B2C\u4E00\u5B63-2026", "\u53CD\u6D3E\u592B\u541B\u72EC\u5BA0\u6211-\u661F\u6708\u8FE2\u8FE2\u8D74\u5357\u5DDE\u7B2C\u4E8C\u5B63-2026", "\u53E4\u4E50\u98CE\u534E\u5F55-2026", "\u53EF\u601C\u7684\u4E1C\u897F-\u7535\u5F71\u89E3\u8BF4-2023", "\u53F0\u6E7E\u7B2C\u4E00\u7B49-2019", "\u53F8\u5FF5\u6210\u821F-2026", "\u540E\u6765-\u661F\u661F\u4EAE\u4E86-2026", "\u541E\u566C\u661F\u7A7A-2020", "\u542C-\u8C01\u5728\u5531\u6B4C\u7B2C2\u5B63-2026", "\u542C\u98CE\u77E5\u541B\u610F-2026", "\u544A\u767D\u524D\u89C4\u5219-2026", "\u547D\u8FD0\u597D\u597D\u73A9-2020", "\u548C\u6CA1\u6709\u4FE1\u5F92\u7684\u5973\u795E\u5927\u4EBA\u4E00\u8D77\u653B\u7565\u5F02\u4E16\u754C-2026", "\u54C0\u5BB6\u4E0D\u60F3\u542C\u5B8C\u6574\u7248-2026", "\u54C8\u54C8\u54C8\u54C8\u54C8\u7279\u522B\u7BC7-2026", "\u5575me\u4E4B\u6211\u7684\u9752\u6625\u4F4F\u4E86\u9B3C-\u7535\u5F71\u89E3\u8BF4-2026", "\u559C\u4EBA\u5947\u5999\u591C3-2026", "\u55B5\u56E2\u9876\u6D41\u9972\u517B\u624B\u518C-2026", "\u5634\u751C\u5FC3\u91CE-2026", "\u5634\u786C\u5FC3\u58F0-2026", "\u56E0\u4E3A\u662F\u5355\u8EAB2-2026", "\u56E0\u4E3A\u9F20\u6807\u5149\u6807\u4F3C\u4E4E\u53EF\u4EE5\u64CD\u63A7\u73B0\u5B9E-\u6240\u4EE5\u6211\u8981\u75AF\u72C2\u70B9\u51FB\u5973\u5B69\u5B50-2026", "\u56E2\u5BA0\u5C0F\u68A8-\u7231\u610F\u96BE\u8EB2-2026", "\u56E2\u5BA0\u5C0F\u9E2D-\u9ECE\u5C0F\u9E2D\u7684\u4EBA\u751F\u8DEF-2026", "\u56E4\u767E\u4EBF\u7269\u8D44-\u7A81\u51FB\u5C0F\u961F\u901A\u5173\u672B\u4E16-2026", "\u5728\u4FEE\u4ED9\u754C\u6536\u5E9F\u54C1\u7684\u6211-\u6084\u6084\u65E0\u654C\u4E86\u7B2C\u56DB\u5B63-2026", "\u578B\u7537\u5927\u4E3B\u53A8-0", "\u57AB\u5E95\u7687\u5B50-\u53CD\u5012\u6210\u4E3A\u5343\u53E4\u4E00\u5E1D4-2026", "\u590F\u65E5\u7684\u661F\u661F-2026", "\u5916\u5356\u592A\u5B50\u7237-2026", "\u591A\u559C\u4E00\u5BB6\u4EBA-2026", "\u591C\u73B2\u73D1-2026", "\u5927\u53D4\u559C\u6B22\u53EF\u7231\u5C0F\u73A9\u610F2026-2026", "\u5927\u5C71\u8D70\u51FA\u6765\u7684\u7EDD\u4EE3\u67AD\u96C4-2026", "\u5927\u5C71\u91CC\u7684\u5B69\u5B502026-2026", "\u5927\u5E08\u5144\u7684\u51E1\u95F4\u59FB\u7F18\u7B14\u8BB0-2026", "\u5929\u542F\u4E4B\u95E8-2026", "\u5929\u547D\u4E4B\u6218-2026", "\u5929\u547D\u51F0\u5F52\u4E4B\u6253\u7834\u5973\u9891\u5957\u8DEF-2026", "\u5929\u547D\u5728\u6211\u624B-2026", "\u5929\u751F\u4E00\u5BF9\u574F\u4E1C\u897F-2026", "\u5929\u8D4B2026-2026", "\u5929\u8D50\u519C\u5973\u5C0F\u798F\u59BB-2026", "\u5929\u8D50\u519C\u5973\u5C0F\u798F\u59BB\u7B2C\u4E8C\u5B63-2026", "\u5929\u964D\u51E4\u9AD3-\u4E5D\u5C81\u840C\u4E3B\u9A7E\u5230\u7B2C\u4E09\u5B63-2026", "\u5929\u964D\u51E4\u9AD3-\u4E5D\u5C81\u840C\u4E3B\u9A7E\u5230\u7B2C\u4E8C\u5B63-2026", "\u592B\u541B\u662F\u6761\u6076\u9F99\u8BE5\u600E\u4E48\u529E3D\u7248-2026", "\u592B\u59BB\u80BA\u72472-2026", "\u5931\u5E8F\u504F\u7231-\u8EAB\u4EFD\u8FF7\u5C40\u4E0B\u7684\u53CC\u5411\u60B8\u52A8-2026", "\u5931\u5E8F\u504F\u7231\u4E88\u4F60-2026", "\u5931\u5FC6\u592A\u5B50\u662F\u6211\u8D58\u5A7F-2026", "\u5954\u8DD1\u5427-\u5927\u6E7E\u533A\u7BC7-2026", "\u5973\u4EBA\u6211\u6700\u5927-2011", "\u5973\u53CB\u7684\u670B\u53CB-2026", "\u5973\u53CD\u6D3E\u91CD\u751F\u540E\u53D8\u4E56\u4E56\u5973\u4E86-2026", "\u5973\u795E\u914D\u5BF9\u8BA1\u52122-2026", "\u5979\u4E00\u5FC3\u56DE\u5BB6\u4ED6\u4E00\u5FC3\u7559\u5979-2026", "\u5979\u4F3C\u5DEB\u5C71-2026", "\u5979\u73A9\u706B-2026", "\u597D\u7537\u5B69-2026", "\u5988\u5988\u53D1\u75AF\u4E86-2026", "\u5988\u7956\u5728\u4EBA\u95F4-2026", "\u59D0\u662F\u4E07\u53E4\u6349\u5996\u5E08-\u5F52\u6765\u4FAF\u5E9C\u65A9\u767E\u5996-2026", "\u5A18\u5A18\u5979\u53EA\u60F3\u9000\u4F11-2026", "\u5A5A\u540E\u604B\u7231\u6CD5\u5219AI\u7248-2026", "\u5A5A\u540E\u6162\u719F-2026", "\u5AC1\u5165\u6781\u54C1\u4FAF\u5E9C-\u8FD9\u4E00\u4E16\u6211\u4EC0\u4E48\u90FD\u8981-2026", "\u5AC1\u7ED9\u96EA\u8C79\u53D4\u4F84-\u6211\u548C\u53D1\u5C0F\u5236\u9738\u517D\u4E16-2026", "\u5B64\u72FC\u96BE\u8BAD-\u72FC\u4EBA\u4EB2\u7239\u627E\u4E0A\u95E8-2026", "\u5B66\u9738\u4FEE\u4ED9-\u6211\u771F\u662F\u5929\u7075\u6839\u7B2C\u4E00\u5B63-2026", "\u5B97\u95E8\u56E2\u5BA0-\u6177\u6168\u5927\u5E08\u5144-2026", "\u5BC2\u591C-2026", "\u5BD2\u738B\u5983\u4E13\u6CBB\u5404\u79CD\u4E0D\u670D-2026", "\u5BF9\u5473-2026", "\u5BFB\u8E2A\u8005\u7B2C\u56DB\u5B63-2026", "\u5C01\u53F7\u4FEE\u7F57-2026", "\u5C0F\u54E5\u65AF\u62C9\u7684\u9006\u88AD-2023", "\u5C0F\u59D0\u4E0D\u7199\u5A23-2022", "\u5C0F\u5C41\u5B69\u65E5\u8BB0-\u5723\u8BDE\u8282\u5927\u66B4\u8D70-2026", "\u5C0F\u6E90\u662D\u5FC3-\u781A\u821F\u77E5\u6211\u610F\u7B2C\u4E8C\u5B63-2026", "\u5C0F\u767D\u82B1\u65E5\u8BB0-2026", "\u5C0F\u9547\u9B54\u53D1\u5E08\u7B2C\u4E8C\u5B63-2026", "\u5C0F\u9E21\u6BDB\u4E5F\u80FD\u5F53\u6708\u8001-2026", "\u5C11\u7237\u51FA\u9003-\u88AB\u672A\u5A5A\u59BB\u53CD\u5411\u96C7\u4F63\u4E86-2026", "\u5C24\u91D1\u5C3C\u4E9A\u4E4B\u8C1C-2026", "\u5DDD\u6E1D\u5A46\u5A18\u4E0D\u597D\u60F9-2026", "\u5E05\u5E9C\u536F\u536F5-\u798F\u661F\u5976\u56E2\u6765\u65FA\u5BB6\u5E05\u5E9C\u5168\u5BB6\u5BA0\u4E0D\u505C-2026", "\u5E10\u5C3D\u6708\u660E\u65F6-2026", "\u5E1D\u540E\u5343\u5E74\u4E00\u5FF5\u5C71\u6CB3-\u4E00\u5FF5\u60C5\u6DF1-2026", "\u5E9C\u4E2D\u5C0F\u53A8\u5A18-2026", "\u5E9F\u4E39\u5168\u6210-\u6211\u7684\u6210\u4E39\u7387\u662F\u767E\u5206\u4E4B\u767E-2026", "\u5EF6\u8FDF2024-\u7535\u5F71\u89E3\u8BF4-2024", "\u5F00\u5C40\u76F2\u5A36\u7EDD\u4E16\u5973\u4ED9-2026", "\u5F00\u95E8-\u662F\u6211\u4EEC-2026", "\u5F02\u4E16\u91C7\u96C6-\u5E9F\u67F4\u8F85\u7075\u5E08\u597D\u8FD0\u8FDE\u8FDE-2026", "\u5F02\u4EBA\u9152\u5E972-2026", "\u5F02\u661F\u8FF7\u822A-\u7535\u5F71\u89E3\u8BF4-2025", "\u5F03\u5C18\u767B\u5DC5-2026", "\u5F0A\u5BB6\u4F19-\u6709\u5622\u5514\u89C1\u5497-2026", "\u5F17\u5170\u80AF\u65AF\u5766\u7684\u65B0\u5A182026-\u7535\u5F71\u89E3\u8BF4-2026", "\u5F31\u6C14MAX\u7684\u5927\u5C0F\u59D0-\u5C45\u7136\u63A5\u53D7\u4E86\u94C1\u8155\u672A\u5A5A\u592B\u7684\u8D4C\u7EA6-2026", "\u5F3A\u5A36\u9B54\u5C0A\u4E5D\u4E07\u6B21-2026", "\u5F53\u4F17\u62D2\u65E7\u7231-\u6211\u5F00\u542F\u5951\u7EA6\u5A5A\u59FB-2026", "\u5F71\u5E1D\u8BF4\u4ED6\u53EA\u662F\u914D\u5408\u6211-2026", "\u5F92\u5F1F\u4E2A\u4E2A\u5927\u4F6C-\u5E08\u5C0A\u5979\u5374\u662F\u4E2A\u6C99\u96D5-2026", "\u5FAE\u91BA\u5927\u996D\u5E971980s-2026", "\u5FB7\u7D2F\u65AF\u987F\u592A\u9633\u62A5-\u7535\u5F71\u89E3\u8BF4-2026", "\u5FC3\u58F0\u85CF\u4E0D\u4F4F-\u88AB\u8BFB\u5FC3\u540E\u6210\u4E86\u4E07\u4EBA\u8FF7\u7B2C\u56DB\u5B63-2026", "\u5FEB\u4E50\u8001\u5BB62-2026", "\u5FEB\u8DD1-\u5B69\u5B50-2026", "\u602A\u529B\u738B\u5983\u548C\u5979\u7684\u8179\u9ED1\u4E5D\u7687\u5B50-2026", "\u602A\u7269\u5C9B-\u7535\u5F71\u89E3\u8BF4-2017", "\u6076\u6BD2\u5973\u914D\u7684\u6BCF\u65E5\u4E00\u5C0F\u65F6-2026", "\u6076\u9B54\u4FA6\u63A2-\u7535\u5F71\u89E3\u8BF4-2025", "\u610F\u5927\u5229\u676F1-8\u51B3\u8D5B-\u56FD\u9645\u7C73\u5170VS\u70ED\u90A3\u4E9A20261202-0", "\u610F\u5927\u5229\u676F1-8\u51B3\u8D5B-\u5C24\u6587\u56FE\u65AFVS\u8428\u7D22\u6D1B20261204-0", "\u610F\u5927\u5229\u676F1-8\u51B3\u8D5B-\u79D1\u83ABVS\u514B\u96F7\u83AB\u5185\u585E20261203-0", "\u610F\u7532\u8054\u8D5B-\u535A\u6D1B\u5C3C\u4E9AVS\u7F57\u9A6C20261205-0", "\u610F\u7532\u8054\u8D5B-\u5F17\u7F57\u897F\u8BFA\u5185VS\u56FD\u9645\u7C73\u517020261206-0", "\u610F\u7532\u8054\u8D5B-\u8499\u624EVS\u79D1\u83AB20261205-0", "\u610F\u7532\u8054\u8D5B-\u90A3\u4E0D\u52D2\u65AFVS\u83B1\u520720261206-0", "\u61D2\u738B\u53CD\u5377\u8BB0-2026", "\u6211\u4E0D\u5F53\u59BB\u5B50\u4E86-2026", "\u6211\u4EEC\u73B0\u5728\u51FA\u53D1-2026", "\u6211\u4FEE\u7981\u672F\u53CD\u566C\u4E00\u70B9\u4E0D\u625B-2026", "\u6211\u5728\u4E2D\u56FD\u5F53\u519C\u4EBA\u7B2C\u4E09\u5B63-2026", "\u6211\u5728\u4ED9\u754C\u5F53\u517D\u533B-\u628A\u5973\u5E1D\u5F53\u732B\u64B8-2026", "\u6211\u5728\u4FEE\u4ED9\u4E16\u754C\u62FC\u5B66\u5386-2026", "\u6211\u5728\u53E4\u4EE3\u5F00\u6D77\u5473\u5927\u9152\u697C-2026", "\u6211\u5BB6\u732B\u662F\u7FFB\u8BD1\u5B98-2026", "\u6211\u5BB6\u7684\u718A\u5B69\u5B50-2016", "\u6211\u5C31\u60F3\u5F53\u6761\u54B8\u9C7C-\u5927\u4F6C\u603B\u60F3\u8BA9\u6211\u7FFB\u8EAB-2026", "\u6211\u5F00\u4E0A\u5E1D\u89C6\u89D2\u62A2\u7537\u4E3B\u673A\u7F18\u5F53\u6148\u5584\u5BB6-2026", "\u6211\u5F00\u5C0F\u5356\u90E8-\u987E\u5BA2\u5168\u662F\u4FEE\u4ED9\u5927\u4F6C-2026", "\u6211\u62FF\u4EC0\u4E48\u5949\u732E\u7ED9\u4F60-2018", "\u6211\u62FF\u7687\u4E0A\u5237\u526F\u672C-2026", "\u6211\u662F\u5730\u5E9C\u5927\u5F53\u5BB6\u7B2C\u4E94\u5B63-2026", "\u6211\u7684\u540C\u684C\u5170\u5466\u5466-2026", "\u6211\u7684\u540C\u684C\u5170\u5466\u5466-\u6797\u4E0E\u5466\u5466-2026", "\u6211\u7684\u5730\u4E0B\u5BB6\u4EBA-2026", "\u6211\u7684\u58F6\u5B83\u901A\u53E4\u4ECA-2026", "\u6211\u7684\u996D\u6876\u7075\u5BA0-2026", "\u6211\u7684\u9A78\u9A6C-\u7ADF\u662F\u5317\u5883\u6218\u795E-2026", "\u6211\u8001\u5A46\u8EAB\u5A07\u4F53\u5F31-\u5F97\u5BA0\u7740-2026", "\u6211\u80FD\u79D2\u6740\u4ED9\u5C0A-\u4F46\u5374\u53EA\u80FD\u79D2\u4ED9\u5C0A-\u7B2C\u4E00\u5B63-2026", "\u6211\u80FD\u79D2\u6740\u4ED9\u5C0A-\u4F46\u5374\u53EA\u80FD\u79D2\u4ED9\u5C0A-\u7B2C\u4E8C\u5B63-2026", "\u6211\u88AB\u56F0\u5728\u540C\u4E00\u5929\u4E00\u5343\u5E74\u52A8\u6001\u6F2B-2025", "\u6211\u8FD9\u4E2A\u53CD\u6D3E\u5F3A\u5F97\u79BB\u8C31-2026", "\u6218\u8F66\u6905\u5B50-2026", "\u62BC\u9556-\u6C2A\u91D1\u5C01\u795E\u8DEF-2026", "\u62BD\u8C61\u5144\u59B9\u4FE9\u4E0D\u8BED-\u4E00\u5473\u62FF\u5927\u54E5\u989C\u9762\u626B\u5730\u7B2C\u4E8C\u5B63-2026", "\u62D2\u7EDD\u56E2\u5BA0\u4ECE\u5927\u5C0F\u59D0\u5F00\u59CB-2026", "\u62D4\u523A-2026", "\u62DB\u4E2A\u4E5E\u4E10\u5F53\u592B\u5A7F-\u4ED6\u7ADF\u662F\u6EE1\u7EA7\u795E\u660E-2026", "\u62DC\u6258\u4E86\u5076\u50CF\u516C\u4E3B-2026", "\u62DC\u6258\u4E86\u51B0\u7BB12-2024", "\u62E3\u9009\u7B2C\u516D\u5B63-2026", "\u62E8\u4E71\u884C\u52A8-\u7535\u5F71\u89E3\u8BF4-2026", "\u6349\u8FF7\u85CF-0\u79D2\u524D\u7684\u5973\u53CB-2026", "\u6361\u4E2A\u5C71\u795E\u5F53\u592B\u541B-2026", "\u6361\u6765\u7684\u53E4\u4EE3\u5927\u5C06\u519B-2026", "\u6362\u5AC1\u6743\u81E3\u6708\u7167\u6F9C\u5DDD-2026", "\u638C\u751F-\u8427\u5E9C\u5927\u5C0F\u59D0\u5979\u540D\u6EE1\u4EAC\u57CE\u7B2C\u4E94\u5B63-2026", "\u642C\u7A7A\u5168\u5BB6-\u548C\u79BB\u90A3\u5929\u6211\u6FC0\u6D3B\u4E86\u7A7A\u95F4-2026", "\u642C\u7A7A\u5168\u5BB6-\u548C\u79BB\u90A3\u5929\u6211\u6FC0\u6D3B\u4E86\u7A7A\u95F4\u7B2C\u4E8C\u5B63-2026", "\u6495\u6389\u4E56\u4E56\u5973\u7684\u5047\u9762-2026", "\u6500\u4EAC\u679D-\u4E00\u679D\u6625\u8272\u4E71\u4EAC\u5FC3-2026", "\u653B\u7565\u9519\u8BEF\u540E\u6211\u6210\u4E86\u9646\u5730\u795E\u4ED9-2026", "\u6545\u4E66\u65E7\u68A6-\u4E0D\u505A\u70AE\u7070-2026", "\u6548\u5E74\u51FA\u53D1\u5427-2025", "\u6587\u6B662026-2026", "\u65AF\u5BBE\u585E\u9A6C\u4FEE\u65AF\u7684\u6781\u9650\u6311\u6218-2026", "\u65AF\u7279\u83B1\u514B\u63A2\u6848\u96C6-\u5954\u8DD1\u7684\u575F\u5893-2026", "\u65B0\u4EBA\u6559\u7EC3\u91D1\u8F6F\u666F2-2026", "\u65B0\u5A5A\u591C\u548C\u592B\u541B\u95F4\u8C0D\u8FC7\u5BB6\u5BB6-2026", "\u65B0\u5A5A\u6709\u763E-\u5085\u603B\u7684\u5FC3\u5C16\u5BA0-2026", "\u65E0\u4E0A\u795E\u5E1D-2020", "\u65E0\u5FC3\u7684\u5A49\u901A-2026", "\u65E0\u654C\u8D22\u795E-2026", "\u65E0\u654C\u8D22\u795E-\u6211\u89C9\u9192\u4E86\u552F\u4E00\u9690\u85CF\u804C\u4E1A-2026", "\u65E0\u654C\u8D22\u795E-\u6211\u89C9\u9192\u4E86\u552F\u4E00\u9690\u85CF\u804C\u4E1A\u7B2C\u4E09\u5B63-2026", "\u65E0\u654C\u8D22\u795E-\u6211\u89C9\u9192\u4E86\u552F\u4E00\u9690\u85CF\u804C\u4E1A\u7B2C\u4E8C\u5B63-2026", "\u65E0\u8BED\u8868\u767D-2026", "\u65E5\u843D\u65F6\u5206\u8BF4\u7231\u4F602-2026", "\u65E5\u98DF\u65F6\u5206\u89C1\u4F60-2026", "\u65F6\u7A7A\u521B\u4E16\u7EAA-\u7535\u5F71\u89E3\u8BF4-2024", "\u6628\u65E5\u601D\u5FF5\u5982\u98CE-2026", "\u665A\u5439-\u7A7A\u809A\u8B1B\u5BB5\u591C-2019", "\u666F\u533A\u4E07\u671D\u5F55\u7B2C\u4E09\u5B63-2026", "\u6696\u6696\u7684\u5473\u9053-2025", "\u6697\u591C\u9022\u661F\u8FB0-2026", "\u66AE\u5149\u516C\u9986-2026", "\u66B4\u541B\u662F\u6211\u6551\u7684-2026", "\u66B4\u8E81\u5973\u4E3B\u60F9\u4E0D\u8D77-2026", "\u66FF\u5AC1\u738B\u5983-\u5999\u624B\u533B\u5FC3\u63FD\u98CE\u534E-2026", "\u6700\u5F3A\u5C0F\u5E08\u59B9\u4E94\u754C\u7B2C\u4E00-\u5929\u624D\u89C1\u5979\u90FD\u7834\u9632\u7B2C\u4E8C\u5B63-2026", "\u6708\u4E0B\u7409\u9676-2026", "\u6708\u6708\u517D\u4E16-2026", "\u6709\u4F60\u7684\u604B\u6B4C\u7B2C\u4E09\u5B63-2026", "\u6709\u7231\u6211\u4EEC\u5E8A\u4E0A\u8C08-2026", "\u6715\u7684\u5A18\u5A18\u8033\u529B\u6B20\u4F73-2026", "\u671D\u534E\u66AE\u73A5\u4E24\u4E16\u7B3A-2026", "\u672B\u4E16\u88AB\u629B\u5F03-\u6E29\u8F6F\u73AB\u7470\u6CA6\u4E3A\u4ED6\u5FC3\u5C16\u504F\u5BA0-2026", "\u672C\u5EA7\u662F\u6765\u5EA6\u5047\u7684-2026", "\u6731\u5899\u79D8\u8BED\u6545\u4EBA\u6765-2026", "\u673A\u795E\u6218\u961F-2026", "\u6740\u622E\u5FAA\u73AF-\u7535\u5F71\u89E3\u8BF4-2025", "\u6765\u81EA\u8FDC\u65B9-2026", "\u6781\u901F\u6C42\u751F-\u7535\u5F71\u89E3\u8BF4-2024", "\u6797\u5411\u5357\u7A7F\u8D8A\u4E03\u96F6-2026", "\u6797\u5BB6\u5AB3\u5987\u4E0D\u597D\u60F92-2026", "\u67AA\u9E23\u60C5\u8D77-2026", "\u67AD\u5251\u7167\u96EA-2026", "\u67D3\u5D07\u5C71-\u771F\u5343\u91D1\u5979\u6587\u6B66\u53CC\u5168-2026", "\u6821\u9738\u4ED6\u8D85\u751C-2026", "\u69D0\u98CE\u7B2C\u4E00\u5B63-2026", "\u6A31\u7B0B-2026", "\u6B27\u8036\u4E00\u7EA7\u68D2-2026", "\u6B32\u671B\u7684\u9677\u96312026-2026", "\u6B63\u4E49\u8054\u76DF-\u65E0\u9650\u5730\u7403\u5371\u673A-\u4E0A-\u7535\u5F71\u89E3\u8BF4-2024", "\u6B63\u4E49\u8054\u76DF-\u65E0\u9650\u5730\u7403\u5371\u673A-\u4E0B-\u7535\u5F71\u89E3\u8BF4-2024", "\u6B63\u4E49\u8054\u76DF-\u65E0\u9650\u5730\u7403\u5371\u673A-\u4E2D-\u7535\u5F71\u89E3\u8BF4-2024", "\u6B64\u523B\u7684\u751F\u6D3B-2026", "\u6B64\u53BB\u8E0F\u5929\u9619-\u53CC\u9A84\u6380\u5929\u5C40\u7B2C\u4E8C\u5B63-2026", "\u6B64\u751F\u4E00\u5FF5\u5C71\u6CB3-\u4E00\u5FF5\u60C5\u6DF1-2026", "\u6B64\u751F\u8981\u53BB\u7684100\u4E2A\u5730\u65B9\u7B2C2\u5B63-2026", "\u6B66\u795E\u4E3B\u5BB0-2020", "\u6B7B\u4EA1\u5305\u88F9-\u7535\u5F71\u89E3\u8BF4-2024", "\u6B7B\u56DA\u8425\u6740\u654C\u5C31\u80FD\u52A0\u70B9-2026", "\u6B7B\u5BF9\u5934\u6821\u82B1\u7ADF\u662F\u6211\u7F51\u604B\u5973\u53CB-2026", "\u6B7B\u5BF9\u5934\u6821\u82B1\u7ADF\u662F\u6211\u7F51\u604B\u5973\u53CB\u7B2C\u4E8C\u5B63-2026", "\u6C38\u591C\u4E4B\u738B-2026", "\u6C42\u5A07-2026", "\u6C88\u67E0\u5947\u9047\u8BB0\u6C88\u67E0\u4F20\u7B2C\u4E00\u5B63-2026", "\u6CD5\u8B66\u5C0F\u961F\u7B2C\u4E8C\u5B63-2026", "\u6D1B\u662D\u96EA\u4F20-2026", "\u6D41\u6D6A\u732B\u65AF\u79D1\u8482-2026", "\u6D41\u79BB\u6E21\u70FD\u5E74-\u62FE\u5149\u85CF\u9F99-2026", "\u6D59BA-\u4E49\u4E4C82-80\u5609\u517420261202-0", "\u6D59BA-\u4E91\u548C74-85\u82CD\u535720261202-0", "\u6D59BA-\u5B81\u6CE275-91\u6E56\u5DDE20261202-0", "\u6D59BA-\u5B81\u6D77VS\u91D1\u534E20261205-0", "\u6D59BA-\u5B89\u5409VS\u4F59\u59DA20261204-0", "\u6D59BA-\u666E\u9640VS\u53F0\u5DDE20261204-0", "\u6D59BA-\u6D77\u5B81VS\u8BF8\u66A820261205-0", "\u6D59BA-\u8862\u5DDEVS\u7389\u73AF20261205-0", "\u6E58\u8D85\u51B3\u8D5B-\u957F\u6C99\u961FVS\u6E58\u6F6D\u961F20261205-0", "\u6EE1\u7EA7\u8001\u7956\u91CD\u751F\u771F\u5343\u91D1-\u70B8\u7FFB\u4FEE\u4ED9\u754C-2026", "\u6FC0\u6D3B\u7F8E\u98DF\u6CBB\u6108\u7CFB\u7EDF\u6211\u9760\u6446\u644A\u706B\u904D\u4E86\u6574\u5EA7\u57CE\u5E02\u4E8C-2026", "\u7075\u5951\u6E21\u53CC\u83B2-2026", "\u7075\u6B66\u5927\u9646-2024", "\u707E\u5E74\u56E2\u5BA0-\u798F\u5B9D\u5E26\u5168\u5BB6\u987F\u987F\u5403\u8089-2026", "\u70BC\u6C14\u5341\u4E07\u5E74-2023", "\u7231-\u56DE\u5BB6\u4E4B\u4E09\u4EE3\u540C\u7CD6\u56FD\u8BED-2026", "\u7231-\u56DE\u5BB6\u4E4B\u4E09\u4EE3\u540C\u7CD6\u7CA4\u8BED-2026", "\u7231\u60C5\u6765\u4E862026-2026", "\u7231\u7684\u70D9\u5370-2026", "\u7236\u6BCD\u79BB\u4E16-\u9EC4\u6BDB\u5F1F\u5F1F\u4F9B\u6211\u4E0A\u5927\u5B66-2026", "\u7239\u7239\u5165\u8D58\u6211\u66B4\u5BCC\u5566-2026", "\u7279\u6B8A\u5BB6\u4E16-2026", "\u72C2\u4EBA\u65E5\u8BB0-2026", "\u72EC\u4E00\u65E0\u4E8C\u7684\u6D6A\u6F2B-2026", "\u72FC\u4EBA\u67402024-\u7535\u5F71\u89E3\u8BF4-2024", "\u730E\u6BD2\u98CE\u66B42-2026", "\u730E\u8840\u884C\u52A8-\u7535\u5F71\u89E3\u8BF4-2024", "\u730E\u9B54\u4EBA-\u8001\u9F20\u76D7\u8D3C\u56E2-\u7535\u5F71\u89E3\u8BF4-2025", "\u732A\u732A\u4FA0\u4E4B\u7ADE\u901F\u5C0F\u82F1\u96C411-2026", "\u7384\u95E8\u8001\u7956\u5F52\u6765-\u88AB\u795E\u517D\u5D3D\u5B50\u4EEC\u56E2\u5BA0\u4E86-2026", "\u7389\u788E\u53CC\u59DD\u9519-2026", "\u73AB\u7470\u9501\u592B-\u4ECE\u96E8\u591C\u76F8\u6551\u5230\u4F59\u751F\u76F8\u5B88-2026", "\u73B0\u4EE3\u5408\u79DF-\u6211\u4E0E\u5973\u5E1D\u7684\u5FEB\u4E50\u751F\u6D3B-2026", "\u73B0\u5728\u5C31\u51FA\u53D1\u7B2C4\u5B63-2026", "\u7529\u4E86\u5F71\u5E1D\u540E\u6211\u88AB\u5085\u5148\u751F\u7F20\u4E0A\u4E86-2026", "\u7531\u4F60\u4E3B\u52A8\u543B\u6211\u5427-2026", "\u7537\u4EC6\u9999\u997D\u997D-\u53EA\u60F3\u505A\u4E13\u4E1A\u8DDF\u73ED\u7684\u6211\u5374\u6210\u4E86\u5973\u4E3B-2026", "\u7537\u751F\u5973\u751F\u5411\u524D\u51B2-2023", "\u758D\u5BB6\u98CE\u4E91-2026", "\u75AF\u4E2B\u5934\u4E0E\u82B1\u8584\u5C11-\u516D\u5B9D\u52A9\u653B-2026", "\u75AF\u5A18\u7FFB\u8EAB-\u7A7F\u8D8A\u5BA0\u5D3D\u7B2C\u4E5D\u5B63-2026", "\u75BE\u98CE\u52B2\u8349-2026", "\u75C5\u9662\u5C38\u5F55-\u7535\u5F71\u89E3\u8BF4-2026", "\u767D\u5FC3\u6C34\u9274-2026", "\u767E\u53D8\u667A\u591A\u661F-2023", "\u767E\u5BB6\u8BB2\u575B-2001", "\u7687\u5E1D\u6C42\u6211\u522B\u5173\u7535\u8111-2026", "\u76DB\u5510\u65E0\u90AA-2026", "\u76F2\u773C\u9A6D\u8BE1\u5E08-2026", "\u76F8\u9022\u5728\u5927\u9662-2026", "\u771F\u5343\u91D1\u53EA\u60F3\u5B89\u9759\u5403\u7B0B-2026", "\u771F\u5343\u91D1\u662F\u571F\u532A-\u6EE1\u671D\u6587\u6B66\u614C\u4E86-2026", "\u771F\u8BDD\u5492\u60F9\u7978-\u5BFF\u5BB4\u75AF\u72C2\u7206\u5927\u74DC-2026", "\u7766\u6816\u5996\u4E8B\u7B2C\u4E00\u5B63-2026", "\u786C\u6838\u519C\u5973\u5E26\u5D3D\u79CD\u7530-2026", "\u78B0\u649E\u641C\u67E5\u7EBF\u7B2C\u4E8C\u5B63-2026", "\u795E\u4E4B\u73E0-2026", "\u795E\u533B\u6BD2\u5983-2026", "\u798F\u661F\u7476\u7476\u5FC3\u58F0\u7206\u4E86\u6EE1\u671D\u6587\u6B66\u90FD\u5403\u74DC-2026", "\u798F\u6EE1\u76C8-\u6444\u653F\u738B\u5E9C\u7684\u9526\u9CA4\u5C0F\u738B\u5983-2026", "\u7A77\u9B3C\u5B97\u95E8\u522B\u54ED\u8BDD\u75E8\u5C0F\u5E08\u59B9\u5E26\u4F60\u4EEC\u66B4\u5BCC-2026", "\u7A7F\u4E66\u4E5D\u6B21-\u5973\u914D\u89C9\u9192\u5728\u7EBF\u6253\u8138-2026", "\u7A7F\u4E66\u540E\u6211\u5929\u5929\u558A-\u5FAE\u81E3\u4E0D\u6562-2026", "\u7A7F\u4E66\u540E\u6211\u653B\u7565\u4E86\u6743\u81E3\u9996\u8F85\u7B2C\u4E00\u5B63-2026", "\u7A7F\u4E66\u5927\u5C0F\u59D0\u4ECA\u5929\u4E5F\u5728\u6CBB\u6108\u7231\u4EBA\u7B2C\u4E8C\u5B63-2026", "\u7A7F\u4E66\u5973\u914D\u7537\u4E3B\u504F\u7231\u6211-2026", "\u7A7F\u4E66\u6284\u5BB6\u5723\u65E8\u7838\u95E8\u65F6\u5168\u5BB6\u7A81\u7136\u542C\u89C1\u4E86\u6211\u7684\u5FC3\u58F0-2026", "\u7A7F\u6210\u5080\u5121\u7687\u5E1D\u6715\u8981\u6574\u987F\u671D\u5802-2026", "\u7A7F\u6210\u5927\u9F84\u4E2B\u9B1F\u540E\u6211\u6512\u94B1\u8DD1\u8DEF-2026", "\u7A7F\u6210\u604B\u7231\u8111\u5973\u914D-\u6211\u628A\u5C06\u519B\u5E9C\u5E26\u504F\u4E86\u5440-2026", "\u7A7F\u6210\u6743\u81E3\u5AE1\u5973-\u6211\u672C\u8272\u51FA\u6F14-\u5973\u914D\u6211\u9006\u5929\u6539\u547D-2026", "\u7A7F\u6210\u70AE\u7070\u5973\u914D-\u6211\u88AB\u53CD\u6D3E\u56E2\u5BA0\u4E86-2026", "\u7A7F\u8FDB\u5C0F\u8BF4-\u6211\u504F\u4E0D\u6309\u5267\u672C\u6B7B-2026", "\u7A7F\u8FDB\u81EA\u5DF1\u5199\u7684\u4E66\u91CC\u662F\u4EC0\u4E48\u4F53\u9A8C-2026", "\u7AA5\u89C1\u4F17\u4EBA\u524D\u7A0B-\u6211\u6361\u6F0F\u672A\u6765\u6743\u81E3-2026", "\u7B11\u63A2\u592A\u5E73\u9547-2026", "\u7B2C\u4E09\u8C03\u89E3\u5BA4-2011", "\u7B2C\u4E8C\u4E2A\u4FE1\u53F7-2026", "\u7B2C\u4E94\u540D\u53D1\u5BB6-2026", "\u7B2C\u5341\u56DB\u4FEE\u6B63\u6848-2026", "\u7B39\u6795-2026", "\u7C89\u5DF7\u8BB0-2026", "\u7CFB\u7EDF\u52A0\u8EAB-\u672C\u795E\u5B50\u5C31\u662F\u65E0\u654C-2026", "\u7CFB\u7EDF\u8981\u6211\u6B7B-\u6211\u504F\u8981\u6D3B\u5230\u5927\u7ED3\u5C40-2026", "\u7D20\u63CF\u603B\u52A8\u5458-\u7535\u5F71\u89E3\u8BF4-2024", "\u7EC8\u5C40\u65E5\u8BB0-\u6211\u7ED9\u81EA\u5DF1\u5199\u5916\u6302-2026", "\u7EC8\u5C40\u65E5\u8BB0-\u6211\u7ED9\u81EA\u5DF1\u5199\u5916\u6302\u7B2C\u4E8C\u5B63-2026", "\u7EC8\u7ED3\u65F6\u5206-\u7535\u5F71\u89E3\u8BF4-2023", "\u7ED1\u5B9A\u4EA4\u6613\u7CFB\u7EDF-\u6C11\u5BBF\u7206\u706B\u8D5A\u9EBB\u4E86\u7B2C\u4E00\u5B63-2026", "\u7ED1\u5B9A\u4EA4\u6613\u7CFB\u7EDF-\u6C11\u5BBF\u7206\u706B\u8D5A\u9EBB\u4E86\u7B2C\u4E8C\u5B63-2026", "\u7ED3\u5A5A\u8BC1-\u8FD9\u6CE2\u6211MVP-2026", "\u7EDD\u54C1\u5546\u8D29-\u4ECE\u6446\u644A\u5F00\u59CB\u65E0\u654C-2026", "\u7EFC\u827A\u5927\u96C6\u5408-2001", "\u7EFF\u690D\u4FA6\u63A2-2026", "\u7F8E\u4EBA\u75AF\u9AA8\u4E4B\u4E00\u75AF\u5230\u5E95\u7B2C\u4E8C\u5B63-2026", "\u7F8E\u51E4\u6709\u7EA6-2004", "\u7F8E\u98DF\u65B0\u95FB\u62A5\u9053-2024", "\u8046\u4E07\u7269\u5168\u5B63\u5B8C\u7ED3\u7248-2026", "\u80B2\u79CD\u5E08-\u7535\u5F71\u89E3\u8BF4-2026", "\u80CE\u73E0\u4F20\u7B2C\u5341\u516D\u5B63-2026", "\u827A\u672F\u8B66\u63A2-2026\u5723\u8BDE\u7279\u522B\u7BC7-2026", "\u82AC\u6069\u5947\u9047\u8BB0-2008", "\u82B1\u4E1D\u53C2\u8D5B\u4F5C\u906D\u635F-\u51B7\u9759\u4F9D\u89C4\u5904\u7406-2026", "\u82B1\u6735\u76DB\u5F00-2026", "\u82B1\u7532\u5C11\u5E74\u4E4B\u534A\u719F\u670B\u53CB-2026", "\u82CF\u4EB2\u89E3\u54D1\u4E4B\u9AD8\u51B7\u6821\u8349\u7231\u4E0A\u6211-2026", "\u82E6\u6DA9\u4E4B\u5473-\u7535\u5F71\u89E3\u8BF4-2025", "\u82F1\u8D85\u8054\u8D5B-\u4F2F\u6069\u8305\u65AFVS\u5E03\u83B1\u987F20261203-0", "\u82F1\u8D85\u8054\u8D5B-\u4F2F\u6069\u8305\u65AFVS\u8D6B\u5C14\u57CE20261205-0", "\u82F1\u8D85\u8054\u8D5B-\u5207\u5C14\u897FVS\u5229\u7269\u6D6620261205-0", "\u82F1\u8D85\u8054\u8D5B-\u5207\u5C14\u897FVS\u6C34\u6676\u5BAB20261203-0", "\u82F1\u8D85\u8054\u8D5B-\u5229\u5179\u8054VS\u4F0A\u666E\u65AF\u7EF4\u594720261205-0", "\u82F1\u8D85\u8054\u8D5B-\u5229\u7269\u6D66VS\u6851\u5FB7\u517020261203-0", "\u82F1\u8D85\u8054\u8D5B-\u5E03\u4F26\u7279\u798F\u5FB7VS\u66FC\u57CE20261206-0", "\u82F1\u8D85\u8054\u8D5B-\u5E03\u4F26\u7279\u798F\u5FB7VS\u963F\u68EE\u7EB320261203-0", "\u82F1\u8D85\u8054\u8D5B-\u6258\u7279\u7EB3\u59C6\u70ED\u523AVS\u5BCC\u52D2\u59C620261204-0", "\u82F1\u8D85\u8054\u8D5B-\u66FC\u57CEVS\u5229\u5179\u805420261203-0", "\u82F1\u8D85\u8054\u8D5B-\u66FC\u8054VS\u8003\u6587\u578220261206-0", "\u82F1\u8D85\u8054\u8D5B-\u7EBD\u5361\u65AF\u5C14\u8054VS\u66FC\u805420261203-0", "\u82F1\u8D85\u8054\u8D5B-\u8003\u6587\u5782VS\u4F0A\u666E\u65AF\u7EF4\u594720261202-0", "\u82F1\u8D85\u8054\u8D5B-\u8BFA\u4E01\u6C49\u68EE\u6797VS\u5E03\u83B1\u987F20261206-0", "\u82F1\u8D85\u8054\u8D5B-\u8D6B\u5C14\u57CEVS\u8BFA\u4E01\u6C49\u68EE\u679720261203-0", "\u82F1\u8D85\u8054\u8D5B-\u963F\u65AF\u987F\u7EF4\u62C9VS\u57C3\u5F17\u987F20261203-0", "\u82F1\u8D85\u8054\u8D5B-\u963F\u65AF\u987F\u7EF4\u62C9VS\u6C34\u6676\u5BAB20261205-0", "\u8352\u5E74\u8D58\u5A7F-\u6211\u5AB3\u5987\u529B\u5927\u65E0\u7A77-2026", "\u8352\u8BDE\u795E\u8BDD-\u7535\u5F71\u89E3\u8BF4-2025", "\u83AB\u8A00\u5FC3\u52A8\u665A-\u6B64\u751F\u7231\u4F60-2026", "\u83BD\u6751\u957F\u516C\u4E3B\u7684\u5F1F\u5F1F\u4EEC-2026", "\u840C\u5B9D\u6765\u88AD-\u4EB2\u7231\u7684\u55B5\u5B9D\u8D1D-2026", "\u843D\u699C\u6743\u81E3-2026", "\u8499\u9762\u6B4C\u738B-\u9EC4\u91D1\u9762\u5177-2026", "\u84C4\u610F\u9010\u98CE-\u90FD\u766B\u70B9\u597D\u7B2C\u4E8C\u5B63-2026", "\u8721\u7B14\u5C0F\u65B02026-1992", "\u88AB\u5BB6\u65CF\u629B\u5F03-\u6211\u89C9\u9192\u4E5D\u4EBF\u5C5E\u6027\u70B9\u7B2C\u4E8C\u5B63-2026", "\u88AB\u9AD8\u5CAD\u5927\u4F6C\u53CD\u9493\u4E86-2026", "\u88C5\u5907\u6211\u6700\u5F3A-2026", "\u88C5\u7A77\u76F8\u4EB2\u7B2C100\u6B21-\u5A36\u56DE\u7CBE\u795E\u5C0F\u59B9-2026", "\u88F4\u5C11\u7684\u5C0F\u8FA3\u6912-2026", "\u897F\u7532\u8054\u8D5B-\u6851\u5766\u5FB7\u7ADE\u6280VS\u62C9\u79D1\u9C81\u5C3C\u4E9A20261205-0", "\u897F\u7532\u8054\u8D5B-\u6BD4\u5229\u4E9A\u96F7\u4E9A\u5C14VS\u7687\u5BB6\u793E\u4F1A20261206-0", "\u89C1\u4F60\u5982\u5F52-2026", "\u89E3\u7ED1\u7CFB\u7EDF-\u6211\u9009\u62E9\u548C\u79BB-2026", "\u89E6\u78B0\u6211-\u7535\u5F71\u89E3\u8BF4-2025", "\u8A79\u59C6\u58EB\u51FA\u8D70\u6599\u7406-2022", "\u8BB8\u4F60\u5411\u9633-2026", "\u8BE1\u57DF\u795E\u7586-2026", "\u8BE1\u5F02\u5BBF\u820D-\u6211\u771F\u751F\u5B58\u4E0B\u6765\u4E86\u7B2C\u4E09\u5B63-2026", "\u8BE1\u706F\u7A83\u547D\u5F55-2026", "\u8BEF\u5165\u6EE1\u7EA7\u5927\u795E\u5BBF\u820D-\u6211\u6210\u4E86\u56E2\u5BA0\u7B2C\u4E09\u5B63-2026", "\u8C01\u6740\u4E86\u94F6\u884C\u5BB6\u7684\u9057\u5B40-2026", "\u8C46\u8150\u5988\u5988-2025", "\u8D27\u5728\u4EBA\u5728-\u516C\u5B50\u522B\u6302-2026", "\u8D35\u59BE\u96BE\u5BA0-2026", "\u8D64\u88F8\u88F8\u7684\u4EBA\u4EEC-2026", "\u8D85\u7EA7\u7EA2\u4EBA\u699C-2010", "\u8D8A\u754C-\u7537\u53CB\u4E0D\u8BB8\u59D0\u59D0\u559D\u51B0\u5564\u9152-2026", "\u8DB3\u603B\u676F\u7B2C\u4E8C\u8F6E-\u591A\u4F5BVS\u83B1\u65AF\u7279\u57CE20261206-0", "\u8DB3\u603B\u676F\u7B2C\u4E8C\u8F6E-\u5DF4\u7F57VS\u57FA\u5FB7\u660E\u65AF\u727920261206-0", "\u8DB3\u603B\u676F\u7B2C\u4E8C\u8F6E-\u6E29\u4F2F\u5C3C\u9547VS\u5E03\u62C9\u798F\u5FB7\u57CE20261205-0", "\u8DDF\u7740\u4E66\u672C\u53BB\u65C5\u884C-2024", "\u8DDF\u98CE\u65C5\u884C\u56E2-2026", "\u8DE8\u4E07\u754C\u7A7F\u68AD-\u7B2C\u56DB\u5B63-2026", "\u8DE8\u7269\u79CD\u76F8\u4EB2-\u6211\u8FDE\u591C\u625B\u7740\u51B0\u5C71\u8DD1\u8DEF-2026", "\u8F6C\u751F\u6210\u54E5\u5E03\u6797\u6709\u95EE\u9898\u5417-2026", "\u8F6C\u751F\u8D35\u65CF\u51ED\u9274\u5B9A\u6280\u80FD\u626D\u8F6C\u4EBA\u751F\u7B2C\u4E09\u5B63-2026", "\u8FD9\u9897\u6A58\u5B50\u7CD6\u85CF\u4E86\u4E94\u5E74-2026", "\u8FDE\u7406\u52AB-2026", "\u9003\u8352\u7F8E\u4EBA\u624B\u63E1\u7A7A\u95F4-\u50B2\u5A07\u738B\u7237\u8D56\u7740\u4E0D\u8D70\u4E863-2026", "\u9006\u5929\u81F3\u5C0A-2021", "\u9006\u6C5F\u6E56-\u7B2C\u4E00\u5B63-2026", "\u901A\u900F\u638C\u5BB6\u4E0D\u85CF\u950B-\u592B\u59BB\u540C\u5FC3\u62A4\u4EB2\u7F182-2026", "\u901F\u901A\u6E38\u620F\u526F\u672C\u5168\u7403\u8EB2\u732B\u732B\u5230\u5E95\u8C01\u624D\u662F\u8BE1\u5F02\u554A-2026", "\u9047\u68E0\u65B9\u77E5\u6D89-\u7B2C\u4E8C\u5B63\u5B8C\u7ED3\u7BC7-2026", "\u9065\u8FDC\u4E4B\u5904-\u7535\u5F71\u89E3\u8BF4-2024", "\u906E\u5929\u52A8\u753B\u7248-2023", "\u90A3\u6751\u90A3\u4EBA\u90A3\u50BB\u74DC\u4E4B\u597D\u4E8B\u82B1\u751F-2026", "\u90FD\u8BF4\u5B8B\u74F7\u4E56-\u795D\u781A\u94EE\u72E0\u72E0\u683D-2026", "\u91CD\u56DE\u517D\u4E16-\u6211\u88AB\u72FC\u738B\u72EC\u5BA0-2026", "\u91CD\u7EC4\u5BB6\u5EAD\u5F00\u542F\u6211\u7684\u5168\u65B0\u4EBA\u751F-2026", "\u91CD\u9022\u65F6\u524D\u592B\u54E5\u6B63\u7ED9\u6211\u4E0A\u575F-2026", "\u91CD\u9022\u65F6\u7684\u5047\u53D1\u4E0B-\u85CF\u7740\u5F53\u5E74\u79BB\u522B\u7684\u771F\u76F8-2026", "\u91CE\u4EBA\u592B\u541B\u522B\u6015-\u6211\u5E26\u767E\u517D\u517B\u5BB6-2026", "\u9488\u7EBF\u7F18-2026", "\u9519\u4F4D\u4EBA\u751F-\u771F\u5343\u91D1\u643A\u53CC\u5B9D\u98D2\u7206\u5168\u57CE-2026", "\u9519\u5AC1\u592A\u5B50\u5403\u5927\u74DC-\u5E26\u504F\u540E\u5BAB\u7B11\u54C8\u54C8\u7B2C\u4E00\u5B63-2026", "\u9540\u91D1\u65F6\u4EE3\u7B2C\u56DB\u5B63-2026", "\u9547\u9B54\u53F8-\u65A9\u5996\u5C31\u80FD\u7206\u8BCD\u6761\u7B2C\u4E8C\u5B63-2026", "\u957F\u590F\u8BB0\u4E8B-\u9003\u8352\u7A7A\u95F4\u517B\u5168\u5BB6-2026", "\u957F\u590F\u8BB0\u4E8B\u5F55-2026", "\u957F\u76F8\u601D\u516E\u957F\u76F8\u5FC6-2026", "\u95F9\u7740\u73A9-2022", "\u9634\u5DEE\u4F11\u5047\u8D74\u4EBA\u95F4-2026", "\u96CD\u738B\u5983-2026", "\u96EA\u843D\u5317\u7586\u679D\u4E0A\u8605\u7B2C\u4E00\u5B63-2026", "\u9752\u4E0E\u78A7-2026", "\u9752\u4E4B\u7BB1\u7B2C\u4E8C\u5B63-2026", "\u9752\u6885\u7422\u7389-2026", "\u975E\u53BB\u4E0D\u53EF\u7684\u5580\u7EB3\u65AF-2026", "\u975E\u5E38\u5F8B\u5E08\u5357\u7530\u5357-2026", "\u975E\u6BD4\u5BFB\u507F-2026", "\u9760\u5C71\u5C6F\u7EAA\u4E8B-2026", "\u97F3\u4E50\u7F18\u8BA1\u52123-2026", "\u9876\u7EA7\u535A\u5BFC-\u91CD\u751F\u6210\u4E3A\u7814\u4E00\u89C4\u57F9\u751F\u7B2C\u4E00\u5B63-2026", "\u987E\u5C11-\u4F60\u653B\u7565\u9519\u4EBA\u4E86-2026", "\u98CE\u4E91\u518D\u8D77\u4E4B\u7834\u6653\u8FFD\u51F6-2026", "\u98DE\u884C\u5609\u5BBE-2026", "\u98DF\u5C1A\u73A9\u5BB6-2007", "\u9965\u997F\u6E38\u620F-2016", "\u9A6F\u517B\u5B88\u5219-2026", "\u9A7C\u9A7C\u7684\u4E59\u6E38\u653B\u7565\u7B2C\u4E09\u5B63-2026", "\u9A91\u58EB\u7684\u6218\u4E89-\u7535\u5F71\u89E3\u8BF4-2025", "\u9AA4\u96E82026-2026", "\u9AA8\u54E8\u4E3A\u76DF-2026", "\u9AA8\u54E8\u58F0\u8D77-2026", "\u9AD8\u51B7\u5B66\u795E\u7684\u6697\u604B\u5FC3\u58F0\u85CF\u4E0D\u4F4F\u4E86-2026", "\u9AD8\u51B7\u72FC\u4E3B-\u4ED6\u7236\u51ED\u5B50\u8D35-2026", "\u9AD8\u5A01\u6E7E\u8C0B\u6740\u6848-2026", "\u9B54\u5C0A\u554A\u9B54\u5C0A\u4E4B\u9B54\u5C0A\u5927\u4EBA\u604B\u7231\u8111-2026", "\u9B54\u6CD5\u59D0\u59B9\u9732\u9732\u4E0E\u8389\u83892-2026", "\u9B54\u6CD5\u5C11\u5973\u80B2\u6210\u8BA1\u5212restart-2026", "\u9B54\u76D2-\u9690\u55BB-\u7535\u5F71\u89E3\u8BF4-2023", "\u9B54\u95E8\u6742\u5F79-\u9760\u5438\u6536\u526F\u4F5C\u7528\u5F00\u59CB\u65E0\u654C-2026", "\u9E21\u76AE\u7599\u76292015-\u7535\u5F71\u89E3\u8BF4-2015", "\u9ED1\u53D1\u9B54\u5973-\u5979\u5BCC\u53EF\u654C\u56FD\u7B2C\u4E09\u5B63-2026", "\u9ED1\u6697\u53EC\u5524\u5E08\u5728\u5730\u4E0B\u604B\u7231\u4E2D-2026", "\u9F99\u6C14\u9547\u671D-\u91CD\u751F\u53CD\u6D3E\u5931\u6548-2026"];

// watch/[slug].ts
var KIND_LABEL = {
  tv: "\u5267\u96C6",
  movie: "\u7535\u5F71",
  short: "\u77ED\u5267",
  anime: "\u52A8\u6F2B",
  variety: "\u7EFC\u827A"
};
var shellCache = null;
var indexCache = null;
var chunkCache = /* @__PURE__ */ new Map();
var posterUrl = /* @__PURE__ */ __name((p, size = "w342") => {
  if (!p) return "/favicon.svg";
  if (p.startsWith("http")) return `/img/ext?u=${encodeURIComponent(p)}`;
  return `/img/tmdb/${size}/${p}`;
}, "posterUrl");
var shell = /* @__PURE__ */ __name(async (env) => {
  if (shellCache) return shellCache;
  const first = static_slugs_default[0];
  if (!first) return null;
  const res = await env.ASSETS.fetch(new URL(`https://internal/watch/${first}/`));
  if (!res.ok) return null;
  shellCache = await res.text();
  return shellCache;
}, "shell");
var chunkOf = /* @__PURE__ */ __name(async (env, url, slug) => {
  if (!indexCache) {
    const res = await env.ASSETS.fetch(new URL("/lib/index.json", url));
    if (!res.ok) return null;
    indexCache = JSON.parse(await res.text());
  }
  const id = indexCache[slug];
  if (id === void 0) return null;
  let rows = chunkCache.get(id);
  if (!rows) {
    const res = await env.ASSETS.fetch(new URL(`/lib/chunk-${id}.json`, url));
    if (!res.ok) return null;
    rows = JSON.parse(await res.text());
    chunkCache.set(id, rows);
  }
  return rows.find((t) => t.slug === slug) ?? null;
}, "chunkOf");
var esc = /* @__PURE__ */ __name((s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), "esc");
var related = /* @__PURE__ */ __name((t, chunk) => {
  const same = chunk.filter((x) => x.slug !== t.slug && (x.kind === t.kind || x.region === t.region));
  return same.slice(0, 6);
}, "related");
var renderMain = /* @__PURE__ */ __name((t, chunk, site) => {
  const kindLabel = KIND_LABEL[t.kind] ?? "\u5267\u96C6";
  const lines = (t.lines ?? []).filter((l) => l.episodes?.length);
  const maxEp = Math.max(1, t.episodes || lines.reduce((m, l) => Math.max(m, l.episodes.length), 1) || 1);
  const rel = related(t, chunk);
  const poster = posterUrl(t.poster, "w780");
  const payload = JSON.stringify(
    lines.map((l) => ({
      name: l.name,
      url: l.episodes[0]?.url ?? "",
      eps: Object.fromEntries(l.episodes.map((e) => [e.n, e.url]))
    }))
  ).replace(/</g, "\\u003c");
  const ld = JSON.stringify({
    "@context": "https://schema.org",
    "@type": t.kind === "movie" ? "Movie" : "TVSeries",
    name: t.name,
    alternateName: t.nameTw || void 0,
    url: `${site}/watch/${t.slug}`,
    image: t.poster?.startsWith("http") ? t.poster : void 0,
    datePublished: t.year ? `${t.year}-01-01` : void 0,
    genre: t.genres ?? [],
    inLanguage: "zh-Hans",
    description: t.synopsis || void 0
  }).replace(/</g, "\\u003c");
  const eps = Array.from({ length: Math.min(maxEp, 60) }, (_, i) => i + 1);
  return `
  <div class="crumb">
    <a href="/">\u9996\u9875</a><span>/</span>
    <a href="/${t.kind}">${kindLabel}</a><span>/</span>
    <span style="color:rgba(255,255,255,.7)">${esc(t.name)}</span>
  </div>

  <div class="stage" data-slug="${esc(t.slug)}" data-ep="1"
    data-name="${esc(t.name)}" data-nametw="${esc(t.nameTw ?? "")}"
    data-kind="${esc(t.kind)}" data-year="${esc(t.year ?? "")}"
    data-posterpath="${esc(t.poster)}" data-status="${esc(t.status ?? "")}">
    <video id="v" poster="${poster}" playsinline controls preload="metadata"></video>
    <div class="top">
      <span id="epNow">\u6B63\u7247 \xB7 \u7B2C 1 \u96C6</span>
      <span class="tools">
        <span id="st">\u5F85\u6A5F</span>
        <button id="fsBtn" aria-label="\u653E\u5927\u81F3\u5168\u87A2\u5E55" title="\u653E\u5927\uFF08\u5168\u87A2\u5E55\uFF09">\u26F6</button>
      </span>
    </div>
    <div class="msg" id="msg">\u9078\u64C7\u7DDA\u8DEF\u958B\u59CB\u64AD\u653E</div>
  </div>
  <div class="lines">
    <div class="lb">\u64AD\u653E\u7DDA\u8DEF</div>
    <div class="row" id="lineRow">
      ${lines.map((l, i) => `<button data-i="${i}" title="${esc(l.name)}"><span class="d"></span>${esc(l.name)}</button>`).join("")}
      <button id="routeBtn" title="\u5207\u63DB\u76F4\u9023 / \u4EE3\u7406" style="margin-left:auto"><span class="d"></span><span id="routeTxt">\u4EE3\u7406</span></button>
    </div>
  </div>
  <script type="application/json" id="lineData">${payload}<\/script>

  <div class="wtitle">
    <h1 data-tw="${esc(t.nameTw ?? "")}">${esc(t.name)}</h1>
    <div class="sub">
      ${t.rating ? `<span class="star">\u2605 ${t.rating.toFixed(1)}</span>` : ""}
      <span>${esc(t.year ?? "")}</span><span>\xB7</span>
      <span>${esc((t.genres ?? []).join(" \xB7 "))}</span>
      ${t.status ? `<span class="pill">${esc(t.status)}</span>` : ""}
      ${t.region ? `<span class="pill">${esc(t.region)}</span>` : ""}
      <span class="pill">${lines.length || 1} \u689D\u7DDA\u8DEF</span>
    </div>
    <p class="syn">${esc(t.synopsis ?? "")}</p>
    <div class="tagrow">
      ${(t.genres ?? []).map((g) => `<a href="/search?q=${encodeURIComponent(g)}">${esc(g)}</a>`).join("")}
      ${t.year ? `<a href="/${t.kind}">${esc(t.year)}</a>` : ""}
    </div>
    ${(t.director ?? []).length || (t.actors ?? []).length ? `<div class="castbox">
      ${(t.director ?? []).length ? `<p><span class="lab">\u5BFC\u6F14</span>${(t.director ?? []).map((d) => `<a href="/search?q=${encodeURIComponent(d)}">${esc(d)}</a>`).join("<i> / </i>")}</p>` : ""}
      ${(t.actors ?? []).length ? `<p><span class="lab">\u4E3B\u6F14</span>${(t.actors ?? []).slice(0, 8).map((a) => `<a href="/search?q=${encodeURIComponent(a)}">${esc(a)}</a>`).join("<i> / </i>")}</p>` : ""}
    </div>` : ""}
  </div>

  <div class="epbox">
    <div class="ephd"><h2>\u9009\u96C6</h2><span class="cnt">\u5171 ${maxEp} \u96C6</span></div>
    <div class="eps" id="eps">
      ${eps.map((n) => `<a href="/watch/${esc(t.slug)}?ep=${n}" data-n="${n}">${n}</a>`).join("")}
    </div>
  </div>

  <div class="sidebox" style="max-width:100%;margin-top:12px">
    <h3>\u76F8\u5173\u63A8\u8350</h3>
    ${rel.length ? rel.map((r) => `<a class="sitem" href="/watch/${esc(r.slug)}">
      <img src="${posterUrl(r.poster)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" />
      <span class="m"><span class="t" data-tw="${esc(r.nameTw ?? "")}">${esc(r.name)}</span>
      <span class="s">${esc(r.year ?? "")} \xB7 ${esc(r.status ?? "")}</span></span></a>`).join("") : ""}
  </div>

  <script type="application/ld+json">${ld}<\/script>
  <script>
    // \u52D5\u614B\u9801\u90FD\u8981\u884C Player \u908F\u8F2F \u2014 module script\uFF08hls.js\uFF09\u5DF2\u7531 layout \u6BBC\u8F09\u5165\uFF0C
    // \u5462\u5EA6\u53EA\u505A\u300C\u7B2C 1 \u96C6 URL \u63DB\u6210 ?ep= \u6307\u5B9A\u96C6\u300D\uFF0B \u9078\u96C6\u9023\u7D50 refresh
    (function () {
      var q = new URLSearchParams(location.search).get('ep');
      if (!q || q === '1') return;
      var slugEl = document.querySelector('.stage');
      var stage = slugEl;
      var slug = stage ? stage.dataset.slug : '';
      var data = JSON.parse((document.getElementById('lineData') || {}).textContent || '[]');
      for (var i = 0; i < data.length; i++) {
        var u = data[i].eps && data[i].eps[q];
        if (u) data[i].url = u;
        document.getElementById('lineData').textContent = JSON.stringify(data);
      }
      var now = document.getElementById('epNow');
      if (now) now.textContent = '\u6B63\u7247 \xB7 \u7B2C ' + q + ' \u96C6';
      document.querySelectorAll('.eps a[data-n]').forEach(function (a) {
        a.setAttribute('aria-current', a.getAttribute('data-n') === q ? 'true' : 'false');
      });
      stage.dataset.ep = q;
    })();
  <\/script>`;
}, "renderMain");
var onRequest = /* @__PURE__ */ __name(async (context) => {
  const { request, env, params } = context;
  const slug = decodeURIComponent(String(params.slug ?? ""));
  const url = new URL(request.url);
  if (static_slugs_default.includes(slug)) {
    const asset = await env.ASSETS.fetch(new URL(`https://internal/watch/${slug}/`));
    return asset;
  }
  const title = await chunkOf(env, url, slug);
  if (!title) {
    return env.ASSETS.fetch(new URL("https://internal/404.html"));
  }
  const s = await shell(env);
  if (!s) return env.ASSETS.fetch(new URL(`https://internal/watch/${slug}/`));
  const idx = indexCache?.[slug] ?? -1;
  const chunk = idx >= 0 ? chunkCache.get(idx) ?? [] : [];
  const main = renderMain(title, chunk, url.origin);
  let html = s.replace(/<title>.*?<\/title>/, `<title>${esc(title.name)} \u7EBF\u4E0A\u89C2\u770B \u2014 \u5267\u6C47 JUHUI</title>`).replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(title.synopsis || `${title.name} \u9AD8\u6E05\u7EBF\u4E0A\u89C2\u770B`)}"`).replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url.origin}/watch/${slug}"`).replace(/<main>([\s\S]*?)<\/main>/, `<main>${main}</main>`);
  return new Response(html, {
    headers: {
      "content-type": "text/html;charset=UTF-8",
      // 動態頁都 cache 一陣：同片重複訪問唔會逐次 render（edge cache）
      "cache-control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800"
    }
  });
}, "onRequest");

// img/[[path]].ts
var CORS2 = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,HEAD,OPTIONS"
};
var PRIVATE = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/
];
var WIDTHS = [185, 342, 500, 780, 1280];
var onRequestOptions2 = /* @__PURE__ */ __name(async () => new Response(null, { status: 204, headers: CORS2 }), "onRequestOptions");
var onRequestGet5 = /* @__PURE__ */ __name(async ({ request, env }) => {
  const url = new URL(request.url);
  const path = url.pathname;
  const cache = caches.default;
  if (path.startsWith("/img/tmdb/")) {
    const rest = path.slice("/img/tmdb/".length);
    const base = env.TMDB_BASE ?? "https://image.tmdb.org/t/p";
    return proxyImage(`${base}/${rest}`, cache, request);
  }
  if (path === "/img/ext" || path === "/img/ext/") {
    const raw = url.searchParams.get("u");
    if (!raw) return new Response("missing ?u=", { status: 400, headers: CORS2 });
    try {
      const t = new URL(raw);
      if (PRIVATE.some((re) => re.test(t.hostname))) throw new Error("private");
      return proxyImage(t.href, cache, request);
    } catch (e) {
      return new Response(`bad url: ${e.message}`, { status: 400, headers: CORS2 });
    }
  }
  if (path === "/img" || path === "/img/") {
    const key = url.searchParams.get("k");
    if (!key || key.includes("..")) return new Response("missing ?k=", { status: 400, headers: CORS2 });
    const width = pickWidth(url.searchParams.get("w"));
    if (!env.POSTERS) {
      if (!env.PUBLIC_R2_BASE) return new Response("no R2", { status: 404, headers: CORS2 });
      return proxyImage(`${env.PUBLIC_R2_BASE.replace(/\/$/, "")}/${key}`, cache, request, width);
    }
    const obj = await env.POSTERS.get(key);
    if (!obj) return new Response("not found", { status: 404, headers: CORS2 });
    const accept = request.headers.get("accept") ?? "";
    const format = accept.includes("image/avif") ? "avif" : accept.includes("image/webp") ? "webp" : "auto";
    const etag = `${obj.httpEtag}-${width}-${format}`;
    const baseHeaders = {
      ...CORS2,
      "cache-control": "public, max-age=31536000, immutable",
      vary: "Accept",
      etag
    };
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: baseHeaders });
    }
    const type = obj.httpMetadata?.contentType ?? "image/jpeg";
    if (type === "image/webp" && width >= 780 || format === "auto") {
      return new Response(obj.body, { headers: { ...baseHeaders, "content-type": type } });
    }
    try {
      const pub = (env.PUBLIC_R2_BASE ?? "").replace(/\/$/, "");
      if (!pub) throw new Error("no base");
      const res = await fetch(`${pub}/${key}`, {
        cf: { image: { width, quality: 78, format, fit: "cover", metadata: "none" } }
      });
      if (!res.ok) throw new Error(String(res.status));
      return new Response(res.body, {
        headers: { ...baseHeaders, "content-type": res.headers.get("content-type") ?? "image/webp" }
      });
    } catch {
      return new Response(obj.body, { headers: { ...baseHeaders, "content-type": type } });
    }
  }
  return new Response("not found", { status: 404, headers: CORS2 });
}, "onRequestGet");
function pickWidth(v) {
  const n = Math.min(1600, Math.max(100, Number(v) || 342));
  return WIDTHS.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
}
__name(pickWidth, "pickWidth");
async function proxyImage(src, cache, request, width) {
  const range = request.headers.get("range") ?? "";
  const key = new Request(`${src}#${range}#${width ?? 0}`, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;
  let up;
  try {
    up = await fetch(src, {
      headers: {
        Referer: `${new URL(src).origin}/`,
        "User-Agent": "Mozilla/5.0",
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        ...range ? { Range: range } : {}
      },
      redirect: "follow",
      cf: {
        cacheEverything: true,
        ...width ? { image: { width, quality: 78, format: "auto", fit: "cover", metadata: "none" } } : {}
      }
    });
  } catch {
    return new Response("upstream error", { status: 502, headers: CORS2 });
  }
  if (!up.ok && up.status !== 206) {
    return new Response(`upstream ${up.status}`, { status: up.status, headers: CORS2 });
  }
  const type = up.headers.get("content-type") ?? "image/jpeg";
  const headers = {
    ...CORS2,
    "content-type": type,
    "cache-control": "public, max-age=604800, stale-while-revalidate=86400",
    vary: "Accept"
  };
  const etag = up.headers.get("etag");
  if (etag) headers.etag = etag;
  const res = new Response(up.body, { status: up.status, headers });
  if (up.status === 200 || up.status === 206) await cache.put(key, res.clone());
  return res;
}
__name(proxyImage, "proxyImage");

// m3u8.ts
var PRIVATE2 = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/,
  /\.local$/i
];
var M3U8 = "application/vnd.apple.mpegurl";
var CORS3 = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "range,content-type,if-none-match",
  "access-control-allow-methods": "GET,HEAD,OPTIONS",
  "access-control-expose-headers": "content-length,content-range,accept-ranges,etag"
};
var SPOOF = [
  // 非凡資源各 CDN — 實測 www.ffzyplay.com referer 由 403 變 200
  { match: "ffzy-bofang.com", referer: "https://www.ffzyplay.com/" },
  { match: "ffzy-online", referer: "https://www.ffzyplay.com/" },
  { match: "ffzyplay.com", referer: "https://www.ffzyplay.com/" },
  { match: "ffzy-plays.com", referer: "https://www.ffzyplay.com/" },
  // 索尼 4K（rstu6）— proxy 出口 IP 已解鎖（403→200 實測），referer 同步補上
  { match: "rstu6.com", referer: "https://suonizy.com/" },
  // 無盡資源（ppqrrs）— CF 出口對「子播放列表 path」會 403（master 就過），
  // 改行佢嘅鏡像域 adfg8.vip（見下面 MIRRORS），referer 照帶
  { match: "ppqrrs.com", referer: "https://wujinzy.com/" },
  // 電影天堂 — 官網域名
  { match: "dyttzyv.com", referer: "https://www.dyttzyv.com/" },
  { match: "dytt-kan.com", referer: "https://www.dyttzyv.com/" },
  { match: "dytt-cinema.com", referer: "https://www.dyttzyv.com/" },
  { match: "dytt-cine.com", referer: "https://www.dyttzyv.com/" },
  // 暴風資源
  { match: "fengbao", referer: "https://bfzy.tv/" },
  { match: "bvvvvvvvvv1f.com", referer: "https://bfzy.tv/" },
  { match: "ddbbffcdn.com", referer: "https://bfzy.tv/" },
  // 量子／藍奏系
  { match: "lz-cdn", referer: "https://lziapi.com/" },
  { match: "lzcdn", referer: "https://lziapi.com/" },
  { match: "lfthirtytwo.com", referer: "https://lziapi.com/" },
  // iKun — 唔設防，但保險都帶返官域
  { match: "bfikuncdn.com", referer: "https://ikunzyapi.com/" }
];
function spoofFor(target) {
  const h = target.hostname.toLowerCase();
  for (const s of SPOOF) {
    if (h === s.match || h.endsWith(`.${s.match}`)) {
      return { referer: s.referer, ua: s.ua };
    }
  }
  return { referer: `${target.origin}/` };
}
__name(spoofFor, "spoofFor");
var MIRRORS = [
  // 無盡 ppqrrs.com → adfg8.vip（2026-12-08 實測：sub playlist 由 403 變 200）
  { match: "ppqrrs.com", host: "adfg8.vip" }
];
function mirrorOf(u) {
  for (const m of MIRRORS) {
    if (u.hostname === m.match || u.hostname.endsWith(`.${m.match}`)) {
      const mu = new URL(u.href);
      const prefix = u.hostname.slice(0, u.hostname.length - m.match.length);
      mu.hostname = prefix + m.host;
      return mu;
    }
  }
  return u;
}
__name(mirrorOf, "mirrorOf");
var enc = /* @__PURE__ */ __name((u) => encodeURIComponent(u), "enc");
var proxied = /* @__PURE__ */ __name((u) => `/m3u8?u=${enc(u)}`, "proxied");
function guard(raw, env) {
  const u = new URL(raw);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("protocol");
  if (PRIVATE2.some((re) => re.test(u.hostname))) throw new Error("private host");
  const allow = String(env.ALLOW_HOSTS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allow.length) {
    const h = u.hostname.toLowerCase();
    if (!allow.some((a) => h === a || h.endsWith(`.${a}`))) throw new Error("host not allowed");
  }
  return u;
}
__name(guard, "guard");
function rewrite(text, base) {
  return text.replace(/URI="([^"]+)"/g, (_m, uri) => {
    try {
      return `URI="${proxied(new URL(uri, base).href)}"`;
    } catch {
      return `URI="${uri}"`;
    }
  }).split("\n").map((line) => {
    const l = line.trim();
    if (!l || l.startsWith("#")) return line;
    try {
      return proxied(new URL(l, base).href);
    } catch {
      return line;
    }
  }).join("\n");
}
__name(rewrite, "rewrite");
var onRequestOptions3 = /* @__PURE__ */ __name(async () => new Response(null, { status: 204, headers: CORS3 }), "onRequestOptions");
var onRequestHead = /* @__PURE__ */ __name(async (ctx) => handle(ctx, true), "onRequestHead");
var onRequestGet6 = /* @__PURE__ */ __name(async (ctx) => handle(ctx, false), "onRequestGet");
async function handle({ request, env }, head) {
  const url = new URL(request.url);
  const src = url.searchParams.get("u");
  if (!src) return new Response("missing ?u=", { status: 400, headers: CORS3 });
  let target;
  try {
    target = mirrorOf(guard(src, env));
  } catch (e) {
    return new Response(`bad target: ${e.message}`, { status: 400, headers: CORS3 });
  }
  const range = request.headers.get("range") ?? "";
  const cache = caches.default;
  const cacheKey = new Request(`${target.href}#${range}`, { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  let up;
  try {
    const spoof = spoofFor(target);
    const tryFetch = /* @__PURE__ */ __name((ref) => fetch(target.href, {
      method: head ? "HEAD" : "GET",
      headers: {
        Referer: ref,
        Origin: new URL(ref).origin,
        "User-Agent": spoof.ua ?? request.headers.get("user-agent") ?? "Mozilla/5.0",
        Accept: "*/*",
        ...range ? { Range: range } : {}
      },
      redirect: "follow",
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": 3600, "301-302": 60, "404": 30, "500-599": 10 }
      }
    }), "tryFetch");
    up = await tryFetch(spoof.referer);
    if (up.status === 403) {
      const alt = new URL(".", target.href).href;
      try {
        const retry = await tryFetch(alt);
        if (retry.ok || retry.status === 206) up = retry;
      } catch {
      }
    }
  } catch {
    return new Response("upstream error", { status: 502, headers: CORS3 });
  }
  if (!up.ok && up.status !== 206) {
    return new Response(`upstream ${up.status}`, { status: up.status, headers: CORS3 });
  }
  const type = up.headers.get("content-type") ?? "";
  const looksPlaylist = type.includes("mpegurl") || /\.m3u8?($|\?)/i.test(target.pathname + target.search);
  const headers = { ...CORS3 };
  if (looksPlaylist) {
    const text = head ? "" : rewrite(await up.text(), target.href);
    headers["content-type"] = M3U8;
    headers["cache-control"] = "public, max-age=15";
    if (head) headers["content-length"] = up.headers.get("content-length") ?? "0";
    const res2 = new Response(head ? null : text, { status: up.status, headers });
    if (!head) await cache.put(cacheKey, res2.clone());
    return res2;
  }
  headers["content-type"] = type || "application/octet-stream";
  headers["cache-control"] = "public, max-age=21600, immutable";
  for (const k of ["content-range", "content-length", "accept-ranges", "etag"]) {
    const v = up.headers.get(k);
    if (v) headers[k] = v;
  }
  const res = new Response(head ? null : up.body, { status: up.status, headers });
  if (!head && (!range || up.status === 200)) {
    await cache.put(cacheKey, res.clone());
  }
  return res;
}
__name(handle, "handle");

// track.ts
var ALLOWED = /* @__PURE__ */ new Set([
  "pageview",
  "play",
  "line_fail",
  "line_switch",
  "search",
  "search_empty",
  "fav_add",
  "poster_error"
]);
var CORS4 = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST,OPTIONS"
};
var onRequestOptions4 = /* @__PURE__ */ __name(async () => new Response(null, { status: 204, headers: CORS4 }), "onRequestOptions");
var onRequestPost4 = /* @__PURE__ */ __name(async ({ request, env }) => {
  if (request.headers.get("dnt") === "1") return new Response(null, { status: 204, headers: CORS4 });
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400, headers: CORS4 });
  }
  if (!env.ANALYTICS) return new Response(null, { status: 204, headers: CORS4 });
  const items = Array.isArray(body) ? body : [body];
  for (const raw of items.slice(0, 20)) {
    const it = raw;
    const e = String(it.e ?? "").slice(0, 32);
    if (!ALLOWED.has(e)) continue;
    const p = it.p ?? {};
    env.ANALYTICS.writeDataPoint({
      indexes: [e],
      blobs: [
        e,
        String(it.u ?? "/").slice(0, 120),
        String(it.r ?? "").slice(0, 80),
        String(p.slug ?? "").slice(0, 60),
        String(p.line ?? "").slice(0, 40),
        String(p.q ?? "").slice(0, 60)
      ],
      doubles: [Number(p.ms ?? 0), Number(p.pos ?? 0)]
    });
  }
  return new Response(null, { status: 204, headers: CORS4 });
}, "onRequestPost");

// ../.wrangler/tmp/pages-TeBHJQ/functionsRoutes-0.3937465774854706.mjs
var routes = [
  {
    routePath: "/api/admin/audit",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/admin/deploy",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/admin/import",
    mountPath: "/api/admin",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/admin/overrides",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/admin/overrides",
    mountPath: "/api/admin",
    method: "PUT",
    middlewares: [],
    modules: [onRequestPut]
  },
  {
    routePath: "/api/admin/titles",
    mountPath: "/api/admin",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/admin/titles",
    mountPath: "/api/admin",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/admin/titles",
    mountPath: "/api/admin",
    method: "PATCH",
    middlewares: [],
    modules: [onRequestPatch]
  },
  {
    routePath: "/api/play",
    mountPath: "/api",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions]
  },
  {
    routePath: "/api/play",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/rank",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/watch/:slug",
    mountPath: "/watch",
    method: "",
    middlewares: [],
    modules: [onRequest]
  },
  {
    routePath: "/img/:path*",
    mountPath: "/img",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/img/:path*",
    mountPath: "/img",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions2]
  },
  {
    routePath: "/m3u8",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/m3u8",
    mountPath: "/",
    method: "HEAD",
    middlewares: [],
    modules: [onRequestHead]
  },
  {
    routePath: "/m3u8",
    mountPath: "/",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions3]
  },
  {
    routePath: "/track",
    mountPath: "/",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions4]
  },
  {
    routePath: "/track",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  }
];

// ../node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse2(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse2, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode2 = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode2(value, key);
        });
      } else {
        params[key.name] = decode2(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse2(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
