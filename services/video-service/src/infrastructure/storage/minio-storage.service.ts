import { Injectable } from '@nestjs/common';
import {
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { s3Client } from '../../config/s3/s3.config';
import { Readable } from 'stream';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class MinioStorageService {
  private bucket = 'videos';

  async downloadFile(key: string): Promise<Buffer> {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    const stream = response.Body as Readable;
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(chunk);
    }

    return Buffer.concat(chunks);
  }

  async uploadFile(key: string, body: Buffer) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
      }),
    );
  }

  async generateSignedUrl(key: string) {
  const command = new GetObjectCommand({
    Bucket: this.bucket,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, {
    expiresIn: 3600, // 1 hour
  });
}
}