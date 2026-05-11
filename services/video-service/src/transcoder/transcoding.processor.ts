import { Injectable } from '@nestjs/common';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';

const execAsync = promisify(exec);

@Injectable()
export class TranscodingProcessor {
  async transcode(inputPath: string, outputDir: string) {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const command = `
      ffmpeg -i ${inputPath} \
      -profile:v baseline \
      -level 3.0 \
      -start_number 0 \
      -hls_time 10 \
      -hls_list_size 0 \
      -f hls ${outputDir}/playlist.m3u8
    `;

    await execAsync(command);
  }
}