import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Video } from '../video/entities/video.entity';
import { TranscoderService } from './transcoder.service';
import { MinioStorageService } from '../infrastructure/storage/minio-storage.service';
import { TranscodingProcessor } from './transcoding.processor';

@Module({
  imports: [TypeOrmModule.forFeature([Video])],
  providers: [
    TranscoderService,
    MinioStorageService,
    TranscodingProcessor,
  ],
})
export class TranscoderModule {}