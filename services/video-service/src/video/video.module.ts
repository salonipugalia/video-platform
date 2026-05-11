import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VideoController } from './video.controller';
import { VideoService } from './video.service';
import { Video } from './entities/video.entity';
import { KafkaProducer } from 'src/infrastructure/kafka/kafka.producer';
import { MinioStorageService } from '../infrastructure/storage/minio-storage.service';

@Module({
  imports: [TypeOrmModule.forFeature([Video])],
  controllers: [VideoController],
  providers: [
    VideoService,
    MinioStorageService,
    {
      provide: 'EventPublisher',
      useClass: KafkaProducer,
    },
  ],
})
export class VideoModule {}