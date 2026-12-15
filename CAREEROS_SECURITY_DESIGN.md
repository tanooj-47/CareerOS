# CAREEROS — SECURITY DESIGN

## 1. Authentication & CSRF Flow

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant M as AuthMiddleware
    participant A as AuthService
    participant DB as Users & Sessions

    C->>A: POST /api/auth/login (email, password)
    A->>DB: Lookup user by normalized email
    A->>A: Verify scryptSync + timingSafeEqual
    A->>DB: Store SHA-256(sessionToken) + csrfToken (7d TTL)
    A-->>C: Set-Cookie: orbit_session (HttpOnly, SameSite=Lax); orbit_csrf
    C->>M: POST /api/applications + Cookie + X-CSRF-Token
    M->>M: Resolve session + verify X-CSRF-Token
    M->>M: Run AsyncLocalStorage({ userId })
    M-->>C: Isolated user workspace response
```

## 2. Security Controls

- **Password Hashing:** `crypto.scryptSync` with 16-byte random salt and constant-time `crypto.timingSafeEqual` (`server/services/authService.js`).
- **Session & CSRF Protection:** Opaque 32-byte random session tokens stored as SHA-256 hashes; `HttpOnly` + `SameSite=Lax` (+ `Secure` in production) cookies paired with double-submit `X-CSRF-Token` validation (`server/middleware/authMiddleware.js`).
- **Per-User Data Isolation:** `AsyncLocalStorage` (`server/services/authContext.js`) scopes `loadDatabase()`/`saveDatabase()` in `server/db.js` to the authenticated `req.user.id`; frontend-supplied `userId` parameters are ignored.
- **Upload & Storage Security:** `validateUploadFile()` enforces 10 MB size cap, MIME checks, and magic-byte verification (`%PDF`, `PK\x03\x04`); `verifyStorageOwnership()` and path-traversal guards protect `LocalStorageProvider` and `S3StorageProvider`.
- **SSRF & Rate Limiting:** `isSafeUrl()` blocks localhost/private IP ranges in JD URL extraction and link verification; global `/api` rate limiter + dedicated auth brute-force rate limiters (`429`).
- **Code Execution Isolation:** `ORBIT_ENABLE_LOCAL_COMPILER=false` ensures user C++/Python/Java code runs strictly inside isolated Judge0 containers, with hidden test cases stripped from API responses.
