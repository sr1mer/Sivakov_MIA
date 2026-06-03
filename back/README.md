# Повернення — Backend

REST API для системи обліку зниклих безвісти військовослужбовців ЗСУ.

## Технологічний стек

| Компонент | Версія |
|---|---|
| Python | 3.11 |
| FastAPI | 0.111 |
| SQLAlchemy (async) | 2.0 |
| asyncpg | 0.29 |
| Alembic | 1.13 |
| Pydantic v2 | 2.7 |
| passlib + bcrypt | 1.7.4 + 3.2.2 |
| python-jose | 3.3 |
| slowapi | 0.1.9 |
| PostgreSQL | 15 |

## Структура проекту

```
back/
├── app/
│   ├── main.py                  # FastAPI app, lifespan, middleware
│   ├── core/
│   │   ├── config.py            # Pydantic Settings (env vars)
│   │   ├── database.py          # async engine, session factory
│   │   ├── dependencies.py      # get_current_user, require_role, get_current_family
│   │   ├── security.py          # JWT, bcrypt helpers
│   │   └── rate_limit.py        # slowapi limiter
│   └── modules/
│       ├── auth/                # JWT-авторизація офіцерів
│       ├── units/               # CRUD підрозділів
│       ├── users/               # CRUD офіцерів (тільки search_officer)
│       ├── cases/               # CRUD справ, зміна статусу, члени сім'ї
│       ├── family/              # Портал для родичів
│       └── notifications/       # Email-сповіщення через SMTP
├── alembic/
│   └── versions/
│       ├── 0001_initial_schema.py   # Таблиці + ENUM-типи
│       ├── 0002_case_sequences.py   # Sequence per-year для номерів справ
│       └── 0003_seed_data.py        # Базові тестові дані
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── .env.example
```

## Запуск через Docker Compose

### Швидкий старт

```bash
cp .env.example .env
# відредагуйте .env (обов'язково змініть JWT_SECRET)
docker compose up --build
```

Сервіси після запуску:
- **API**: http://localhost:8001
- **Swagger UI**: http://localhost:8001/docs
- **PostgreSQL**: localhost:5432

### Порти

| Сервіс | Контейнер | Хост |
|---|---|---|
| backend | 8000 | 8001 |
| PostgreSQL | 5432 | 5432 |
| frontend | 3000 | 3000 |

Міграції застосовуються **автоматично** при кожному старті backend через `alembic upgrade head` у lifespan-події FastAPI.

## Локальний запуск без Docker

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# створіть .env з DATABASE_URL та JWT_SECRET
cp .env.example .env

alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

## Змінні середовища

Файл: `.env` (копіюється з `.env.example`)

| Змінна | Обов'язково | Опис |
|---|---|---|
| `DATABASE_URL` | Так | `postgresql+asyncpg://user:pass@host:5432/dbname` |
| `JWT_SECRET` | Так | Мінімум 32 символи, змінити в production |
| `JWT_ALGORITHM` | Ні | За замовчуванням `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Ні | За замовчуванням `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Ні | За замовчуванням `7` |
| `ALLOWED_ORIGINS` | Ні | CORS, через кому. За замовчуванням `http://localhost:3000` |
| `SMTP_HOST` | Ні | Якщо порожнє — email-сповіщення вимкнені |
| `SMTP_PORT` | Ні | За замовчуванням `587` |
| `SMTP_USER` | Ні | Логін SMTP |
| `SMTP_PASSWORD` | Ні | Пароль SMTP |
| `SMTP_TLS` | Ні | За замовчуванням `true` |
| `EMAILS_FROM` | Ні | Адреса відправника |

## API-ендпоінти

### Авторизація офіцерів

| Метод | Шлях | Опис |
|---|---|---|
| `POST` | `/auth/login` | Отримати access + refresh токени |
| `POST` | `/auth/refresh` | Оновити access token |
| `GET` | `/auth/me` | Профіль поточного користувача |

**Ліміт**: `/auth/login` — 10 запитів/хвилину.

Приклад запиту:
```json
POST /auth/login
{
  "email": "officer@example.com",
  "password": "SecurePassword1!"
}
```

Відповідь:
```json
{
  "access_token": "<JWT>",
  "refresh_token": "<JWT>",
  "token_type": "bearer"
}
```

### Підрозділи

Доступ: тільки `search_officer`.

| Метод | Шлях | Опис |
|---|---|---|
| `GET` | `/units/` | Список всіх підрозділів |
| `POST` | `/units/` | Створити підрозділ |

### Офіцери (користувачі)

Доступ: тільки `search_officer`.

| Метод | Шлях | Опис |
|---|---|---|
| `GET` | `/users/` | Список офіцерів (фільтр: role, unit_id, is_active) |
| `POST` | `/users/` | Створити офіцера |
| `PATCH` | `/users/{user_id}` | Оновити full_name, is_active, unit_id |

### Справи

Доступ: обидві ролі. `unit_officer` бачить лише справи свого підрозділу.

| Метод | Шлях | Опис |
|---|---|---|
| `GET` | `/cases/` | Список справ (фільтр: status, unit_id, search; пагінація) |
| `POST` | `/cases/` | Створити справу |
| `GET` | `/cases/{id}` | Деталі справи + хронологія + родичі |
| `PATCH` | `/cases/{id}` | Оновити поля (обставини, нотатки тощо) |
| `PATCH` | `/cases/{id}/status` | Змінити статус (з валідацією переходів) |
| `POST` | `/cases/{id}/family-members` | Додати члена сім'ї |

**Нумерація справ**: атомарна per-year PostgreSQL sequence → `ZB-YYYY-NNNNN`.

### Портал родичів

| Метод | Шлях | Опис |
|---|---|---|
| `POST` | `/family/login` | Логін (email + пароль) → family JWT (1 год) |
| `GET` | `/family/my-case` | Статус справи + дата останньої зміни |
| `GET` | `/family/status-history` | Публічна хронологія змін статусу |

**Ліміт**: `/family/login` — 10 запитів/хвилину.

### Утиліти

| Метод | Шлях | Опис |
|---|---|---|
| `GET` | `/health` | `{"status": "ok"}` |
| `GET` | `/docs` | Swagger UI |

**Глобальний ліміт**: 200 запитів/хвилину на IP для всіх ендпоінтів.

## Безпека

### JWT-токени

Система використовує три типи токенів з префіксами у `sub`:

| Тип | Префікс `sub` | Час дії | Призначення |
|---|---|---|---|
| access | `user:<uuid>` | 15 хв | Офіцери |
| refresh | `refresh:<uuid>` | 7 днів | Оновлення access |
| family | `family:<uuid>` | 1 год | Портал родичів |

Кожен тип перевіряється окремо — refresh-токен відхиляється на officer-ендпоінтах і навпаки.

### Ролі

| Роль | Можливості |
|---|---|
| `search_officer` | Повний доступ: всі справи, управління підрозділами та офіцерами |
| `unit_officer` | Лише справи свого підрозділу, не може керувати units/users |

## Міграції

```bash
# застосувати всі
alembic upgrade head

# створити нову
alembic revision --autogenerate -m "опис"

# відкотити останню
alembic downgrade -1
```

Три наявні міграції:
- `0001` — початкова схема (users, units, cases, case_status_history, family_members)
- `0002` — PostgreSQL sequences для генерації номерів справ (`case_seq_YYYY`)
- `0003` — seed-дані: 1 підрозділ, 2 офіцери, 1 справа з хронологією та членом сім'ї

## Статуси справ та дозволені переходи

```
missing ──→ searching ──→ prisoner ──→ returned ──→ closed
   │                │         │
   └──→ found_alive ┘         └──→ confirmed_dead ──→ closed
   │                │
   └──→ prisoner    └──→ confirmed_dead
   └──→ confirmed_dead
```

| Поточний статус | Дозволені наступні |
|---|---|
| `missing` | `searching`, `prisoner`, `found_alive`, `confirmed_dead` |
| `searching` | `prisoner`, `found_alive`, `confirmed_dead` |
| `prisoner` | `returned`, `confirmed_dead` |
| `found_alive` | `returned` |
| `confirmed_dead` | `closed` |
| `returned` | `closed` |
| `closed` | — (термінальний) |

## Email-сповіщення

При зміні статусу справи система автоматично надсилає email усім членам сім'ї, у яких увімкнено `notify_email=true`. Відправлення відбувається у фоновому завданні FastAPI (`BackgroundTasks`), щоб не блокувати відповідь API.

Якщо `SMTP_HOST` або `SMTP_USER` порожні — сповіщення мовчки пропускаються.

## Тестові облікові дані (seed)

| Email | Пароль | Роль |
|---|---|---|
| `admin@zsu.test` | `Admin1234!` | `search_officer` |
| `officer@zsu.test` | `Officer1234!` | `unit_officer` |
| `family@test.com` | `Family1234!` | родич (family portal) |
