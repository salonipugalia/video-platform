<<<<<<< HEAD
# video-platform
A production-grade video processing and streaming platform built on an event-driven microservices architecture — handling upload, transcoding, storage, and delivery at scale.
=======
# 🎬 Video Platform

A production-grade, scalable video processing and streaming platform built with NestJS, MinIO, PostgreSQL, Kafka, and Redis. Designed with a startup-grade architecture that supports horizontal scaling, async event processing, service isolation, AI automation, and multi-region potential.

---

## 📐 Architecture Overview
(video-platform.png)

> The diagram above shows the full data flow: Client → NestJS Application → MinIO Object Storage, PostgreSQL, and Kafka Message Queue.

### Current Architecture (Phase 1 & 2)

```
Client Layer
    │
    ▼ POST /video/upload
NestJS Application
    ├── VideoController
    ├── VideoService ──────────────► MinIO (Object Storage)
    │       │                            ├── Original Videos
    │       ▼                            └── HLS Segments
    │   PostgreSQL (videos table)
    │       │
    │       ▼
    │   KafkaProducer ──────────────► Kafka Topic: video.uploaded
    │
    └── TranscoderService ◄────────── Kafka Consumer
            │
            ├── Download original from MinIO
            ├── FFmpeg HLS transcoding
            ├── Upload HLS segments to MinIO
            └── Update video status → READY
```

---

## 🗂️ Project Structure

```
video-platform/
├── infra/
│   └── docker-compose.yml        # All infrastructure services
├── services/
│   └── video-service/            # Core NestJS application
│       ├── src/
│       │   ├── video/            # Upload, metadata, streaming
│       │   ├── transcoder/       # FFmpeg HLS transcoding
│       │   ├── infrastructure/
│       │   │   ├── storage/      # MinIO S3-compatible client
│       │   │   └── kafka/        # Kafka producer
│       │   ├── config/           # App + S3 configuration
│       │   └── common/           # Shared interfaces/events
│       ├── .env                  # Environment variables
│       └── package.json
└── README.md
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | NestJS 11 (TypeScript) |
| Database | PostgreSQL 15 + TypeORM |
| Object Storage | MinIO (S3-compatible) |
| Message Queue | Apache Kafka + Zookeeper |
| Caching | Redis 7 |
| Transcoding | FFmpeg (HLS output) |
| File Upload | Multer |
| Validation | class-validator |

---

## ⚙️ Infrastructure Setup (Docker)

All infrastructure services are managed via Docker Compose.

### Prerequisites

- Ports available: `5432`, `6379`, `9000`, `9001`, `9092`, `2181`

### Start All Services

```bash
cd infra
docker compose up -d
```

This starts:

| Service | Port | Credentials |
|---|---|---|
| PostgreSQL | `5432` | `admin` / `admin` |
| Redis | `6379` | — |
| MinIO | `9000` (API), `9001` (Console) | `admin` / `admin123` |
| Kafka | `9092` | — |
| Zookeeper | `2181` | — |

### MinIO Console

Open [http://localhost:9001](http://localhost:9001) and log in with `admin` / `admin123`.

Create a bucket named `videos` manually, or it will be created on first upload.

### Stop Services

```bash
docker compose down
```

To also remove volumes (wipes all data):

```bash
docker compose down -v
```

---

## 🚀 Running the Video Service

### 1. Install dependencies

```bash
cd services/video-service
npm install
```

### 2. Configure environment

The `.env` file is pre-configured for local Docker setup:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=admin
DB_PASS=admin
DB_NAME=video_db

REDIS_HOST=localhost
REDIS_PORT=6379

MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=admin
MINIO_SECRET_KEY=admin123

KAFKA_BROKERS=localhost:9092
```

### 3. Start the service

```bash
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```

Service runs on [http://localhost:3000](http://localhost:3000)

---

## 📡 API Endpoints

### Upload a Video

```http
POST /video/upload
Content-Type: multipart/form-data

file: <video file>
title: "My Video"
description: "Optional description"
```

Response:
```json
{
  "message": "Video uploaded successfully",
  "videoId": "uuid",
  "status": "UPLOADED"
}
```

### Get Streaming URL

```http
GET /video/:id/stream
```

Response:
```json
{
  "url": "https://minio-signed-url/hls/playlist.m3u8"
}
```

---

## 🗄️ Database Schema

| Column | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `title` | VARCHAR | Video title |
| `description` | TEXT | Optional description |
| `objectKey` | VARCHAR | MinIO key for original file |
| `streamingUrl` | VARCHAR | HLS playlist key |
| `status` | ENUM | `UPLOADED` / `PROCESSING` / `READY` / `FAILED` |
| `createdAt` | TIMESTAMP | Creation time |
| `updatedAt` | TIMESTAMP | Last update |

---

## 📦 Storage Structure

```
videos-bucket/
├── videos/
│   └── {uuid}-{original-filename}.mp4     ← Raw upload
└── hls/
    └── {video-id}/
        ├── playlist.m3u8                   ← HLS entry point
        ├── segment0.ts
        ├── segment1.ts
        └── ...
```

---

## 🧪 Running Tests

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Coverage report
npm run test:cov
```

---

## 🗺️ Roadmap

This platform is designed to evolve through 6 phases toward a fully distributed, AI-augmented video infrastructure.

---

### ✅ Phase 1 — Core Upload & Transcoding (Current)

- Video upload via REST API
- MinIO object storage (S3-compatible)
- FFmpeg HLS transcoding
- PostgreSQL metadata persistence
- Kafka event-driven transcoding trigger
- Signed URL streaming

---

### ✅ Phase 2 — Upload Performance Optimization (Planned)

Resolving slow upload times to object storage:

- **Multipart Upload** — split large files into 5MB chunks, upload 4 in parallel via `CreateMultipartUploadCommand`
- **Presigned URL (Client-Direct Upload)** — client uploads directly to MinIO, bypassing the server entirely
- **Stream-Based Upload** — use `@aws-sdk/lib-storage` `Upload` class for memory-efficient streaming
- **Hybrid Routing** — files under 50MB use direct upload; files over 50MB use multipart
- **Connection Pooling** — `keepAlive: true`, `maxSockets: 50` on the S3 HTTP agent

Expected outcome: 3–5x faster uploads, near-zero server memory pressure for large files.

---

### ⚡ Phase 3 — Caching & Scaling

- **Redis metadata caching** — cache video records on read, reduce DB hits
- **Cache invalidation on update** — invalidate on status change or metadata edit
- **View counter with Redis atomic increment** — `INCR video:{id}:views` for high-frequency writes
- **Write-behind to DB** — flush Redis counters to PostgreSQL on a schedule

Outcome: High read scalability, lower DB pressure.

---

### 📦 Phase 4 — Distributed System Enhancements

- **Sharded DB** — horizontal partitioning for video metadata at scale
- **Read replicas** — offload read queries from the primary PostgreSQL node
- **Kafka partitions** — partition `video.uploaded` topic by `videoId` for ordered processing
- **Consumer groups** — multiple transcoder instances consuming in parallel
- **Horizontal scaling** — stateless NestJS service instances behind a load balancer

Outcome: Real distributed infrastructure, no single points of failure.

---

### 🤖 Phase 5 — Agentic AI Layer (Hybrid Model)

Autonomous AI agents integrated into the event pipeline:

| Agent | Responsibility |
|---|---|
| Content Moderation Agent | Flags policy-violating videos automatically |
| Thumbnail Generation Agent | Auto-generates preview thumbnails via vision model |
| Metadata Enrichment Agent | Tags, categorizes, and describes video content |
| Trending Predictor Agent | Scores upload virality potential at ingest time |
| Transcoding Optimizer Agent | Selects optimal bitrate/resolution profile per video |

Agent flow:
```
Video uploaded
    → Kafka event
    → AI Agent consumes
    → Updates metadata / flags content
    → Emits new downstream event
```

Outcome: Self-improving, autonomous pipeline. Zero manual moderation overhead.

---

### 🔐 Phase 6 — Production-Grade Features

- **JWT Authentication** — stateless auth with refresh token rotation
- **Multi-tenant SaaS** — tenant isolation at DB and storage level
- **DRM** — digital rights management for premium content
- **CDN simulation** — edge-cached HLS delivery via signed URLs
- **Rate limiting** — per-user and per-IP upload throttling
- **Observability** — Prometheus metrics + Grafana dashboards
- **Circuit breakers** — resilience patterns for MinIO and Kafka calls
- **Global consistent hashing** — deterministic routing for distributed cache
- **Edge transcoding nodes** — geographically distributed FFmpeg workers

---




>>>>>>> b6fe005e7416dc52c6b0e4f2800e794c55cb58d4
