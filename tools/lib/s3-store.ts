// The S3 side of assets:upload: the Store interface (lib/upload.ts) over
// @aws-sdk/client-s3, with only the commands it needs. It imports no bucket
// commands (create, policy, CORS), so it can't change the shared bucket.
import {
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import type { ObjectInfo, PutOptions, Store } from "./upload.ts";

export interface S3Settings {
  bucket: string;
  region: string;
  /** An S3-compatible server; AWS when absent. */
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
}

const status = (err: unknown): number =>
  err instanceof S3ServiceException ? (err.$metadata.httpStatusCode ?? 0) : 0;

export function s3Store(settings: S3Settings): Store {
  const { bucket } = settings;
  const s3 = new S3Client({
    region: settings.region,
    endpoint: settings.endpoint,
    // S3-compatible servers take the bucket in the path.
    forcePathStyle: settings.endpoint !== undefined,
    // Without keys here, the SDK uses the usual AWS settings (profile, role...).
    credentials:
      settings.accessKeyId && settings.secretAccessKey
        ? {
            accessKeyId: settings.accessKeyId,
            secretAccessKey: settings.secretAccessKey,
          }
        : undefined,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  return {
    async head(key: string): Promise<ObjectInfo | null> {
      try {
        const head = await s3.send(
          new HeadObjectCommand({ Bucket: bucket, Key: key })
        );
        return {
          length: head.ContentLength ?? 0,
          sha256: head.Metadata?.sha256 ?? null,
        };
      } catch (err) {
        // Without s3:ListBucket, S3 answers 403 for a missing object.
        if (status(err) === 404 || status(err) === 403) return null;
        throw err;
      }
    },
    async get(key: string): Promise<Buffer | null> {
      try {
        const res = await s3.send(
          new GetObjectCommand({ Bucket: bucket, Key: key })
        );
        const bytes = await res.Body?.transformToByteArray();
        return bytes ? Buffer.from(bytes) : null;
      } catch (err) {
        if (status(err) === 404 || status(err) === 403) return null;
        throw err;
      }
    },
    async put(key: string, body: Buffer, options: PutOptions): Promise<void> {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: options.contentType,
          ContentEncoding: options.contentEncoding,
          CacheControl: options.cacheControl,
          Metadata: { sha256: options.sha256 },
        })
      );
    },
    async copy(from: string, to: string): Promise<void> {
      // MetadataDirective COPY (the default) keeps the headers and sha256.
      await s3.send(
        new CopyObjectCommand({
          Bucket: bucket,
          Key: to,
          CopySource: `${bucket}/${from.split("/").map(encodeURIComponent).join("/")}`,
        })
      );
    },
    async folders(folder: string): Promise<string[]> {
      const names: string[] = [];
      let token: string | undefined;
      do {
        const page = await s3.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: folder,
            Delimiter: "/",
            ContinuationToken: token,
          })
        );
        for (const p of page.CommonPrefixes ?? []) {
          if (p.Prefix)
            names.push(p.Prefix.slice(folder.length).replace(/\/$/, ""));
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return names;
    },
  };
}
