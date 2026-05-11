import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuid } from 'uuid';
import { s3Client } from '../config/s3/s3.config';
import { Video } from './entities/video.entity';
import { CreateVideoDto } from './dto/create-video.dto';
import { VideoStatus } from './constants/video.constants';
import * as eventPublisherInterface from 'src/common/events/event-publisher.interface';
import { MinioStorageService } from 'src/infrastructure/storage/minio-storage.service';

@Injectable()
export class VideoService {
  constructor(
    @InjectRepository(Video)
    private readonly videoRepo: Repository<Video>,
    @Inject('EventPublisher')
    private readonly eventPublisher: eventPublisherInterface.EventPublisher,
    private readonly storage: MinioStorageService,
  ) {}

  async handleUpload(file: Express.Multer.File, dto: CreateVideoDto) {
    const objectKey = `videos/${uuid()}-${file.originalname}`;

    // 1️⃣ Upload to MinIO
    await s3Client.send(
      new PutObjectCommand({
        Bucket: 'videos',
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    // 2️⃣ Save metadata in DB
    const video = this.videoRepo.create({
      title: dto.title,
      description: dto.description ?? '',
      objectKey: objectKey,
      status: VideoStatus.UPLOADED,
    });

    await this.videoRepo.save(video);
    await this.eventPublisher.publish('video.uploaded', {
      videoId: video.id,
      objectKey: video.objectKey,
    });
    // 3️⃣ Return structured response
    return {
      message: 'Video uploaded successfully',
      videoId: video.id,
      status: video.status,
    };
  }

  async getStreamingUrl(videoId: string) {
  const video = await this.videoRepo.findOne({
    where: { id: videoId },
  });

  if (!video || video.status !== VideoStatus.READY) {
    throw new Error('Video not ready');
  }

  return this.storage.generateSignedUrl(video.streamingUrl);
}
}