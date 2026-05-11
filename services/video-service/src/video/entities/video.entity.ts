import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

import { VideoStatus } from '../constants/video.constants';

@Entity('videos')
export class Video {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ default: '' })
  description: string;

  @Column()
  objectKey: string; // original file key

  @Column({ nullable: true })
  streamingUrl: string; // HLS playlist location

  @Column({
    type: 'enum',
    enum: VideoStatus,
    default: VideoStatus.UPLOADED,
  })
  status: VideoStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}