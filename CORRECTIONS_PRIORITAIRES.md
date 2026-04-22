# 🔧 GUIDE DE CORRECTION - Problèmes Prioritaires

## Résumé Exécutif

Vous avez **10 problèmes identifiés**, dont **3 CRITIQUES** qui doivent être fixés immédiatement :

| Priorité | # | Problème | Effort | Impact |
|----------|---|----------|--------|--------|
| 🔴 **CRITIQUE** | 5 | Vision model invalide | 5 min | Bloque feature image |
| 🔴 **CRITIQUE** | 2 | Refresh token ignoré | 30 min | UX: logout après 15 min |
| 🔴 **CRITIQUE** | 1 | Email verification | 2h | Sécurité accounts |
| 🟡 IMPORTANT | 6 | No validation size image | 10 min | DoS possible |
| 🟡 IMPORTANT | 3 | No rate limit upload | 15 min | Abuse API |
| 🟡 IMPORTANT | 4 | Pas expiration conv | 1h | Perf DB à long terme |

---

## 🔴 CORRECTION PRIORITAIRE 1: Groq Vision Model Invalide

### Diagnostic
**Fichier:** `backend/app/core/config.py` ligne 14

```python
GROQ_VISION_MODEL: str = "meta-llama/llama-4-scout-17b-16e-instruct"  # ❌ N'existe pas!
```

### Effet
- Upload image → API error silencieux → Feature cassée
- User pense que ça charge mais rien ne se passe

### Solution (< 5 minutes)

```python
# ✓ CORRECTION
GROQ_VISION_MODEL: str = "mixtral-8x7b-32768"
# OU vérifier la doc Groq pour modèle vision légitime
```

**Les modèles Groq valides (2024):**
- `mixtral-8x7b-32768` ← Recommandé (gratuit, multilingue)
- `llama2-70b-4096`
- `gemma-7b-it`

### Test
```python
# backend/app/services/image_detector.py
# Ajouter debug:
print(f"Using vision model: {settings.GROQ_VISION_MODEL}")

# Faire POST /api/chat/detect-sign avec test image
# Doit voir: "Using vision model: mixtral-8x7b-32768" ✓
```

---

## 🔴 CORRECTION PRIORITAIRE 2: Refresh Token Inutilisé

### Diagnostic
**Fichier Frontend:** `frontend/src/app/core/services/auth.service.ts`

Le backend supporte `/api/auth/refresh` mais le frontend ne l'utilise **JAMAIS**.

**Conséquence:** Access token expire après 15 min → 401 error → User logout → Perte conversation

### Solution (30 minutes)

**Étape 1: Créer HttpInterceptor**

```typescript
// frontend/src/app/core/interceptors/auth.interceptor.ts (créer nouveau)

import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, switchMap, filter, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

  constructor(private authService: AuthService) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Skip refresh endpoint
    if (request.url.includes('/api/auth/refresh')) {
      return next.handle(request);
    }

    // Ajouter access token si dispo
    const token = this.authService.getAccessToken();
    if (token) {
      request = this.addToken(request, token);
    }

    return next.handle(request).pipe(
      catchError(error => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return this.handle401Error(request, next);
        }
        return throwError(() => error);
      })
    );
  }

  private addToken(request: HttpRequest<any>, token: string): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  private handle401Error(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap((response: any) => {
          this.isRefreshing = false;
          const newToken = response.access_token;
          this.refreshTokenSubject.next(newToken);
          return next.handle(this.addToken(request, newToken));
        }),
        catchError(err => {
          this.isRefreshing = false;
          this.authService.logout();
          return throwError(() => err);
        })
      );
    } else {
      return this.refreshTokenSubject.pipe(
        filter(token => token != null),
        take(1),
        switchMap(token => next.handle(this.addToken(request, token)))
      );
    }
  }
}
```

**Étape 2: Ajouter refreshToken() method à AuthService**

```typescript
// frontend/src/app/core/services/auth.service.ts

export class AuthService {
  // ... existing code ...

  refreshToken(): Observable<any> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.logout();
      return throwError(() => new Error('No refresh token'));
    }

    return this.http.post<any>(
      `${environment.apiUrl}/api/auth/refresh`,
      { refresh_token: refreshToken }
    ).pipe(
      tap(response => {
        const { access_token, refresh_token } = response;
        localStorage.setItem('access_token', access_token);
        if (refresh_token) {
          localStorage.setItem('refresh_token', refresh_token);
        }
      }),
      catchError(err => {
        this.logout();
        return throwError(() => err);
      })
    );
  }

  getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }

  getRefreshToken(): string | null {
    return localStorage.getItem('refresh_token');
  }
}
```

**Étape 3: Enregistrer Interceptor dans App Module**

```typescript
// frontend/src/app/app.config.ts (ou main.ts)

import { AuthInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    // ... existing providers ...
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    }
  ]
};
```

### Test
1. Login
2. Attendre 15 min (ou modifier JWT_ACCESS_TOKEN_EXPIRE_MINUTES à 1 min pour test)
3. Faire un appel API
4. ✓ Doit auto-refresh, pas de logout

---

## 🔴 CORRECTION PRIORITAIRE 3: Email Verification

### Diagnostic
Pas de workflow email confirmation:
- User register → Account actif immédiatement
- Pas d'email envoyé
- Spammeurs peuvent créer bots comptes

### Solution (2 heures)

**Étape 1: Modifier User Model**

```python
# backend/app/models/user.py

from sqlalchemy import Column, String, DateTime, Boolean, Text
from sqlalchemy.sql import func

class User(Base):
    # ... existing fields ...
    
    is_verified = Column(Boolean, default=False, nullable=False)  # ADD THIS if missing
    email_verification_token = Column(String(255), unique=True, nullable=True)
    email_verified_at = Column(DateTime, nullable=True)
    verification_token_expires_at = Column(DateTime, nullable=True)
```

**Étape 2: Créer Verification Service**

```python
# backend/app/services/email_verification.py (NEW FILE)

import secrets
from datetime import datetime, timedelta, timezone
from app.core.config import settings
from app.services.email_service import send_email

async def send_verification_email(user_email: str, user_name: str, verification_token: str):
    """Envoyer email de vérification"""
    verification_link = f"http://localhost:4200/verify-email?token={verification_token}"
    
    html_content = f"""
    <html>
      <body>
        <h2>Bienvenue, {user_name}!</h2>
        <p>Cliquez sur le lien ci-dessous pour vérifier votre email:</p>
        <a href="{verification_link}" style="background: blue; color: white; padding: 10px; text-decoration: none;">
          Vérifier mon email
        </a>
        <p>Ce lien expire dans 24 heures.</p>
        <p>Sécurité Routière - Chatbot</p>
      </body>
    </html>
    """
    
    await send_email(
        email=user_email,
        subject="Vérification de votre email - Sécurité Routière",
        html_content=html_content
    )

def generate_verification_token() -> str:
    """Générer token unique pour vérification"""
    return secrets.token_urlsafe(32)
```

**Étape 3: Modifier Registration Endpoint**

```python
# backend/app/api/auth.py

from app.services.email_verification import send_verification_email, generate_verification_token

@router.post("/register", response_model=UserRegisterResponse)
async def register(request: UserRegister, db: Session = Depends(get_db)):
    """Enregistrer nouvel utilisateur + envoyer email vérification"""
    
    existing = db.query(User).filter(User.email == request.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà enregistré")
    
    # Générer token
    verification_token = generate_verification_token()
    
    # Créer utilisateur (is_verified = False)
    user = User(
        email=request.email,
        full_name=request.full_name,
        hashed_password=hash_password(request.password),
        is_verified=False,  # 🔑 NOT VERIFIED YET
        email_verification_token=verification_token,
        verification_token_expires_at=datetime.now(timezone.utc) + timedelta(hours=24)
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Envoyer email
    try:
        await send_verification_email(
            user_email=user.email,
            user_name=user.full_name,
            verification_token=verification_token
        )
    except Exception as e:
        # Email failed, but account created. TODO: log this
        print(f"⚠️  Email send failed: {e}")
    
    return UserRegisterResponse(
        message="Inscription réussie. Vérifiez votre email pour activer votre compte.",
        user_id=user.id
    )

@router.post("/verify-email")
async def verify_email(
    request: EmailVerificationRequest,  # { token: str }
    db: Session = Depends(get_db)
):
    """Vérifier email avec token"""
    
    user = db.query(User).filter(
        User.email_verification_token == request.token
    ).first()
    
    if not user:
        raise HTTPException(status_code=400, detail="Token invalide")
    
    if user.verification_token_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expiré")
    
    # Marquer comme vérifié
    user.is_verified = True
    user.email_verified_at = datetime.now(timezone.utc)
    user.email_verification_token = None
    db.commit()
    
    return {"message": "Email vérifié avec succès! Vous pouvez vous connecter."}
```

**Étape 4: Vérifier dans Login que user.is_verified**

```python
# backend/app/api/auth.py - login endpoint

@router.post("/login", response_model=TokenResponse)
async def login(request: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Email ou mot de passe invalide")
    
    # 🔑 NEW: Check if verified
    if not user.is_verified:
        raise HTTPException(
            status_code=403,
            detail="Email non vérifié. Consultez votre boîte mail."
        )
    
    # ... rest of login ...
```

**Étape 5: Frontend - Add Verify Email Page**

```typescript
// frontend/src/app/auth/verify-email/verify-email.ts (NEW)

import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="verify-container">
      <h2>Vérification Email</h2>
      <div *ngIf="loading">Vérification en cours...</div>
      <div *ngIf="success" class="alert-success">
        ✓ Email vérifié avec succès!
        <a routerLink="/login">Connectez-vous</a>
      </div>
      <div *ngIf="error" class="alert-error">
        ❌ {{error}}
      </div>
    </div>
  `
})
export class VerifyEmailComponent implements OnInit {
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  loading = true;
  success = false;
  error = '';

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      const token = params['token'];
      if (!token) {
        this.error = "Token manquant";
        this.loading = false;
        return;
      }

      this.authService.verifyEmail(token).subscribe({
        next: () => {
          this.success = true;
          this.loading = false;
          setTimeout(() => this.router.navigate(['/login']), 2000);
        },
        error: (err) => {
          this.error = err.error.detail || "Erreur de vérification";
          this.loading = false;
        }
      });
    });
  }
}
```

### Test
1. S'inscrire avec nouveau email
2. Vérifier boîte mail
3. Cliquer lien vérification
4. Essayer se connecter → Doit fonctionner
5. Essayer se connecter avant vérif → "Email non vérifié"

---

## 🟡 CORRECTION 4: Validation Taille Image (10 min)

**Fichier:** `backend/app/api/chat.py`

```python
@router.post("/detect-sign")
async def detect_sign(
    image: UploadFile = File(...),
    language: str = Form("fr"),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    # 🔑 ADD THIS:
    MAX_FILE_SIZE = 5_000_000  # 5MB
    
    # Vérifier taille
    contents = await image.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"Image trop grande. Max: 5MB, Reçue: {len(contents)/1024/1024:.1f}MB"
        )
    
    # Vérifier format
    if image.content_type not in ["image/jpeg", "image/png", "image/webp"]:
        raise HTTPException(
            status_code=400,
            detail=f"Format non supporté: {image.content_type}. Utilisez JPG, PNG, WebP."
        )
    
    # ... rest of endpoint ...
```

---

## 🟡 CORRECTION 5: Rate Limit Image Upload (15 min)

**Fichier:** `frontend/src/app/apprenant/chatbot/chatbot.ts`

```typescript
export class Chatbot implements AfterViewChecked {
  // ... existing code ...
  
  private lastImageUploadTime = 0;
  private IMAGE_UPLOAD_MIN_INTERVAL = 2000; // 2 secondes minimum

  triggerImageUpload(): void {
    const now = Date.now();
    if (now - this.lastImageUploadTime < this.IMAGE_UPLOAD_MIN_INTERVAL) {
      alert('Attendez 2 secondes avant de télécharger une autre image');
      return;
    }
    this.imageInput?.nativeElement?.click();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || this.isLoading()) return;

    const file = input.files[0];
    if (!file.type.startsWith('image/')) {
      alert('Veuillez sélectionner une image');
      return;
    }

    // Vérifier taille (5MB limit)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      alert(`Image trop grande (${(file.size/1024/1024).toFixed(1)}MB). Max: 5MB`);
      return;
    }

    this.lastImageUploadTime = Date.now();
    this.isLoading.set(true);

    // ... rest of upload ...
  }
}
```

---

## Tableau Résumé des Fixes

| Fix | Fichiers | Temps | Difficulty |
|-----|----------|-------|-----------|
| Vision model | `config.py` | 5 min | Trivial |
| Refresh token | `auth.service.ts`, `auth.interceptor.ts` (new) | 30 min | Moyen |
| Email verification | `auth.py`, `email_verification.py` (new), `verify-email.ts` (new) | 2h | Moyen |
| Image validation | `chat.py` | 10 min | Trivial |
| Rate limit upload | `chatbot.ts` | 15 min | Facile |

---

## ✅ Checklist de Déploiement

Avant de mettre en prod:

- [ ] Fix Vision Model (5 min) ← URGENT
- [ ] Add Refresh Token (30 min)
- [ ] Add Email Verification (2h)
- [ ] Add Image Validation (10 min)
- [ ] Add Rate Limit Upload (15 min)
- [ ] Test tous endpoints avec Postman
- [ ] Test frontend login/logout/token refresh
- [ ] Test email flow (créer compte → vérif → login)
- [ ] Test image upload avec fichiers > 5MB (doit rejeter)
- [ ] Update documentation

---

## Ressources Utiles

### Backend Endpoints à Tester

```bash
# Test Vision Model Fix
curl -X POST http://localhost:8000/api/chat/detect-sign \
  -F "image=@panneau.jpg" \
  -F "language=fr"

# Test Refresh Token
curl -X POST http://localhost:8000/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "eyJhbGc..."}'

# Test Email Verification
curl -X POST http://localhost:8000/api/auth/verify-email \
  -H "Content-Type: application/json" \
  -d '{"token": "abc123..."}'
```

### Frontend Navigation Mise à Jour

```typescript
// app.routes.ts - ajouter route verify-email

export const appRoutes: Routes = [
  // ... existing ...
  {
    path: 'verify-email',
    component: VerifyEmailComponent
  },
  // ...
];
```

---

## Notes Finales

✅ **Après ces 5 corrections, votre système sera:**
- Sécurisé (email verification)
- Robuste (refresh token, validation images)
- Fonctionnel (vision model valide)
- Performant (rate limiting)

⏱️ **Temps total estimé:** 3 heures max

Si questions, posez-les directement sur ces fichiers!
