# Full-Stack Calculator

A keyboard- and touch-friendly calculator with basic arithmetic, powers, square roots, and percentages. A React + TypeScript frontend sends calculations to a Go JSON API and keeps the eight most recent successful results in memory. No database or external service is required.

## Architecture

```text
Containerized (one browser origin)

Browser -- HTTP :8080 --> Nginx (frontend :80)
                           |-- /       -> React/Vite static bundle
                           `-- /api/*  -> backend:8080
                                              |
                                     Go HTTP handler
                                              |
                                      Calculator logic

Native development

Browser <-- :5173 -- Vite dev server
   `------- :8080 -- Go API (CORS allows http://localhost:5173)
```

- [`backend/`](./backend/) holds the Go server, HTTP handlers, arithmetic, and tests.
- [`frontend/`](./frontend/) holds the React components, calculator hook, typed API client, and tests.

## Prerequisites

- **Go 1.22+** and Make for the native backend. Race-enabled tests also need a working C compiler on supported platforms.
- **Node.js 20+ with npm** for the native frontend. Use Node **20.19+**, **22.12+** on the 22 line, or **24+** for the Vite toolchain.
- **Docker Engine or Docker Desktop with Compose** is optional. With Docker, Go, Make, and Node are not needed on the host.

## Run locally

1. From the repository root, start the backend in a terminal:

   ```sh
   make -C backend run
   ```

   Check it with `curl http://localhost:8080/api/v1/health`. The server uses port `8080` by default and allows browser requests from `http://localhost:5173`. Set `PORT` and/or `ALLOWED_ORIGIN` when starting it to use different values.

2. In a second terminal, start the frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

3. Open [http://localhost:5173](http://localhost:5173). Use the keypad or type numbers and `+ - * / ^ %`; press Enter to calculate, Backspace to delete, or Escape to clear. Use the `√x` key for square roots. For percentages, enter the percentage first and the base second: `15 % 80` gives `12`.

The frontend defaults to `http://localhost:8080`. To point it at a different backend, start Vite with, for example, `VITE_API_BASE_URL=http://localhost:8081 npm run dev`. Vite reads that setting at startup or build time. Match the backend's `ALLOWED_ORIGIN` to the exact browser origin, with no trailing slash, if you change the Vite host or port.

## Run with Docker Compose

From the repository root, with host port `8080` free:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). The API is available under `/api/v1` on that same address; the Go container has no separately published port. Compose waits for the API health check before starting Nginx. Stop the stack with Ctrl+C, then run `docker compose down` to remove its containers and network.

## REST API

The commands below use `http://localhost:8080` and work with either the native backend or the Compose deployment.

### `GET /api/v1/health`

```sh
curl -i http://localhost:8080/api/v1/health
```

`200 OK`:

```json
{"status":"ok"}
```

### `POST /api/v1/calculate`

Send a single JSON object with `operation` and a finite number `a`. Supply a finite number `b` for binary operations; `sqrt` ignores `b`, so omit it. Unknown fields are rejected. Successful responses contain the operation, a numeric result, and a human-readable expression.

| `operation` | Calculation | Needs `b`? |
| --- | --- | --- |
| `add` | `a + b` | Yes |
| `subtract` | `a - b` | Yes |
| `multiply` | `a × b` | Yes |
| `divide` | `a ÷ b` | Yes |
| `power` | `a` raised to `b` | Yes |
| `percentage` | `a` percent of `b` | Yes |
| `sqrt` | Square root of `a` | No |

**Binary request — `200 OK`**

```sh
curl -i http://localhost:8080/api/v1/calculate \
  -H 'Content-Type: application/json' \
  --data '{"operation":"add","a":20,"b":22}'
```

```json
{"operation":"add","result":42,"expression":"20 + 22"}
```

**Unary request — `200 OK`**

```sh
curl -i http://localhost:8080/api/v1/calculate \
  -H 'Content-Type: application/json' \
  --data '{"operation":"sqrt","a":81}'
```

```json
{"operation":"sqrt","result":9,"expression":"sqrt(81)"}
```

### Error responses

**`422 DIVISION_BY_ZERO`**

```sh
curl -i http://localhost:8080/api/v1/calculate \
  -H 'Content-Type: application/json' \
  --data '{"operation":"divide","a":8,"b":0}'
```

```json
{"error":{"code":"DIVISION_BY_ZERO","message":"Division by zero is not allowed"}}
```

**`400 INVALID_INPUT`**

```sh
curl -i http://localhost:8080/api/v1/calculate \
  -H 'Content-Type: application/json' \
  --data '{"operation":"add","a":20,"b":"22"}'
```

```json
{"error":{"code":"INVALID_INPUT","message":"Operand b must be a finite JSON number"}}
```

**`422 NEGATIVE_SQRT`**

```sh
curl -i http://localhost:8080/api/v1/calculate \
  -H 'Content-Type: application/json' \
  --data '{"operation":"sqrt","a":-1}'
```

```json
{"error":{"code":"NEGATIVE_SQRT","message":"Square root of a negative number is not allowed"}}
```

Other calculation errors use the same `error.code` / `error.message` envelope:

| Status | Code | When |
| --- | --- | --- |
| 400 | `INVALID_JSON` | Malformed JSON, unknown field, or a body that isn't exactly one request object |
| 400 | `MISSING_OPERATION` | `operation` is missing, empty, or null |
| 400 | `MISSING_OPERAND` | A required operand is missing or null |
| 400 | `INVALID_OPERATION` | The operation is not supported |
| 413 | `BODY_TOO_LARGE` | The request body exceeds 4 KiB |
| 422 | `INVALID_RESULT` | The operation has no real-valued result, such as a negative base to a noninteger power |
| 422 | `OVERFLOW` | The operation does not produce a finite result |
| 500 | `INTERNAL_ERROR` | An unexpected server error |

Unknown routes return `404`; unsupported methods on the documented routes return `405`.

## Tests, coverage, and production builds

### Backend

From the repository root:

```sh
make -C backend test
make -C backend coverage
(cd backend && go build ./...)
```

The suite covers the service and HTTP handlers, including validation, floating-point edge cases, and JSON responses. The coverage target runs the suite with the race detector and prints per-function coverage from `backend/coverage.out`. To open an HTML report, run `cd backend && go tool cover -html=coverage.out`.

Example output (excerpt):

```text
--- PASS: TestCalculateEndpoint
--- PASS: TestCalculateErrors
PASS
coverage: 95.5% of statements
ok      sezzle-calculator/backend/internal/calculator  1.427s  coverage: 95.5% of statements
```

### Frontend

From the repository root:

```sh
cd frontend
npm ci
npm test
npm run test:coverage
npm run build
```

Vitest runs the API-client, hook, and React component tests. The coverage command prints the summary and writes a browsable report to `frontend/coverage/index.html`; the production build outputs `frontend/dist/`.

Example output (excerpt):

```text
Test Files  3 passed (3)
     Tests  17 passed (17)
Lines      : 96.57% ( 141/146 )
```

## Key design decisions and trade-offs

- **Go standard library and layered backend.** `net/http` and `encoding/json` are enough for two routes, strict decoding, and JSON responses without a framework. The HTTP layer owns transport concerns; the calculator service is independently testable and doesn't depend on HTTP.
- **One endpoint for unary and binary operations.** The frontend uses one request path and a typed union. The API validates `b` only for binary operations, so the unary payload stays small without requiring a second route.
- **Floating-point arithmetic.** JavaScript numbers and Go `float64` use binary floating point, so `0.1 + 0.2` can return `0.30000000000000004`. The app preserves the returned value instead of silently rounding it. The service rejects non-finite results and scales percentage operands to avoid intermediate overflow. The calculator is not intended for exact decimal accounting.
- **Client vs. server validation.** The client catches incomplete or nonnumeric entry before sending a request, and uses a request timeout and cancellation. The backend remains authoritative: it validates incoming JSON, operation requirements, numeric range, and domain errors such as division by zero. History keeps successful results only and resets on refresh.
- **CORS locally, same-origin in Compose.** Native Vite and Go run on separate origins; the Go server allows the configured frontend origin. In Compose, the frontend is built with a relative API URL and Nginx forwards `/api/` to Go on the private Docker network. The browser needs neither a CORS exception nor knowledge of the backend hostname.
