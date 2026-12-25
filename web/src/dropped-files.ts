/** A file that the user dropped or chose, with its path from what was dropped. */
export type LocalFile = { path: string; file: File }

/** A folder that holds more was not meant to be taken. */
const maxFolderFiles = 2000

const fileOf = (entry: FileSystemFileEntry) =>
  new Promise<File | undefined>((resolve) =>
    entry.file(resolve, () => resolve(undefined))
  )

/** Chromium gives at most 100 entries at a time, and none at the end. */
const batchOf = (reader: FileSystemDirectoryReader) =>
  new Promise<FileSystemEntry[]>((resolve) =>
    reader.readEntries(resolve, () => resolve([]))
  )

/** Reads dropped or pasted folders too. Hidden files and folders in them, such as .git, are left out. */
export function droppedFiles({ items }: DataTransfer): Promise<LocalFile[]> {
  // The items are gone after the event, so they are taken before anything is awaited.
  const taken = [...items].map((item) => ({
    entry: item.webkitGetAsEntry(),
    file: item.getAsFile(),
  }))
  return readAll(taken)
}

async function readAll(
  taken: { entry: FileSystemEntry | null; file: File | null }[]
) {
  const files: LocalFile[] = []

  async function read(entry: FileSystemEntry, path: string) {
    if (files.length >= maxFolderFiles) return
    if (entry.isFile) {
      const file = await fileOf(entry as FileSystemFileEntry)
      if (file) files.push({ path, file })
      return
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    let batch = await batchOf(reader)
    while (batch.length > 0) {
      for (const child of batch) {
        if (!child.name.startsWith(".")) {
          await read(child, `${path}/${child.name}`)
        }
      }
      batch = await batchOf(reader)
    }
  }

  for (const { entry, file } of taken) {
    if (entry?.isDirectory) await read(entry, entry.name)
    else if (file) files.push({ path: file.name, file })
  }
  return files
}
