"""
Django settings for Zentro Loyalty backend.

- SQLite for development (zero-config)
- PostgreSQL-ready for VPS production (set DATABASE_URL in .env)
- Native JWT auth via djangorestframework-simplejwt (no Supabase dependency)
- All Supabase functionality replicated in Django
"""

from pathlib import Path
from datetime import timedelta
import os
import sys
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

load_dotenv()

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent

# ── Security ──────────────────────────────────────────────────────────────────
DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1", "yes")
ENABLE_API_DOCS = DEBUG or os.getenv("ENABLE_API_DOCS", "").lower() in ("true", "1", "yes")

SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = "django-insecure-dev-key-CHANGE-THIS-in-production"
    else:
        raise RuntimeError(
            "SECRET_KEY must be set via environment variable in production."
        )

_railway_domain = os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip()
_allowed_hosts = os.getenv(
    "ALLOWED_HOSTS", "localhost,127.0.0.1"
).split(",")
if _railway_domain:
    _allowed_hosts.append(_railway_domain)
ALLOWED_HOSTS = [h.strip() for h in _allowed_hosts if h.strip()]

# ── Custom user model ─────────────────────────────────────────────────────────
AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = [
    "accounts.authentication.EmailOrUsernameBackend",
]

# ── Installed apps ────────────────────────────────────────────────────────────
INSTALLED_APPS = [
    "daphne",                        # ← required for ASGI runserver (Channels 4+)
    "unfold",                        # ← modern admin theme (before django.contrib.admin)
    "unfold.contrib.filters",        # ← Unfold sidebar filters
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "channels",                      # ← moved up
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "accounts",
    "merchants",
    "loyalty",
    "orders",
    "notifications",
    "pos",
    "ai_core",
    "inventory",
    "offers",
    "finance",
    "subscriptions",
    "config",
]

# Switch from WSGI to ASGI
ASGI_APPLICATION = "config.asgi.application"

# Channel layer — RedisChannelLayer in production (REDIS_URL set),
# InMemoryChannelLayer for dev (no Redis needed).
_redis_url = os.getenv("REDIS_URL", "")

# ── Cache ─────────────────────────────────────────────────────────────────────
CACHES = {
    "default": {
        "BACKEND": (
            "django.core.cache.backends.redis.RedisCache"
            if _redis_url
            else "django.core.cache.backends.locmem.LocMemCache"
        ),
        "LOCATION": _redis_url or "unique-locmem-zone",
        "KEY_PREFIX": "zentro",
        "TIMEOUT": 300,
    }
}

if _redis_url:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": [_redis_url],
                "capacity": 5000,
                "expiry": 10,
            },
        },
    }
else:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        },
    }

# Used by throttle + health checks; defaults to the configured default cache.
THROTTLE_CACHE = "default"

# ── Celery (production background tasks) ──────────────────────────────────────
CELERY_BROKER_URL = _redis_url or "redis://127.0.0.1:6379/1"
CELERY_RESULT_BACKEND = CELERY_BROKER_URL if _redis_url else None
# Without a broker (no REDIS_URL) tasks run eagerly/inline — never attempt the
# unreachable localhost broker, which would stall requests with connection retries.
CELERY_TASK_ALWAYS_EAGER = (
    not _redis_url
    or os.getenv("CELERY_TASK_ALWAYS_EAGER", "False").lower() in ("true", "1", "yes")
)
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = "UTC"
CELERY_TASK_TRACK_STARTED = True
CELERY_BEAT_SCHEDULE = {
    "subscriptions-daily-lifecycle": {
        "task": "subscriptions.tasks.run_daily_subscription_lifecycle",
        "schedule": 60 * 60 * 6,  # Check every 6h; Redis day-lock runs once per UTC day
    },
}

# Built-in zero-cost daily subscription lifecycle scheduler inside Daphne/ASGI.
SUBSCRIPTIONS_AUTO_SCHEDULER_ENABLED = (
    os.getenv("SUBSCRIPTIONS_AUTO_SCHEDULER_ENABLED", "True").lower() in ("true", "1", "yes")
)
SUBSCRIPTIONS_LIFECYCLE_INTERVAL_SECONDS = int(
    os.getenv("SUBSCRIPTIONS_LIFECYCLE_INTERVAL_SECONDS", str(6 * 60 * 60))
)

# ── Slow request logging ──────────────────────────────────────────────────────
SLOW_REQUEST_THRESHOLD_SECONDS = float(os.getenv("SLOW_REQUEST_THRESHOLD_SECONDS", "1.0"))

# ── Middleware ────────────────────────────────────────────────────────────────
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "config.middleware.RequestContextMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    # Staff mode: an employee's role decides which API areas they may call.
    "pos.middleware.StaffModeMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# ── Database ──────────────────────────────────────────────────────────────────
DATABASE_URL = os.getenv("DATABASE_URL", "")

if DATABASE_URL:
    import urllib.parse
    url = urllib.parse.urlparse(DATABASE_URL)
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": url.path[1:],
            "USER": url.username or "",
            "PASSWORD": url.password or "",
            "HOST": url.hostname or "localhost",
            "PORT": url.port or 5432,
            "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "600")),
            "CONN_HEALTH_CHECKS": True,
            "OPTIONS": {
                "sslmode": os.getenv("DB_SSLMODE", "require"),
                "connect_timeout": 10,
            },
        }
    }
elif os.getenv("DB_ENGINE") == "django.db.backends.postgresql":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("DB_NAME", "zentro"),
            "USER": os.getenv("DB_USER", "postgres"),
            "PASSWORD": os.getenv("DB_PASSWORD", ""),
            "HOST": os.getenv("DB_HOST", "localhost"),
            "PORT": os.getenv("DB_PORT", "5432"),
            "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "600")),
            "CONN_HEALTH_CHECKS": True,
            "OPTIONS": {
                "sslmode": os.getenv("DB_SSLMODE", "prefer"),
            },
        }
    }
else:
    is_ci_or_build = (
        os.getenv("CI")
        or os.getenv("GITHUB_ACTIONS")
        or any(cmd in sys.argv for cmd in ("makemigrations", "collectstatic", "check", "test"))
    )
    if not DEBUG and not is_ci_or_build:
        raise ImproperlyConfigured(
            "DATABASE_URL or PostgreSQL database configuration is required in production (DEBUG=False)."
        )
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# ── Password validation ───────────────────────────────────────────────────────
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ── Internationalisation ──────────────────────────────────────────────────────
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

# ── Static & media files ──────────────────────────────────────────────────────
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Whitenoise: serve collected static with compression + far-future cache headers
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# Optional S3-compatible object storage for media (S3 / MinIO / R2 …).
# Enable with USE_S3_STORAGE=true so productions without a persistent
# filesystem still keep uploads. Local/README defaults stay unchanged.
USE_S3_STORAGE = os.getenv("USE_S3_STORAGE", "False").lower() in ("true", "1", "yes")
if USE_S3_STORAGE:
    try:
        import storages  # noqa: F401
    except ImportError as _exc:
        raise ImproperlyConfigured(
            "USE_S3_STORAGE=true requires django-storages: `pip install django-storages[s3]`."
        ) from _exc

    STORAGES["default"] = {
        "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
    }
    AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID", "")
    AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    AWS_STORAGE_BUCKET_NAME = os.getenv("AWS_STORAGE_BUCKET_NAME", "")
    AWS_S3_REGION_NAME = os.getenv("AWS_S3_REGION_NAME", "") or None
    # Set for S3-compatible providers (MinIO, Cloudflare R2, …)
    AWS_S3_ENDPOINT_URL = os.getenv("AWS_S3_ENDPOINT_URL", "") or None
    AWS_S3_OBJECT_PARAMETERS = {"CacheControl": "public, max-age=3600"}
    AWS_QUERYSTRING_AUTH = False
    MEDIA_URL = os.getenv("MEDIA_URL", "https://%s.s3.amazonaws.com/" % AWS_STORAGE_BUCKET_NAME)

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ── CORS ──────────────────────────────────────────────────────────────────────
CORS_ALLOW_ALL_ORIGINS = os.getenv("CORS_ALLOW_ALL_ORIGINS", "False").lower() in ("true", "1", "yes")
_raw_cors = os.getenv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:5173,http://localhost:8080,http://localhost:8081,http://localhost:8082",
)
CORS_ALLOWED_ORIGINS = [o.strip() for o in _raw_cors.split(",") if o.strip()]
# Enforce mutual exclusivity: credentials must never be allowed with wildcard origins
CORS_ALLOW_CREDENTIALS = not CORS_ALLOW_ALL_ORIGINS

# In development, allow any localhost / 127.0.0.1 port so dynamic Vite dev ports never get blocked
if DEBUG:
    CORS_ALLOWED_ORIGIN_REGEXES = [
        r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    ]

# ── CSRF ──────────────────────────────────────────────────────────────────────
_raw_csrf = os.getenv(
    "CSRF_TRUSTED_ORIGINS",
    "http://localhost:8000,http://localhost:5173,http://localhost:8080,http://localhost:8081,http://localhost:8082,http://127.0.0.1:8000",
)
_csrf_origins = [o.strip() for o in _raw_csrf.split(",") if o.strip()]
if _railway_domain:
    _csrf_origins.append(f"https://{_railway_domain}")
CSRF_TRUSTED_ORIGINS = _csrf_origins

# ── HTTPS / security hardening (production only) ─────────────────────────────
if not DEBUG:
    # Railway terminates TLS and forwards via X-Forwarded-Proto
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = os.getenv("SECURE_SSL_REDIRECT", "True").lower() in ("true", "1", "yes")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "3600"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    REFERRER_POLICY = "same-origin"
    SECURE_REFERRER_POLICY = "same-origin"
    X_FRAME_OPTIONS = "DENY"
    SESSION_COOKIE_HTTPONLY = True
    CSRF_COOKIE_HTTPONLY = True
    SECURE_BROWSER_XSS_FILTER = True
CORS_ALLOW_HEADERS = [
    "accept",
    "accept-encoding",
    "authorization",
    "content-type",
    "dnt",
    "origin",
    "user-agent",
    "x-csrftoken",
    "x-requested-with",
    "x-pos-device-id",
    "x-pos-device-token",
    "x-zentro-staff",
]

# ── Django REST Framework ─────────────────────────────────────────────────────
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "pos.authentication.StaffTokenAuthentication",
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "config.spectacular_schema.ZentroAutoSchema",
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Zentro API",
    "DESCRIPTION": "Interactive reference for the Zentro merchant, loyalty, ordering, POS, inventory, offers, finance and AI APIs.",
    "VERSION": "1.0.0",
    "SCHEMA_PATH_PREFIX": "/api",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SWAGGER_UI_SETTINGS": {
        "deepLinking": True,
        "displayRequestDuration": True,
        "persistAuthorization": True,
    },
    "TAGS": [
        {"name": "auth", "description": "Authentication, registration and password recovery."},
        {"name": "media", "description": "Image and payment QR uploads."},
        {"name": "merchants", "description": "Merchant profiles, menus, tables and QR codes."},
        {"name": "loyalty", "description": "Loyalty programmes, punch cards, rewards and missions."},
        {"name": "customer/memberships", "description": "Customer-facing membership cards."},
        {"name": "orders", "description": "Customer and merchant order workflows."},
        {"name": "notifications", "description": "In-app notifications and web push subscriptions."},
        {"name": "pos", "description": "Point-of-sale sessions, payments, staff and reporting."},
        {"name": "inventory", "description": "Stock, suppliers, purchase orders and stock counts."},
        {"name": "offers", "description": "Campaigns, offers and redemptions."},
        {"name": "finance", "description": "Financial summaries, entries and suppliers."},
        {"name": "subscriptions", "description": "Subscription plans, market pricing, trials, renewals, and payment verification."},
        {"name": "ai", "description": "AI insights and chat assistants."},
    ],
}

# ── Unfold (admin theme) ──────────────────────────────────────────────────────
UNFOLD = {
    "SITE_TITLE": "Zentro Admin",
    "SITE_HEADER": "Zentro Loyalty",
    "SITE_SUBHEADER": "Platform administration",
    "SITE_SYMBOLS": True,
    "SHOW_HISTORY": True,
    "SHOW_VIEW_ON_SITE": False,
    "DASHBOARD_CALLBACK": "config.dashboard.dashboard_callback",
    "COLORS": {
        "primary": {
            "50": "255 247 237",
            "100": "255 237 213",
            "200": "254 215 170",
            "300": "253 186 116",
            "400": "251 146 60",
            "500": "249 115 22",
            "600": "234 88 12",
            "700": "194 65 12",
            "800": "154 52 18",
            "900": "124 45 18",
            "950": "67 20 7",
        },
    },
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": True,
        "navigation": [
            {
                "title": "Overview",
                "separator": True,
                "items": [
                    {"title": "Dashboard", "icon": "dashboard", "link": "/admin/"},
                    {"title": "Database Explorer", "icon": "database", "link": "/__db__/"},
                ],
            },
            {
                "title": "Merchants",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Merchants", "icon": "store", "link": "/admin/merchants/merchantprofile/"},
                    {"title": "Categories", "icon": "category", "link": "/admin/merchants/merchantcategory/"},
                    {"title": "Menu Items", "icon": "restaurant_menu", "link": "/admin/merchants/menuitem/"},
                    {"title": "Tables", "icon": "table_restaurant", "link": "/admin/merchants/merchanttable/"},
                ],
            },
            {
                "title": "Subscriptions & Billing",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Merchant Subscriptions", "icon": "card_membership", "link": "/admin/subscriptions/merchantsubscription/"},
                    {"title": "Payment Verification", "icon": "fact_check", "link": "/admin/subscriptions/subscriptionpayment/"},
                    {"title": "Plans & Limits", "icon": "workspace_premium", "link": "/admin/subscriptions/subscriptionplan/"},
                    {"title": "Market Pricing & IRD", "icon": "public", "link": "/admin/subscriptions/marketpricing/"},
                    {"title": "Plan Prices", "icon": "sell", "link": "/admin/subscriptions/planprice/"},
                    {"title": "Subscription Audit", "icon": "history", "link": "/admin/subscriptions/subscriptionevent/"},
                ],
            },
            {
                "title": "Orders & POS",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Orders", "icon": "receipt_long", "link": "/admin/orders/order/"},
                    {"title": "Cash Shifts", "icon": "point_of_sale", "link": "/admin/pos/cashshift/"},
                    {"title": "Payments", "icon": "payments", "link": "/admin/pos/pospayment/"},
                    {"title": "Staff / Workers", "icon": "badge", "link": "/admin/pos/shiftworker/"},
                    {"title": "Credit Accounts", "icon": "account_balance_wallet", "link": "/admin/pos/creditaccount/"},
                ],
            },
            {
                "title": "Loyalty & Offers",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Rewards", "icon": "redeem", "link": "/admin/loyalty/reward/"},
                    {"title": "Missions", "icon": "flag", "link": "/admin/loyalty/mission/"},
                    {"title": "Punch Cards", "icon": "loyalty", "link": "/admin/loyalty/merchantpunchcard/"},
                    {"title": "Promotions", "icon": "campaign", "link": "/admin/offers/promotioncampaign/"},
                    {"title": "Vouchers", "icon": "confirmation_number", "link": "/admin/offers/voucherclaim/"},
                ],
            },
            {
                "title": "People & System",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Users", "icon": "group", "link": "/admin/accounts/user/"},
                    {"title": "Customer Profiles", "icon": "person", "link": "/admin/accounts/customerprofile/"},
                    {"title": "Notifications", "icon": "notifications", "link": "/admin/notifications/notification/"},
                    {"title": "Finance Settings", "icon": "account_balance", "link": "/admin/finance/financesettings/"},
                ],
            },
        ],
    },
}

# ── Simple JWT ────────────────────────────────────────────────────────────────
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(days=1) if DEBUG else timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": SECRET_KEY,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
    "TOKEN_OBTAIN_SERIALIZER": "accounts.serializers.CustomTokenObtainPairSerializer",
}

# ── SMS / OTP ─────────────────────────────────────────────────────────────────
# Backend: "console" (free, dev — logs the code), "twilio", or "vonage".
# International SMS is always a paid service (~$0.04–0.12 / SMS). See
# accounts/sms.py for full config options.
SMS_BACKEND = os.getenv("SMS_BACKEND", "console")
TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_MESSAGING_SERVICE_SID = os.getenv("TWILIO_MESSAGING_SERVICE_SID", "")
TWILIO_PHONE_NUMBER = os.getenv("TWILIO_PHONE_NUMBER", "")
VONAGE_API_KEY = os.getenv("VONAGE_API_KEY", "")
VONAGE_API_SECRET = os.getenv("VONAGE_API_SECRET", "")
VONAGE_BRAND = os.getenv("VONAGE_BRAND", "Zentro")
OTP_TTL_MINUTES = int(os.getenv("OTP_TTL_MINUTES", "10"))
OTP_LENGTH = 6

# ── Google OAuth ("Continue with Google") ─────────────────────────────────────
# Comma-separated list of OAuth 2.0 client IDs this backend will accept ID
# tokens from. In dev add the "Web application" client ID from Google Cloud
# Console and pass the same ID to the frontend via VITE_GOOGLE_CLIENT_ID.
GOOGLE_OAUTH_CLIENT_IDS = [
    cid.strip()
    for cid in os.getenv("GOOGLE_OAUTH_CLIENT_IDS", "").split(",")
    if cid.strip()
]
# Optional server-side `aud` override for the verify step (advanced use).
GOOGLE_AUDIENCE = os.getenv("GOOGLE_AUDIENCE", "") or None
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"

# ── Email ─────────────────────────────────────────────────────────────────────
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "True").lower() in ("true", "1", "yes")
EMAIL_USE_SSL = os.getenv("EMAIL_USE_SSL", "False").lower() in ("true", "1", "yes")
EMAIL_TIMEOUT = int(os.getenv("EMAIL_TIMEOUT", "15"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "Zentro <noreply@zentroloyalty.app>")
CONTACT_RECIPIENT_EMAIL = os.getenv("CONTACT_RECIPIENT_EMAIL", "support@zentroloyalty.app")
# Optional Resend API key; if set, Contact Us emails deliver over HTTPS via Resend.
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")

# ── Frontend URL ──────────────────────────────────────────────────────────────
# The QR codes (tables, PDF menu) point here. Dev frontend runs on :8080.
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:8080")

# ── File upload limits ────────────────────────────────────────────────────────
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024

# ── AI Core ───────────────────────────────────────────────────────────────────
AI_GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
# Tried in order (most accurate first); the scanner moves to the next model when
# one is out of quota, overloaded, hanging or unavailable. Each model has its
# own free-tier quota, so a longer list means more scans per day.
_DEFAULT_MENU_SCANNER_MODELS = ",".join([
    "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite-preview",
    "gemma-4-26b-a4b-it",
])
AI_MENU_SCANNER_MODELS = [
    m.strip()
    for m in os.getenv("GEMINI_MENU_SCANNER_MODELS", _DEFAULT_MENU_SCANNER_MODELS).split(",")
    if m.strip()
]
AI_MENU_SCANNER_MAX_OUTPUT_TOKENS = int(os.getenv("GEMINI_MENU_SCANNER_MAX_OUTPUT_TOKENS", "65536"))
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
AI_DEFAULT_MODEL_ALIAS = "merchant-insights"
AI_MODEL_ALIASES = {
    "merchant-insights": {
        "provider": "groq",
        "model": os.getenv("AI_INSIGHTS_MODEL", "llama-3.1-8b-instant"),
        "capabilities": ["structured_generation"],
    },
    "fast-chat": {
        "provider": "groq",
        "model": os.getenv("AI_CHAT_MODEL", "llama-3.1-8b-instant"),
        "capabilities": ["chat"],
    },
}

# ── Rate Limiting (DRF throttling) ───────────────────────────────────────────
REST_FRAMEWORK["NUM_PROXIES"] = 1
REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"] = [
    "rest_framework.throttling.AnonRateThrottle",
    "rest_framework.throttling.UserRateThrottle",
]
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {
    "anon": "2000/hour",
    "user": "10000/hour",
    "pos": "2000/hour",
    "pin": "30/min",
    "login": "60/min",
    "otp": "10/min",
    "transfer": "20/hour",
    "redeem": "20/min",
    "guest": "120/hour",
    "upload": "200/hour",
    "menu_scan": "50/hour",
    "leaderboard": "600/hour",
    "offer_claim": "30/hour",
    "offer_lookup": "60/min",
    "offer_preview": "240/hour",
    "contact": "5/hour",
}

# Require a verified phone number before a customer can claim an offer (the
# strongest defence against one person farming offers with many accounts).
# Off until Zentro ships a phone-verification flow for customers.
OFFERS_REQUIRE_VERIFIED_PHONE = os.getenv("OFFERS_REQUIRE_VERIFIED_PHONE", "False").lower() in ("true", "1", "yes")

# ── Logging ───────────────────────────────────────────────────────────────────
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "structured": {
            "format": "{asctime} [{levelname}] {name}: {message}",
            "style": "{",
        },
        "verbose": {
            "()": "config.middleware.VerboseMiddlewareFormatter",
            "format": "{asctime} [{levelname}] {name} request_id={request_id} path={path} method={method} status={status_code} duration_ms={duration_ms} user={user} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
        "console_simple": {
            "class": "logging.StreamHandler",
            "formatter": "structured",
        },
    },
    "loggers": {
        "ai_core": {"handlers": ["console_simple"], "level": "INFO", "propagate": False},
        "merchants.ai": {"handlers": ["console_simple"], "level": "INFO", "propagate": False},
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
        "config.middleware": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "config.contact": {"handlers": ["console_simple"], "level": "INFO", "propagate": False},
        "subscriptions": {"handlers": ["console_simple"], "level": "INFO", "propagate": False},
        "django.channels.server": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

# ── Web Push (PWA notifications) ─────────────────────────────────────────────
# Generate once via: python manage.py generate_vapid_keys
VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.getenv("VAPID_PRIVATE_KEY", "")
VAPID_SUBJECT = os.getenv("VAPID_SUBJECT", "mailto:dev@zentro.local")

import config.spectacular_extensions
