/**
 * Krishi Yantra File Storage & Upload Validation Service
 *
 * Yeh service listing images aur private KYC documents ke liye disk storage manage karti hai:
 *  - Max upload limit: 2 MB strict policy (`YANTRA_MAX_UPLOAD_BYTES`)
 *  - Magic-byte binary validation (JPEG / PNG / WEBP / PDF) taaki fake file extension upload na ho sake
 *  - Listing images (`publicListingsDir`) aur private KYC docs (`privateKycDir`) alag folders mein rehte hain
 *  - Path traversal se bachaav (`safeResolveInside`), UUID filenames, aur modular `YantraStorageAdapter` interface
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { config, resolveYantraUploadRoot } from '../../config/env';
import { ValidationError } from '../../shared/errors';

export const YANTRA_MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB strict file size limit
export const YANTRA_MAX_LISTING_IMAGES = 5;

export const ALLOWED_LISTING_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_KYC_DOCUMENT_MIMES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

export function resolveYantraStoragePaths(
  customDir?: string,
  nodeEnv: 'development' | 'test' | 'production' = config.NODE_ENV
) {
  const root = resolveYantraUploadRoot(customDir, nodeEnv);
  return {
    root,
    publicListingsDir: path.join(root, 'listings'),
    privateKycDir: path.join(root, 'kyc'),
  };
}

/**
 * Sunishchit karta hai ki upload directories maujood aur writable hon,
 * bina pehle se uploaded user files ko chhede ya move kiye.
 */
export function ensurePersistentStorageReady(storagePaths = resolveYantraStoragePaths()) {
  const { root, publicListingsDir, privateKycDir } = storagePaths;
  const resolvedListings = path.resolve(publicListingsDir);
  const resolvedKyc = path.resolve(privateKycDir);
  if (resolvedListings === resolvedKyc) {
    throw new Error('Invalid upload storage configuration: listings and KYC directories must remain isolated.');
  }

  for (const dir of [path.resolve(root), resolvedListings, resolvedKyc]) {
    if (fs.existsSync(dir)) {
      const stat = fs.statSync(dir);
      if (!stat.isDirectory()) {
        throw new Error(`Persistent storage path is not a directory: ${dir}`);
      }
    } else {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // Isolated subdirectories mein write + delete test probe karein bina user uploads ko touch kiye
  for (const dir of [resolvedListings, resolvedKyc]) {
    const probePath = path.join(dir, `.krishi-storage-probe-${process.pid}-${crypto.randomUUID()}.tmp`);
    try {
      fs.writeFileSync(probePath, 'ok', { encoding: 'utf8', flag: 'wx' });
      fs.unlinkSync(probePath);
    } catch (err) {
      throw new Error(
        `Persistent storage directory is not writable (${dir}): ${(err as Error).message}`
      );
    }
  }

  return storagePaths;
}

const initialStoragePaths = resolveYantraStoragePaths(config.YANTRA_UPLOAD_DIR, config.NODE_ENV);
export const YANTRA_UPLOAD_ROOT = initialStoragePaths.root;
export const PUBLIC_LISTINGS_UPLOAD_DIR = initialStoragePaths.publicListingsDir;
export const PRIVATE_KYC_UPLOAD_DIR = initialStoragePaths.privateKycDir;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/**
 * Declared MIME type ke against file ke actual binary magic bytes verify karta hai,
 * taaki koi galat extension lagakar malicious script/HTML upload na kar sake.
 */
export function validateMagicBytes(buffer: Buffer, declaredMime: string): boolean {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  switch (declaredMime) {
    case 'image/jpeg':
      // FF D8 FF
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      // 89 50 4E 47 0D 0A 1A 0A
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/webp':
      // "RIFF" at 0..3 and "WEBP" at 8..11
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'application/pdf':
      // "%PDF-" at start
      return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    default:
      return false;
  }
}

/**
 * Expected directory ke andar sirf single-segment fileKey safely resolve karta hai (path traversal rokta hai)
 */
export function safeResolveInside(baseDir: string, fileKey: string): string {
  if (
    !fileKey ||
    typeof fileKey !== 'string' ||
    fileKey.includes('/') ||
    fileKey.includes('\\') ||
    fileKey.includes('..') ||
    fileKey.includes('\0')
  ) {
    throw new ValidationError('Invalid file key: path traversal or multi-segment key rejected.');
  }

  const resolvedBase = path.resolve(baseDir);
  const targetPath = path.resolve(resolvedBase, fileKey);
  if (!targetPath.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new ValidationError('Resolved file path escapes authorized storage directory.');
  }
  return targetPath;
}

export interface StoredFileDescriptor {
  fileKey: string;
  publicUrl: string | null; // Strictly null for private KYC files
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}

export interface YantraStorageAdapter {
  savePublicListingImage(file: Express.Multer.File): Promise<StoredFileDescriptor>;
  savePrivateKycDocument(file: Express.Multer.File): Promise<StoredFileDescriptor>;
  readPrivateKycDocument(fileKey: string): Promise<Buffer>;
  deleteListingImage(fileKey: string): Promise<void>;
  deletePrivateKycDocument(fileKey: string): Promise<void>;
}

export class LocalDiskStorageAdapter implements YantraStorageAdapter {
  constructor(
    private readonly publicDir: string = PUBLIC_LISTINGS_UPLOAD_DIR,
    private readonly privateKycDir: string = PRIVATE_KYC_UPLOAD_DIR
  ) {}

  private ensureDirs() {
    fs.mkdirSync(this.publicDir, { recursive: true });
    fs.mkdirSync(this.privateKycDir, { recursive: true });
  }

  private buildSafeKey(mimeType: string): string {
    const ext = MIME_TO_EXT[mimeType];
    if (!ext) {
      throw new ValidationError(`Unsupported MIME type: ${mimeType}`);
    }
    return `${crypto.randomUUID()}${ext}`;
  }

  async savePublicListingImage(file: Express.Multer.File): Promise<StoredFileDescriptor> {
    if (!(ALLOWED_LISTING_IMAGE_MIMES as readonly string[]).includes(file.mimetype)) {
      throw new ValidationError('Unsupported listing image MIME type. Allowed: JPG, PNG, WebP.');
    }
    if (file.size > YANTRA_MAX_UPLOAD_BYTES || file.buffer.length > YANTRA_MAX_UPLOAD_BYTES) {
      throw new ValidationError('Listing image exceeds 2 MB size limit.');
    }
    if (!validateMagicBytes(file.buffer, file.mimetype)) {
      throw new ValidationError('Uploaded listing image signature does not match declared MIME type.');
    }

    this.ensureDirs();
    const fileKey = this.buildSafeKey(file.mimetype);
    const dest = safeResolveInside(this.publicDir, fileKey);
    await fs.promises.writeFile(dest, file.buffer);

    return {
      fileKey,
      publicUrl: `/uploads/yantra/listings/${fileKey}`,
      mimeType: file.mimetype,
      sizeBytes: file.buffer.length,
      originalName: path.basename(file.originalname || fileKey).slice(0, 150),
    };
  }

  async savePrivateKycDocument(file: Express.Multer.File): Promise<StoredFileDescriptor> {
    if (!(ALLOWED_KYC_DOCUMENT_MIMES as readonly string[]).includes(file.mimetype)) {
      throw new ValidationError('Unsupported KYC document type. Allowed: JPG, PNG, PDF.');
    }
    if (file.size > YANTRA_MAX_UPLOAD_BYTES || file.buffer.length > YANTRA_MAX_UPLOAD_BYTES) {
      throw new ValidationError('KYC document exceeds 2 MB size limit.');
    }
    if (!validateMagicBytes(file.buffer, file.mimetype)) {
      throw new ValidationError('Uploaded KYC document signature does not match declared MIME type.');
    }

    this.ensureDirs();
    const fileKey = this.buildSafeKey(file.mimetype);
    const dest = safeResolveInside(this.privateKycDir, fileKey);
    await fs.promises.writeFile(dest, file.buffer);

    return {
      fileKey,
      publicUrl: null, // Never expose private KYC via static URL
      mimeType: file.mimetype,
      sizeBytes: file.buffer.length,
      originalName: path.basename(file.originalname || fileKey).slice(0, 150),
    };
  }

  async readPrivateKycDocument(fileKey: string): Promise<Buffer> {
    const filePath = safeResolveInside(this.privateKycDir, fileKey);
    return fs.promises.readFile(filePath);
  }

  async deleteListingImage(fileKey: string): Promise<void> {
    const filePath = safeResolveInside(this.publicDir, fileKey);
    await fs.promises.rm(filePath, { force: true });
  }

  async deletePrivateKycDocument(fileKey: string): Promise<void> {
    const filePath = safeResolveInside(this.privateKycDir, fileKey);
    await fs.promises.rm(filePath, { force: true });
  }
}

export const yantraStorage: YantraStorageAdapter = new LocalDiskStorageAdapter();

function createMulterUpload(allowedMimes: readonly string[]) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: YANTRA_MAX_UPLOAD_BYTES,
      files: YANTRA_MAX_LISTING_IMAGES,
    },
    fileFilter: (_req, file, cb) => {
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new ValidationError(`Unsupported file MIME type: ${file.mimetype}`));
      }
    },
  });
}

const listingMulter = createMulterUpload(ALLOWED_LISTING_IMAGE_MIMES).array(
  'images',
  YANTRA_MAX_LISTING_IMAGES
);
const kycMulter = createMulterUpload(ALLOWED_KYC_DOCUMENT_MIMES).single('document');

function wrapMulterHandler(handler: (req: Request, res: Response, cb: (err?: unknown) => void) => void) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (err?: unknown) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new ValidationError('File exceeds maximum allowed size of 2 MB.'));
        }
        return next(new ValidationError(`Upload error: ${err.message}`));
      }
      return next(err);
    });
  };
}

export const uploadListingImagesMiddleware = wrapMulterHandler(listingMulter);
export const uploadKycDocumentMiddleware = wrapMulterHandler(kycMulter);
