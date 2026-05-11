import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Kafka } from 'kafkajs';
import * as fs from 'fs';
import * as path from 'path';

import { Video } from '../video/entities/video.entity';
import { VideoStatus } from '../video/constants/video.constants';
import { MinioStorageService } from '../infrastructure/storage/minio-storage.service';
import { TranscodingProcessor } from './transcoding.processor';

@Injectable()
export class TranscoderService implements OnModuleInit {
  private readonly storage: MinioStorageService;
  private readonly processor: TranscodingProcessor;

  constructor(
    @InjectRepository(Video)
    private readonly videoRepo: Repository<Video>,
    storage: MinioStorageService,
    processor: TranscodingProcessor,
  ) {
    this.storage = storage;
    this.processor = processor;
  }

  async onModuleInit() {
    const kafka = new Kafka({
      brokers: ['localhost:9092'],
    });

    const consumer = kafka.consumer({ groupId: 'transcoder-group' });

    await consumer.connect();
    await consumer.subscribe({ topic: 'video.uploaded' });

    await consumer.run({
      eachMessage: async ({ message }) => {
        if (!message.value) return;

        const payload = JSON.parse(message.value.toString());
        await this.processVideo(payload.videoId);
      },
    });
  }

  private async processVideo(videoId: string) {
    const video = await this.videoRepo.findOne({ where: { id: videoId } });
    if (!video) return;

    try {
      // 1️⃣ Mark PROCESSING
      video.status = VideoStatus.PROCESSING;
      await this.videoRepo.save(video);

      // 2️⃣ Download original
      const fileBuffer = await this.storage.downloadFile(video.objectKey);

      const tmpDir = `/tmp/${video.id}`;
      const inputPath = `${tmpDir}/input.mp4`;
      const outputDir = `${tmpDir}/hls`;

      fs.mkdirSync(tmpDir, { recursive: true });
      fs.writeFileSync(inputPath, fileBuffer);

      // 3️⃣ Transcode
      await this.processor.transcode(inputPath, outputDir);

      // 4️⃣ Upload HLS files
      const files = fs.readdirSync(outputDir);

      for (const file of files) {
        const filePath = path.join(outputDir, file);
        const fileContent = fs.readFileSync(filePath);

        const key = `hls/${video.id}/${file}`;

        await this.storage.uploadFile(key, fileContent);
      }

      // 5️⃣ Update DB
      video.status = VideoStatus.READY;
      video.streamingUrl = `hls/${video.id}/playlist.m3u8`;
      await this.videoRepo.save(video);

      // 6️⃣ Cleanup
      fs.rmSync(tmpDir, { recursive: true, force: true });

      console.log('Video transcoded:', videoId);
    } catch (error) {
      console.error(error);

      video.status = VideoStatus.FAILED;
      await this.videoRepo.save(video);
    }
  }
}