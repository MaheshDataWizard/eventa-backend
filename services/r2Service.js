import {
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";

export const deleteR2ByPrefix = async (r2, bucketName, prefix) => {
  let continuationToken;
  let totalObjects = 0;
  const allKeys = [];

  do {
    const listResult = await r2.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: prefix,
        ContinuationToken: continuationToken,
        MaxKeys: 1000,
      })
    );

    if (listResult.Contents?.length) {
      allKeys.push(
        ...listResult.Contents.map((obj) => ({ Key: obj.Key }))
      );
      totalObjects += listResult.Contents.length;
    }

    continuationToken = listResult.NextContinuationToken;
  } while (continuationToken);

  for (let i = 0; i < allKeys.length; i += 1000) {
    await r2.send(
      new DeleteObjectsCommand({
        Bucket: bucketName,
        Delete: { Objects: allKeys.slice(i, i + 1000) },
      })
    );
  }

  return totalObjects;
};