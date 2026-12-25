// Deletes every file of one account from one bucket. No imports on purpose: the same file runs in Deno
// and in Vitest (accountFiles.test.ts).

// The part of a Supabase Storage bucket that is needed here.
export interface Bucket {
  list(folder: string, options: { limit: number }): PromiseLike<{ data: { id: string | null; name: string }[] | null; error: unknown }>;
  remove(paths: string[]): PromiseLike<{ error: unknown }>;
}

const PAGE = 100;

// Looks into the folder itself and not at the database rows, because some files have no row any more (the
// file of a deleted certificate is kept so that the deletion can be undone, decision D29).
// Throws when anything is left, so that the caller does not delete an account that still has files.
export async function emptyFolder(bucket: Bucket, folder: string): Promise<void> {
  // Each round deletes what it lists, so the next one starts again at the top. A folder is gone when the
  // last file in it is gone. The limit only stops a loop in which nothing gets deleted.
  for (let round = 0; round < 1000; round++) {
    const { data, error } = await bucket.list(folder, { limit: PAGE });
    if (error) throw error;
    if (!data || data.length === 0) return;

    // Storage gives folders no id.
    for (const { name } of data.filter(({ id }) => id === null)) await emptyFolder(bucket, `${folder}/${name}`);
    const files = data.filter(({ id }) => id !== null).map(({ name }) => `${folder}/${name}`);
    if (files.length > 0) {
      const { error } = await bucket.remove(files);
      if (error) throw error;
    }
  }
  throw new Error("Some files could not be deleted");
}
