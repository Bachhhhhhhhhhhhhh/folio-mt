import { headers } from 'next/headers';
import type { FolioUserSession } from '@folio/data';
import {
  deletePrivatePersonalDoc,
  preparePrivatePersonalDoc,
  readPrivatePersonalDoc,
  storePrivatePersonalDoc,
} from '@folio/data/server';
import { createSupabaseServerClient, getPrivateStorageRootDir } from './auth';

const bucket = 'personal-docs';

export async function getCvStorage(session: FolioUserSession) {
  const ownerId = session.userId;
  if (session.authMode === 'dev_local_fixture') {
    const storageRootDir = getPrivateStorageRootDir();
    return {
      put: async (originalFilename: string, bytes: Buffer) =>
        storePrivatePersonalDoc({ storageRootDir, ownerId, originalFilename, bytes }),
      read: async (storageKey: string) =>
        new Uint8Array(readPrivatePersonalDoc({ storageRootDir, requesterId: ownerId, storageKey })),
      remove: async (storageKey: string) =>
        deletePrivatePersonalDoc({ storageRootDir, requesterId: ownerId, storageKey }),
    };
  }

  const authorization = (await headers()).get('authorization');
  const bearer = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : undefined;
  const supabase = await createSupabaseServerClient(bearer);
  const storage = supabase.storage.from(bucket);
  const ownerPrefix = bucket + '/' + ownerId + '/';
  function objectPath(key: string) {
    if (!key.startsWith(ownerPrefix) || !/^[A-Za-z0-9_-]+\.(pdf|docx)$/.test(key.slice(ownerPrefix.length))) {
      throw new Error('STORAGE_ACCESS_DENIED');
    }
    return key.slice(bucket.length + 1);
  }

  return {
    async put(originalFilename: string, bytes: Buffer) {
      const doc = preparePrivatePersonalDoc({ ownerId, originalFilename, bytes });
      const { error } = await storage.upload(objectPath(doc.storageKey), bytes, {
        contentType: doc.mimeType,
        upsert: false,
      });
      if (error) throw new Error('CV_STORAGE_UPLOAD_FAILED');
      return doc;
    },
    async read(storageKey: string) {
      const { data, error } = await storage.download(objectPath(storageKey));
      if (error || !data) throw new Error('CV_STORAGE_READ_FAILED');
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(storageKey: string) {
      const { error } = await storage.remove([objectPath(storageKey)]);
      if (error) throw new Error('CV_STORAGE_DELETE_FAILED');
    },
  };
}
