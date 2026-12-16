import { Global, Injectable, Module } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface StorageSaveResult {
  storagePath: string;
  sizeBytes: number;
}

@Injectable()
export class LocalStorageService {
  private readonly baseDir = path.resolve(
    process.env.LOCAL_STORAGE_DIR ||
      (process.env.VERCEL ? '/tmp/homecare-synthetic-docs' : './uploads/synthetic-docs'),
  );

  saveTextOrBase64(subFolder: string, safeFileName: string, contentBase64OrText: string): StorageSaveResult {
    const dir = path.join(this.baseDir, subFolder);
    fs.mkdirSync(dir, { recursive: true });
    const sanitized = safeFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetPath = path.join(dir, `${Date.now()}_${sanitized}`);
    const buffer = Buffer.from(contentBase64OrText, 'utf8');
    fs.writeFileSync(targetPath, buffer);
    return {
      storagePath: path.relative(this.baseDir, targetPath),
      sizeBytes: buffer.byteLength,
    };
  }
}

@Global()
@Module({
  providers: [LocalStorageService],
  exports: [LocalStorageService],
})
export class StorageModule {}
