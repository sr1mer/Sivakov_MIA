# Специфікація системи "Повернення" (Povernennya)

> Версія: 1.1 (виправлена)  
> Дата: 2026-05-12

---

## Зміст

1. [Огляд системи](#1-огляд-системи)
2. [Технічний стек](#2-технічний-стек)
3. [Архітектура та структура проекту](#3-архітектура-та-структура-проекту)
4. [Моделі даних](#4-моделі-даних)
5. [Бізнес-логіка](#5-бізнес-логіка)
6. [API специфікація](#6-api-специфікація)
7. [Фронтенд](#7-фронтенд)
8. [Безпека](#8-безпека)
9. [Інфраструктура](#9-інфраструктура)
10. [Змінні середовища](#10-змінні-середовища)
11. [Seed-дані](#11-seed-дані)
12. [Поза межами MVP](#12-поза-межами-mvp)
13. [Етапи реалізації](#13-етапи-реалізації)

---

## 1. Огляд системи

**Назва:** Повернення (Povernennya)  
**Призначення:** Вебсистема для обліку зниклих безвісти військовослужбовців ЗСУ та комунікації з їхніми сім'ями.

**Три ролі користувачів:**

| Роль | Опис | Доступ |
|------|------|--------|
| `unit_officer` | Офіцер підрозділу | Справи тільки свого підрозділу |
| `search_officer` | Офіцер з розшуку | Усі справи, управління системою |
| `family_member` | Член сім'ї | Тільки статус і публічна інформація своєї справи |

**Ключова архітектурна рішення:** Члени сім'ї (`FamilyMember`) є **окремою сутністю** від `User`. Таблиця `User` містить лише офіцерів. `FamilyMember` має власну аутентифікацію через окремий endpoint, власну таблицю і власний JWT-контекст.

---

## 2. Технічний стек

| Шар | Технологія |
|-----|-----------|
| Backend | Python 3.11 + FastAPI |
| Frontend | React 18 + TypeScript + Vite |
| UI компоненти | Ant Design 5.x |
| База даних | PostgreSQL 15 |
| ORM | SQLAlchemy 2.0 (async) + Alembic |
| Аутентифікація | JWT (python-jose) + bcrypt |
| Email | SMTP via smtplib (або SendGrid SDK) |
| Контейнеризація | Docker + Docker Compose |
| API документація | OpenAPI/Swagger (вбудований у FastAPI) |
| Rate limiting | slowapi (Starlette middleware) |

---

## 3. Архітектура та структура проекту

```
povernennya/
├── backend/
│   ├── app/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── router.py        # POST /auth/login, /auth/refresh, GET /auth/me
│   │   │   │   ├── service.py       # JWT creation/verify, password hashing
│   │   │   │   ├── models.py        # User SQLAlchemy model
│   │   │   │   └── schemas.py       # Pydantic schemas
│   │   │   ├── cases/
│   │   │   │   ├── router.py        # CRUD для справ + зміна статусів
│   │   │   │   ├── service.py       # Бізнес-логіка, генерація номера, перевірка переходів
│   │   │   │   ├── models.py        # Case, CaseStatusHistory
│   │   │   │   └── schemas.py
│   │   │   ├── units/
│   │   │   │   ├── router.py        # CRUD підрозділів
│   │   │   │   ├── models.py
│   │   │   │   └── schemas.py
│   │   │   ├── family/
│   │   │   │   ├── router.py        # /family/login, /family/my-case, etc.
│   │   │   │   ├── service.py       # Family auth логіка
│   │   │   │   ├── models.py        # FamilyMember model
│   │   │   │   └── schemas.py
│   │   │   ├── users/
│   │   │   │   ├── router.py        # CRUD користувачів (search_officer only)
│   │   │   │   ├── models.py        # (re-exports User з auth)
│   │   │   │   └── schemas.py
│   │   │   └── notifications/
│   │   │       └── service.py       # Email при зміні статусу
│   │   ├── core/
│   │   │   ├── config.py            # Pydantic Settings з env-змінних + валідація JWT_SECRET
│   │   │   ├── database.py          # Async SQLAlchemy engine + session factory
│   │   │   ├── security.py          # JWT encode/decode, password utils
│   │   │   ├── dependencies.py      # get_current_user, require_role, get_current_family
│   │   │   ├── rate_limit.py        # slowapi limiter instance
│   │   │   └── sequences.py         # PostgreSQL sequence для case_number
│   │   └── main.py                  # FastAPI init, routers, CORS, rate limit middleware
│   ├── alembic/
│   │   ├── versions/
│   │   └── env.py
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.ts            # Axios instance з JWT interceptor + refresh logic
│   │   │   ├── auth.ts              # Auth API calls
│   │   │   ├── cases.ts             # Cases API calls
│   │   │   ├── family.ts            # Family API calls
│   │   │   └── units.ts             # Units API calls
│   │   ├── pages/
│   │   │   ├── Login.tsx
│   │   │   ├── officer/
│   │   │   │   ├── Dashboard.tsx    # Список справ з фільтрами і пагінацією
│   │   │   │   ├── CaseCreate.tsx   # Форма нової справи
│   │   │   │   └── CaseDetail.tsx   # Деталі справи + зміна статусу + тайmline
│   │   │   └── family/
│   │   │       ├── FamilyLogin.tsx
│   │   │       └── FamilyCase.tsx   # Read-only вид статусу
│   │   ├── components/
│   │   │   ├── StatusBadge.tsx      # Кольоровий бейдж статусу
│   │   │   ├── CaseTimeline.tsx     # Хронологія змін статусу
│   │   │   └── ProtectedRoute.tsx   # Захист роутів по ролі
│   │   ├── store/
│   │   │   ├── authStore.ts         # Zustand: officer auth state
│   │   │   └── familyStore.ts       # Zustand: family auth state
│   │   ├── types/
│   │   │   └── index.ts             # TypeScript інтерфейси
│   │   └── App.tsx                  # Router setup
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml
```

---

## 4. Моделі даних

### 4.1 User (тільки офіцери)

```sql
id            UUID, primary key, default gen_random_uuid()
email         VARCHAR(255), unique, not null
password_hash VARCHAR(255), not null
full_name     VARCHAR(255), not null
role          ENUM('unit_officer', 'search_officer'), not null
unit_id       UUID, FK → Unit (nullable; null для search_officer)
is_active     BOOLEAN, default true, not null
created_at    TIMESTAMP WITH TIME ZONE, default now()
```

> Роль `family_member` **відсутня** в цій таблиці. Члени сім'ї — окрема сутність.

---

### 4.2 Unit (Військовий підрозділ)

```sql
id         UUID, primary key, default gen_random_uuid()
name       VARCHAR(255), not null           -- "44 ОАБр"
code       VARCHAR(50), unique, not null    -- "44-OABr"
created_at TIMESTAMP WITH TIME ZONE, default now()
```

---

### 4.3 Case (Справа зниклого)

```sql
id                UUID, primary key, default gen_random_uuid()
case_number       VARCHAR(20), unique, not null  -- формат: ZB-2024-00001 (PostgreSQL sequence)
unit_id           UUID, FK → Unit, not null
created_by        UUID, FK → User, not null
status            case_status_enum, not null, default 'missing'

-- Дані особи
person_full_name  VARCHAR(255), not null
person_rank       VARCHAR(100), not null
person_dob        DATE, nullable, check (person_dob <= CURRENT_DATE)
person_call_sign  VARCHAR(100), nullable

-- Обставини зникнення
disappeared_at    TIMESTAMP WITH TIME ZONE, not null
disappeared_place VARCHAR(500), not null
circumstances     TEXT, not null
last_contact_info TEXT, nullable

-- Документи (текстові нотатки)
documents_notes   TEXT, nullable

-- Внутрішні нотатки
notes             TEXT, nullable

created_at        TIMESTAMP WITH TIME ZONE, default now()
updated_at        TIMESTAMP WITH TIME ZONE, default now()
```

**ENUM `case_status_enum`:**
```sql
CREATE TYPE case_status_enum AS ENUM (
  'missing', 'searching', 'prisoner',
  'found_alive', 'confirmed_dead', 'returned', 'closed'
);
```

**Генерація `case_number`:**
```sql
-- Окремий sequence на рік (керується в коді, не нативним DEFAULT)
-- Формат: ZB-{YYYY}-{sequence:05d}
-- Приклад: ZB-2024-00001
-- Реалізація: PostgreSQL sequence "case_number_seq_{year}", атомарна операція
```

---

### 4.4 CaseStatusHistory

```sql
id          UUID, primary key, default gen_random_uuid()
case_id     UUID, FK → Case, not null
changed_by  UUID, FK → User, not null
old_status  case_status_enum, not null
new_status  case_status_enum, not null
comment     TEXT, nullable
is_public   BOOLEAN, not null, default false  -- true = видимий родичам
changed_at  TIMESTAMP WITH TIME ZONE, default now()
```

> `is_public = true` — коментар відображається в сімейному порталі.  
> `is_public = false` — внутрішня нотатка, прихована від родичів.

---

### 4.5 FamilyMember

```sql
id            UUID, primary key, default gen_random_uuid()
case_id       UUID, FK → Case, not null
full_name     VARCHAR(255), not null
relation      VARCHAR(100), not null    -- "дружина", "мати", "батько"
email         VARCHAR(255), unique, not null
password_hash VARCHAR(255), not null
notify_email  BOOLEAN, not null, default true
created_at    TIMESTAMP WITH TIME ZONE, default now()
```

> Поле `access_token` **видалено** як непотрібне (не використовується в MVP).  
> `FamilyMember.email` та `User.email` живуть у різних таблицях — конфлікту немає на рівні DB. Унікальність в межах своєї таблиці.

---

## 5. Бізнес-логіка

### 5.1 Дозволені переходи статусів

```python
ALLOWED_TRANSITIONS: dict[str, list[str]] = {
    "missing":        ["searching", "prisoner", "found_alive", "confirmed_dead"],
    "searching":      ["prisoner", "found_alive", "confirmed_dead"],
    "prisoner":       ["returned", "confirmed_dead"],
    "found_alive":    ["returned"],
    "confirmed_dead": ["closed"],
    "returned":       ["closed"],
    "closed":         [],  # термінальний стан
}
```

При спробі недозволеного переходу — HTTP 422 з поясненням.

---

### 5.2 Генерація номера справи

```python
# Атомарно через PostgreSQL sequence (без race condition)
async def generate_case_number(db: AsyncSession, year: int) -> str:
    seq_name = f"case_seq_{year}"
    # CREATE SEQUENCE IF NOT EXISTS case_seq_{year} START 1
    result = await db.execute(text(f"SELECT nextval('{seq_name}')"))
    seq_val = result.scalar()
    return f"ZB-{year}-{seq_val:05d}"
```

---

### 5.3 Email-сповіщення при зміні статусу

Тригер: `PATCH /cases/{id}/status`  
Отримувачі: всі `FamilyMember` де `case_id = case.id` AND `notify_email = true`  
Вміст листа (українською):
- Номер справи
- ПІБ військовослужбовця
- Новий статус (у перекладі)
- Дата і час зміни
- Підпис: "Система Повернення — ЗСУ"

Помилки надсилання логуються, але **не перешкоджають** зміні статусу.

---

### 5.4 Фільтрація по ролі

| Ендпоінт | `unit_officer` | `search_officer` |
|----------|---------------|-----------------|
| `GET /cases/` | Тільки `unit_id = current_user.unit_id` | Всі справи |
| `GET /cases/{id}` | Тільки справи свого підрозділу | Будь-яка справа |
| `GET /units/` | Заборонено (403) | Всі підрозділи |
| `POST /units/` | Заборонено (403) | Дозволено |
| `GET /users/` | Заборонено (403) | Всі користувачі |
| `POST /users/` | Заборонено (403) | Дозволено |

---

### 5.5 Валідація при запуску (startup check)

```python
# app/core/config.py
@validator("JWT_SECRET")
def jwt_secret_must_be_strong(cls, v):
    if len(v) < 32:
        raise ValueError("JWT_SECRET must be at least 32 characters")
    if v == "change-this-in-production-min-32-chars":
        raise ValueError("JWT_SECRET must be changed from default value")
    return v
```

---

## 6. API специфікація

### Базові правила

- Всі захищені ендпоінти вимагають заголовок: `Authorization: Bearer <access_token>`
- Відповіді: `application/json`
- Помилки валідації: HTTP 422 з деталями
- Unauthorized: HTTP 401
- Forbidden: HTTP 403
- Not Found: HTTP 404

---

### 6.1 Auth (офіцери)

#### `POST /auth/login`
Вхід офіцера.

**Body:**
```json
{
  "email": "string",
  "password": "string"
}
```

**Response 200:**
```json
{
  "access_token": "string",
  "refresh_token": "string",
  "token_type": "bearer",
  "expires_in": 900
}
```

**Rate limit:** 10 запитів / хвилину з однієї IP.

---

#### `POST /auth/refresh`
Оновлення access token за допомогою refresh token.

**Body:**
```json
{
  "refresh_token": "string"
}
```

**Response 200:**
```json
{
  "access_token": "string",
  "token_type": "bearer",
  "expires_in": 900
}
```

**Примітка:** Refresh token не оновлюється (sliding session — поза MVP scope).

---

#### `GET /auth/me`
Інформація про поточного офіцера.

**Response 200:**
```json
{
  "id": "uuid",
  "email": "string",
  "full_name": "string",
  "role": "unit_officer | search_officer",
  "unit_id": "uuid | null",
  "is_active": true
}
```

---

### 6.2 Cases

#### `GET /cases/`
Список справ з фільтрацією і пагінацією.

**Query params:**
| Параметр | Тип | Опис |
|----------|-----|------|
| `status` | string | Фільтр по статусу |
| `unit_id` | uuid | Фільтр по підрозділу (тільки для `search_officer`) |
| `search` | string | Пошук по ПІБ або номеру справи (ILIKE) |
| `page` | int | Номер сторінки, default: 1 |
| `page_size` | int | Розмір сторінки, default: 20, max: 100 |

**Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "case_number": "ZB-2024-00001",
      "person_full_name": "string",
      "person_rank": "string",
      "unit_id": "uuid",
      "unit_name": "string",
      "status": "missing",
      "disappeared_at": "ISO8601",
      "updated_at": "ISO8601"
    }
  ],
  "total": 100,
  "page": 1,
  "page_size": 20,
  "pages": 5
}
```

---

#### `POST /cases/`
Створення нової справи.

**Roles:** `unit_officer`, `search_officer`

**Body:**
```json
{
  "person_full_name": "string",
  "person_rank": "string",
  "person_dob": "YYYY-MM-DD | null",
  "person_call_sign": "string | null",
  "disappeared_at": "ISO8601",
  "disappeared_place": "string",
  "circumstances": "string",
  "last_contact_info": "string | null",
  "documents_notes": "string | null",
  "notes": "string | null"
}
```

**Поведінка:**
- `unit_id` береться з `current_user.unit_id` (для `unit_officer`)
- `search_officer` може передати `unit_id` в body
- `case_number` генерується автоматично через sequence
- Початковий статус: `"missing"`

**Response 201:** Повний об'єкт Case

---

#### `GET /cases/{id}`
Деталі справи з повною історією статусів.

**Response 200:**
```json
{
  "id": "uuid",
  "case_number": "ZB-2024-00001",
  "unit_id": "uuid",
  "unit_name": "string",
  "created_by": "uuid",
  "status": "missing",
  "person_full_name": "string",
  "person_rank": "string",
  "person_dob": "YYYY-MM-DD | null",
  "person_call_sign": "string | null",
  "disappeared_at": "ISO8601",
  "disappeared_place": "string",
  "circumstances": "string",
  "last_contact_info": "string | null",
  "documents_notes": "string | null",
  "notes": "string | null",
  "created_at": "ISO8601",
  "updated_at": "ISO8601",
  "status_history": [
    {
      "id": "uuid",
      "old_status": "missing",
      "new_status": "searching",
      "comment": "string | null",
      "is_public": false,
      "changed_by_name": "string",
      "changed_at": "ISO8601"
    }
  ],
  "family_members": [
    {
      "id": "uuid",
      "full_name": "string",
      "relation": "string",
      "email": "string",
      "notify_email": true
    }
  ]
}
```

---

#### `PATCH /cases/{id}`
Оновлення деталей справи (не статусу).

**Body (всі поля опціональні):**
```json
{
  "circumstances": "string",
  "last_contact_info": "string",
  "documents_notes": "string",
  "notes": "string"
}
```

**Response 200:** Оновлений об'єкт Case (без history)

---

#### `PATCH /cases/{id}/status`
Зміна статусу справи.

**Body:**
```json
{
  "new_status": "searching",
  "comment": "string | null",
  "is_public": false
}
```

**Поведінка:**
1. Перевірити `ALLOWED_TRANSITIONS[current_status]` — якщо `new_status` не в списку, повернути 422
2. Оновити `Case.status` та `Case.updated_at`
3. Створити запис `CaseStatusHistory`
4. Асинхронно (background task) надіслати email усім `FamilyMember.notify_email = true`

**Response 200:**
```json
{
  "id": "uuid",
  "status": "searching",
  "updated_at": "ISO8601",
  "history_entry": {
    "id": "uuid",
    "old_status": "missing",
    "new_status": "searching",
    "comment": "string | null",
    "is_public": false,
    "changed_at": "ISO8601"
  }
}
```

**Помилка переходу (422):**
```json
{
  "detail": "Перехід з 'returned' до 'missing' не дозволений. Дозволені переходи: ['closed']"
}
```

---

#### `POST /cases/{id}/family-members`
Додавання члена сім'ї до справи.

**Roles:** `search_officer`, `unit_officer` (свого підрозділу)

**Body:**
```json
{
  "full_name": "string",
  "relation": "string",
  "email": "string",
  "password": "string",
  "notify_email": true
}
```

**Поведінка:**
- Хешувати `password` через bcrypt
- `email` має бути унікальним у таблиці `FamilyMember`

**Response 201:**
```json
{
  "id": "uuid",
  "case_id": "uuid",
  "full_name": "string",
  "relation": "string",
  "email": "string",
  "notify_email": true,
  "created_at": "ISO8601"
}
```

---

### 6.3 Family Portal

#### `POST /family/login`
Вхід члена сім'ї.

**Body:**
```json
{
  "email": "string",
  "password": "string"
}
```

**Поведінка:** Шукає в таблиці `FamilyMember` (не `User`). Повертає окремий JWT із `sub = family:{family_member_id}` для чіткого розрізнення типу токена.

**Response 200:**
```json
{
  "access_token": "string",
  "token_type": "bearer",
  "expires_in": 3600
}
```

> Family access token живе 1 годину (не 15 хвилин — менш критичний доступ, краший UX). Refresh не потрібен.

**Rate limit:** 10 запитів / хвилину з однієї IP.

---

#### `GET /family/my-case`
Публічні дані справи для родича.

**Auth:** Bearer token від `POST /family/login`

**Response 200:**
```json
{
  "case_number": "ZB-2024-00001",
  "person_full_name": "string",
  "person_rank": "string",
  "status": "searching",
  "status_label": "В розшуку",
  "status_updated_at": "ISO8601"
}
```

> **Не повертаються:** `circumstances`, `notes`, `documents_notes`, `last_contact_info`, `disappeared_place`, дані інших військовослужбовців.

---

#### `GET /family/status-history`
Публічна хронологія змін статусу.

**Auth:** Bearer token від `POST /family/login`

**Response 200:**
```json
{
  "items": [
    {
      "old_status": "missing",
      "old_status_label": "Зник безвісти",
      "new_status": "searching",
      "new_status_label": "В розшуку",
      "comment": "string | null",
      "changed_at": "ISO8601"
    }
  ]
}
```

> Повертаються тільки записи де `is_public = true`. `changed_by_name` не повертається (оперативна інформація).

---

### 6.4 Units

#### `GET /units/`
**Roles:** `search_officer`

**Response 200:**
```json
{
  "items": [
    { "id": "uuid", "name": "string", "code": "string", "created_at": "ISO8601" }
  ],
  "total": 5
}
```

#### `POST /units/`
**Roles:** `search_officer`

**Body:**
```json
{ "name": "string", "code": "string" }
```

**Response 201:** Об'єкт Unit

---

### 6.5 Users

#### `GET /users/`
**Roles:** `search_officer`

**Query params:** `role`, `unit_id`, `is_active`, `page`, `page_size`

**Response 200:**
```json
{
  "items": [
    {
      "id": "uuid",
      "email": "string",
      "full_name": "string",
      "role": "string",
      "unit_id": "uuid | null",
      "unit_name": "string | null",
      "is_active": true,
      "created_at": "ISO8601"
    }
  ],
  "total": 10,
  "page": 1,
  "page_size": 20
}
```

#### `POST /users/`
**Roles:** `search_officer`

**Body:**
```json
{
  "email": "string",
  "password": "string",
  "full_name": "string",
  "role": "unit_officer | search_officer",
  "unit_id": "uuid | null"
}
```

**Валідація:** `unit_id` обов'язковий якщо `role = unit_officer`.

**Response 201:** Об'єкт User (без `password_hash`)

#### `PATCH /users/{id}`
**Roles:** `search_officer`

**Body (всі опціональні):**
```json
{
  "full_name": "string",
  "is_active": false,
  "unit_id": "uuid | null"
}
```

**Response 200:** Оновлений об'єкт User

---

## 7. Фронтенд

### 7.1 Маршрути

| Шлях | Компонент | Доступ |
|------|-----------|--------|
| `/login` | Login | Публічний |
| `/family/login` | FamilyLogin | Публічний |
| `/dashboard` | Dashboard | `unit_officer`, `search_officer` |
| `/cases/new` | CaseCreate | `unit_officer`, `search_officer` |
| `/cases/:id` | CaseDetail | `unit_officer`, `search_officer` |
| `/family/case` | FamilyCase | `family_member` (family token) |

### 7.2 Axios interceptor (авто-refresh)

```typescript
// api/client.ts
// На 401: спробувати POST /auth/refresh
// Якщо refresh успішний — повторити оригінальний запит
// Якщо refresh провалився — розлогінити, redirect на /login
```

### 7.3 Сторінки

**Dashboard (`/dashboard`)**
- Таблиця: Справа №, ПІБ, Звання, Підрозділ, Статус (badge), Дата зникнення, Оновлено
- Фільтри: статус (Select), пошук (Input), підрозділ (тільки `search_officer`)
- Пагінація: Ant Design Pagination, синхронізується з query params URL
- Кнопка "Нова справа"

**CaseDetail (`/cases/:id`)**
- Блок інформації про особу
- Блок обставин
- Секція зміни статусу: dropdown з дозволеними наступними статусами, textarea для коментаря, checkbox "Публічний коментар", кнопка "Змінити статус"
- Timeline (CaseTimeline) — від новіших до старіших, внутрішні коментарі виділені кольором
- Секція "Члени сім'ї" з кнопкою додавання
- Кнопка редагування деталей

**FamilyCase (`/family/case`)**
- Статус з іконкою та кольором (великий, помітний)
- Дата останнього оновлення
- Хронологія публічних змін
- Статична секція "Корисні контакти":
  - Координаційний штаб з питань поводження з військовополоненими: 0 800 XXX XXX
  - Національна поліція України: 102
  - Червоний Хрест Україна: +380 44 XXX XXXX
  - Уповноважений з прав людини: hotline

### 7.4 Статуси — кольори та мітки

| Статус | Мітка | Колір Ant Design |
|--------|-------|-----------------|
| `missing` | Зник безвісти | `red` |
| `searching` | В розшуку | `orange` |
| `prisoner` | У полоні | `purple` |
| `found_alive` | Знайдений живим | `cyan` |
| `confirmed_dead` | Підтверджено загибель | `default` (сірий) |
| `returned` | Повернувся | `green` |
| `closed` | Справу закрито | `default` |

---

## 8. Безпека

### 8.1 JWT

| Параметр | Офіцери | Родичі |
|----------|---------|--------|
| Access token TTL | 15 хвилин | 1 година |
| Refresh token TTL | 7 днів | — (немає) |
| Алгоритм | HS256 | HS256 |
| Subject format | `user:{user_id}` | `family:{family_id}` |

Decode middleware перевіряє префікс `sub` — токен родича не можна використати на офіцерських ендпоінтах і навпаки.

### 8.2 Rate Limiting (slowapi)

| Ендпоінт | Ліміт |
|----------|-------|
| `POST /auth/login` | 10 req/min per IP |
| `POST /family/login` | 10 req/min per IP |
| Всі інші | 200 req/min per IP |

### 8.3 CORS

Дозволений origin: значення з env `ALLOWED_ORIGINS` (список через кому).  
За замовчуванням для dev: `http://localhost:3000`.

### 8.4 Паролі

- bcrypt з cost factor 12
- Мінімальна довжина пароля при створенні користувача: 8 символів

### 8.5 Ізоляція даних сім'ї

Ендпоінти `/family/*` перевіряють, що поточний `FamilyMember.case_id` збігається з запитуваною справою. Неможливо отримати дані чужої справи навіть при валідному токені.

---

## 9. Інфраструктура

### 9.1 docker-compose.yml

```yaml
version: "3.9"
services:

  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: povernennya
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 10
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgresql+asyncpg://postgres:postgres@db:5432/povernennya
      JWT_SECRET: ${JWT_SECRET}
      JWT_ALGORITHM: HS256
      ACCESS_TOKEN_EXPIRE_MINUTES: 15
      REFRESH_TOKEN_EXPIRE_DAYS: 7
      SMTP_HOST: ${SMTP_HOST}
      SMTP_PORT: ${SMTP_PORT:-587}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASSWORD: ${SMTP_PASSWORD}
      EMAILS_FROM: ${EMAILS_FROM:-noreply@povernennya.zsu}
      ALLOWED_ORIGINS: http://localhost:3000
    ports:
      - "8000:8000"

  frontend:
    build: ./frontend
    environment:
      VITE_API_URL: http://localhost:8000
    ports:
      - "3000:3000"
    depends_on:
      - backend

volumes:
  postgres_data:
```

### 9.2 Alembic міграції

```
alembic/versions/
  0001_initial_schema.py       — всі таблиці + ENUM типи
  0002_case_sequences.py       — функція/sequence для case_number
  0003_seed_data.py            — тестові дані (тільки для dev)
```

Автоматичний запуск при старті:
```python
# main.py lifespan event
async def lifespan(app: FastAPI):
    await run_migrations()
    yield
```

---

## 10. Змінні середовища

### Backend (`.env`)

```env
# Database
DATABASE_URL=postgresql+asyncpg://postgres:postgres@db:5432/povernennya

# JWT — ОБОВ'ЯЗКОВО змінити в production (мін. 32 символи)
JWT_SECRET=your-super-secret-key-minimum-32-characters-long
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@email.com
SMTP_PASSWORD=your-app-password
SMTP_TLS=true
EMAILS_FROM=noreply@povernennya.zsu

# CORS
ALLOWED_ORIGINS=http://localhost:3000
```

### Frontend (`.env`)

```env
VITE_API_URL=http://localhost:8000
```

---

## 11. Seed-дані

Застосовуються через Alembic migration `0003_seed_data.py` або startup script для dev-середовища.

```
Підрозділ:
  name: "44 ОАБр", code: "44-OABr"

Користувачі:
  search_officer: email=admin@zsu.test, password=Admin1234!, full_name="Адміністратор Системи"
  unit_officer:   email=officer@zsu.test, password=Officer1234!, full_name="Іваненко Петро", unit=44-OABr

Демо-справа:
  case_number: ZB-2024-00001
  person_full_name: "Коваленко Михайло Іванович"
  person_rank: "Сержант"
  person_call_sign: "Кобра"
  disappeared_at: 2024-08-15T06:30:00Z
  disappeared_place: "Авдіївський напрямок, позиція H-14"
  circumstances: "Під час бойового виходу втратив зв'язок з підрозділом. Останній вихід на зв'язок о 06:30."

  Історія статусів (3 зміни):
    missing     → searching     (2024-08-15 08:00, is_public=true,  "Розпочато пошукові заходи")
    searching   → prisoner      (2024-09-02 14:00, is_public=true,  "За даними розвідки перебуває в полоні")
    prisoner    (поточний)

Член сім'ї:
  full_name: "Коваленко Олена Сергіївна"
  relation: "дружина"
  email: family@test.com
  password: Family1234!
  notify_email: true
```

---

## 12. Поза межами MVP

Наступне **не реалізується** в поточній версії:

- Завантаження файлів/документів (`documents_notes` — текст)
- Інтеграція з реєстрами МВС / Єдиний державний реєстр
- Мобільний застосунок
- WebSocket / real-time оновлення (polling прийнятний)
- Багатомовність (тільки українська)
- Скидання пароля
- SMS-сповіщення
- Карти / геолокація
- Експорт у PDF
- UI для аудиту (CaseStatusHistory достатньо)
- Двофакторна автентифікація
- Sliding refresh (автопродовження refresh token)
- Деактивація конкретного refresh token (logout = видалення з localStorage)

---

## 13. Етапи реалізації

### Етап 0 — Підготовка інфраструктури
**Тривалість:** 0.5 дня

- [ ] Ініціалізувати структуру проекту (папки згідно розділу 3)
- [ ] Налаштувати `docker-compose.yml` з трьома сервісами
- [ ] Налаштувати Alembic (`alembic init`, `env.py` для async)
- [ ] Написати `core/config.py` з валідацією `JWT_SECRET`
- [ ] Написати `core/database.py` (async engine, session factory)
- [ ] Перевірити `docker-compose up` — база піднімається і доступна

**Критерій готовності:** `docker-compose up` запускається без помилок, Alembic підключається до БД.

---

### Етап 1 — База даних і міграції
**Тривалість:** 1 день

- [ ] Написати SQLAlchemy моделі: `User`, `Unit`, `Case`, `CaseStatusHistory`, `FamilyMember`
- [ ] Визначити ENUM `case_status_enum` в Alembic міграції
- [ ] Написати міграцію `0001_initial_schema.py`
- [ ] Написати міграцію `0002_case_sequences.py` (PostgreSQL sequence для case_number)
- [ ] Написати міграцію `0003_seed_data.py` з тестовими даними (розділ 11)
- [ ] Запустити міграції, перевірити структуру таблиць через `psql`

**Критерій готовності:** Всі таблиці створені, seed-дані в БД, `case_number` генерується коректно.

---

### Етап 2 — Аутентифікація офіцерів
**Тривалість:** 1 день

- [ ] Написати `core/security.py`: `create_access_token`, `create_refresh_token`, `decode_token`
- [ ] Написати `core/dependencies.py`: `get_current_user` dependency
- [ ] Написати `auth/service.py`: `authenticate_user`, `verify_password`
- [ ] Написати `auth/router.py`: `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`
- [ ] Додати `slowapi` rate limiting на `/auth/login`
- [ ] Написати `core/dependencies.py`: `require_role` dependency (403 для неправильної ролі)
- [ ] Перевірити через Swagger: login → отримати token → `/auth/me` → refresh

**Критерій готовності:** Логін повертає token, `/auth/me` повертає дані офіцера, refresh оновлює access token, недійсний token → 401.

---

### Етап 3 — Units та Users
**Тривалість:** 0.5 дня

- [ ] Написати `units/router.py`: `GET /units/`, `POST /units/` (search_officer only)
- [ ] Написати `users/router.py`: `GET /users/`, `POST /users/`, `PATCH /users/{id}` (search_officer only)
- [ ] Додати валідацію: `unit_id` обов'язковий для `unit_officer`
- [ ] Перевірити через Swagger: `unit_officer` отримує 403 на ці ендпоінти

**Критерій готовності:** CRUD для Units і Users працює, права доступу перевірені.

---

### Етап 4 — Cases: CRUD
**Тривалість:** 1.5 дня

- [ ] Написати `cases/service.py`: `generate_case_number` (через PostgreSQL sequence)
- [ ] Написати `cases/router.py`: `POST /cases/`, `GET /cases/` з пагінацією та фільтрами
- [ ] Написати `GET /cases/{id}` з повною інформацією (status_history + family_members)
- [ ] Написати `PATCH /cases/{id}` (редагування деталей)
- [ ] Реалізувати фільтрацію по ролі: `unit_officer` бачить тільки свій підрозділ
- [ ] Перевірити через Swagger: створення справи, перегляд, фільтри, пагінація

**Критерій готовності:** Всі 4 CRUD-ендпоінти для справ працюють, ізоляція по підрозділу перевірена.

---

### Етап 5 — Cases: зміна статусу
**Тривалість:** 1 день

- [ ] Реалізувати `ALLOWED_TRANSITIONS` константу
- [ ] Написати `PATCH /cases/{id}/status`: перевірка переходу, оновлення `Case`, запис в `CaseStatusHistory`
- [ ] Написати `notifications/service.py`: відправка email через SMTP з `starttls()`
- [ ] Інтегрувати `BackgroundTasks` FastAPI для асинхронного email
- [ ] Написати `POST /cases/{id}/family-members`: додавання FamilyMember
- [ ] Перевірити: недозволений перехід → 422 з поясненням, email надсилається

**Критерій готовності:** Зміна статусу оновлює запис, записує history, надсилає email родичам. Помилки email не блокують зміну статусу.

---

### Етап 6 — Family Portal
**Тривалість:** 1 день

- [ ] Написати `family/service.py`: `authenticate_family_member`
- [ ] Написати `core/dependencies.py`: `get_current_family_member` (перевіряє prefix `family:` в JWT sub)
- [ ] Написати `family/router.py`: `POST /family/login`, `GET /family/my-case`, `GET /family/status-history`
- [ ] Переконатися що family token НЕ працює на офіцерських ендпоінтах (і навпаки)
- [ ] Перевірити: `GET /family/status-history` повертає тільки `is_public = true` записи
- [ ] Перевірити: жодних оперативних даних у відповіді

**Критерій готовності:** Логін родича, перегляд статусу і публічної history — всі три ендпоінти працюють. Оперативна інформація не видима.

---

### Етап 7 — Фронтенд: Auth та структура
**Тривалість:** 1 день

- [ ] Налаштувати Vite + TypeScript + Ant Design + React Router + Zustand
- [ ] Написати `api/client.ts`: Axios з interceptor для Bearer token і авто-refresh
- [ ] Написати `store/authStore.ts` і `store/familyStore.ts`
- [ ] Реалізувати `ProtectedRoute` компонент
- [ ] Написати сторінки `Login.tsx` і `FamilyLogin.tsx`
- [ ] Налаштувати роутинг (розділ 7.1)

**Критерій готовності:** Логін офіцера → redirect на `/dashboard`, логін родича → redirect на `/family/case`. Захищені роути недоступні без токена.

---

### Етап 8 — Фронтенд: Officer UI
**Тривалість:** 2 дні

- [ ] Написати `Dashboard.tsx`: таблиця, фільтри, пагінація, кнопка "Нова справа"
- [ ] Написати `CaseCreate.tsx`: форма з валідацією (Ant Design Form)
- [ ] Написати `StatusBadge.tsx`: кольоровий бейдж (таблиця кольорів — розділ 7.4)
- [ ] Написати `CaseTimeline.tsx`: Ant Design Timeline зі статусами
- [ ] Написати `CaseDetail.tsx`: вся інформація справи, секція зміни статусу, timeline
- [ ] Реалізувати форму додавання FamilyMember (модальне вікно)
- [ ] Перевірити dropdown статусів — показує тільки дозволені переходи

**Критерій готовності:** Повний CRUD-цикл справи через UI: створити → переглянути → змінити статус → додати родича.

---

### Етап 9 — Фронтенд: Family UI
**Тривалість:** 0.5 дня

- [ ] Написати `FamilyCase.tsx`: статус з іконкою/кольором, дата оновлення, публічна timeline
- [ ] Додати статичну секцію "Корисні контакти"
- [ ] Перевірити що оперативна інформація відсутня

**Критерій готовності:** Родич бачить статус, публічну history та контакти. Нічого зайвого.

---

### Етап 10 — Фінальна перевірка та полірування
**Тривалість:** 1 день

- [ ] End-to-end тест повного сценарію:
  - `search_officer` створює справу → призначає `unit_officer` → `unit_officer` логінується і бачить справу
  - `unit_officer` змінює статус → email надходить на `FamilyMember`
  - `FamilyMember` логінується → бачить оновлений статус і публічний коментар
- [ ] Перевірити всі 403/401/422 сценарії
- [ ] Перевірити race condition для `case_number` (2 паралельні запити)
- [ ] Переконатися що `JWT_SECRET` валідується при старті (замінити на короткий → backend не стартує)
- [ ] Перевірити `docker-compose up --build` з нуля на чистій машині
- [ ] Перевірити Swagger UI на `http://localhost:8000/docs`

**Критерій готовності:** Всі сценарії проходять, система підіймається з нуля через `docker-compose up --build`.

---

### Зведена таблиця етапів

| Етап | Назва | Тривалість | Залежності |
|------|-------|-----------|------------|
| 0 | Інфраструктура | 0.5 д | — |
| 1 | БД і міграції | 1 д | 0 |
| 2 | Auth офіцерів | 1 д | 1 |
| 3 | Units + Users | 0.5 д | 2 |
| 4 | Cases CRUD | 1.5 д | 3 |
| 5 | Зміна статусу | 1 д | 4 |
| 6 | Family Portal | 1 д | 5 |
| 7 | Frontend Auth | 1 д | 2 |
| 8 | Frontend Officer | 2 д | 7, 5 |
| 9 | Frontend Family | 0.5 д | 7, 6 |
| 10 | Фінальна перевірка | 1 д | 8, 9 |
| **Разом** | | **~11 днів** | |

