import fs from "fs";

import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { AWS, LOGUI } from "@/constants";

export const s3 = async () => {
  return new S3Client({
    region: AWS.REGION,
    credentials: {
      accessKeyId: AWS.ACCESSKEYID,
      secretAccessKey: AWS.SECRETACCESSKEY,
    },
  });
};

export const uploadFileToAws = async (
  fileName: string,
  filePath: string,
  ContentType: string,
): Promise<string> => {
  try {
    const S3Client = await s3();
    await S3Client.send(
      new PutObjectCommand({
        Bucket: AWS.BUCKET_NAME,
        Key: fileName,
        Body: fs.createReadStream(filePath),
        ContentType,
      }),
    ).then(() => {
      // Delete the file from the local filesystem after successful upload
      if (fs.existsSync(filePath)) {
        fs.unlink(filePath, (err) => {
          if (err) {
            console.error(LOGUI.FgRed, "Error deleting file:", err);
          }
        });
      }
    });

    const encodedFileName = encodeURIComponent(fileName).replace(/%2F/g, "/");

    return `https://${AWS.BUCKET_NAME}.s3.${AWS.REGION}.amazonaws.com/${encodedFileName}`;
  } catch (err) {
    console.error(LOGUI.FgRed, "S3 upload failed:", err);
    throw err;
  }
};

export const getFileUrlFromAws = async (
  fileName: string,
  expireTime: number | null = null,
): Promise<string> => {
  try {
    const check = await isFileAvailableInAwsBucket(fileName);

    if (check) {
      const command = new GetObjectCommand({
        Bucket: AWS.BUCKET_NAME,
        Key: fileName,
      });

      const url = await getSignedUrl(await s3(), command, {
        expiresIn: expireTime ?? undefined,
      });
      return url;
    } else {
      return "error";
    }
  } catch (err) {
    return "error";
  }
};

export const isFileAvailableInAwsBucket = async (fileName: string): Promise<boolean> => {
  try {
    const S3Client = await s3();
    await S3Client.send(
      new HeadObjectCommand({
        Bucket: AWS.BUCKET_NAME,
        Key: fileName,
      }),
    );
    return true;
  } catch (err: any) {
    if (err.name === "NotFound") {
      return false;
    }
    return false;
  }
};

export const deleteFileFromAws = async (fileName: string): Promise<string> => {
  try {
    const S3Client = await s3();
    const deleteParams = {
      Bucket: AWS.BUCKET_NAME,
      Key: fileName,
    };

    await S3Client.send(new DeleteObjectCommand(deleteParams));
    return "success";
  } catch (err) {
    return "error";
  }
};
