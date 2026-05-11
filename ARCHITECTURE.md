# Video Platform Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Web[("Web Browser")]
        Mobile[("Mobile App")]
        API[("API Client")]
    end

    subgraph NestJS["NestJS Application"]
        subgraph Controllers["Controllers"]
            VC[VideoController]
        end

        subgraph Services["Services"]
            VS[VideoService]
            TS[TranscoderService]
            MS[MinioStorageService]
            KP[KafkaProducer]
        end

        subgraph Modules["Modules"]
            VM[VideoModule]
            TM[TranscoderModule]
        end

        subgraph Database["Database - PostgreSQL"]
            VideoTable[("videos table")]
        end
    end

    subgraph Storage["Object Storage - MinIO"]
        Original["Original Videos"]
        HLS["HLS Segments"]
    end

    subgraph Kafka["Kafka Message Queue"]
        Topic["video.uploaded Topic"]
    end

    %% Client to Controller
    Web -->|POST /video/upload| VC
    Mobile -->|POST /video/upload| VC
    API -->|POST /video/upload| VC

    %% Controller to Service
    VC --> VS

    %% Video Upload Flow
    VS -->|1. Upload to MinIO| MS
    MS -->|PutObjectCommand| Original

    VS -->|2. Save metadata| VideoTable

    VS -->|3. Publish event| KP
    KP -->|video.uploaded| Topic

    %% Transcoding Flow
    TS -->|Consume from| Topic
    TS -->|Download original| MS
    MS -->|GetObjectCommand| Original

    TS -->|FFmpeg transcoding| TS

    TS -->|4. Upload HLS| MS
    MS -->|PutObjectCommand| HLS

    TS -->|5. Update status| VideoTable

    %% Styling
    style Client fill:#e1f5fe
    style NestJS fill:#f3e5f5
    style Storage fill:#e8f5e9
    style Kafka fill:#fff3e0
    style Database fill:#ffebee
```

## Data Flow

```mermaid
sequenceDiagram
    participant Client
    participant VideoController
    participant VideoService
    participant MinIO
    participant PostgreSQL
    participant Kafka
    participant TranscoderService

    Client->>VideoController: POST /video/upload
    VideoController->>VideoService: handleUpload(file, dto)

    VideoService->>MinIO: PutObjectCommand (upload video)
    MinIO-->>VideoService: objectKey

    VideoService->>PostgreSQL: INSERT video (UPLOADED)
    PostgreSQL-->>VideoService: video.id

    VideoService->>Kafka: publish('video.uploaded', {videoId, objectKey})
    VideoService-->>Client: {videoId, status: UPLOADED}

    Kafka->>TranscoderService: video.uploaded event
    TranscoderService->>MinIO: GetObjectCommand (download)
    MinIO-->>TranscoderService: fileBuffer

    TranscoderService->>TranscoderService: FFmpeg HLS transcoding

    TranscoderService->>MinIO: Upload HLS segments
    TranscoderService->>PostgreSQL: UPDATE status = READY
    TranscoderService-->>TranscoderService: Cleanup temp files
```

## Component Details

### VideoModule
- **VideoController**: Handles upload requests
- **VideoService**: Orchestrates upload, storage, and event publishing
- **KafkaProducer**: Publishes events to Kafka

### TranscoderModule
- **TranscoderService**: Consumes Kafka events, manages transcoding workflow
- **TranscodingProcessor**: Executes FFmpeg commands
- **MinioStorageService**: Handles file operations with MinIO

### Database Schema

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| title | VARCHAR | Video title |
| description | TEXT | Optional description |
| objectKey | VARCHAR | S3 key for original video |
| streamingUrl | VARCHAR | HLS playlist URL |
| status | ENUM | UPLOADED/PROCESSING/READY/FAILED |
| createdAt | TIMESTAMP | Creation time |
| updatedAt | TIMESTAMP | Last update |

### Storage Structure

```
videos-bucket/
├── videos/
│   └── {uuid}-{original-filename}.mp4
└── hls/
    └── {video-id}/
        ├── playlist.m3u8
        ├── segment0.ts
        ├── segment1.ts
        └── ...
```

## Technology Stack

- **Framework**: NestJS 11
- **Database**: PostgreSQL + TypeORM
- **Storage**: MinIO (S3-compatible)
- **Messaging**: Kafka + kafkajs
- **Transcoding**: FFmpeg (HLS format)
- **Validation**: class-validator