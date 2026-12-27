export type SaveResult = 'shared' | 'downloaded' | 'cancelled'

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  // The browser may still be reading it right after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/**
 * Hands a file to the user: through the share menu on phones, as a download
 * elsewhere. Call it straight from a tap, or the phone refuses the menu.
 */
export async function saveFile(name: string, type: string, text: string): Promise<SaveResult> {
  const file = new File([text], name, { type })
  const onPhone = window.matchMedia('(pointer: coarse)').matches
  if (onPhone && navigator.canShare?.({ files: [file] })) {
    try {
      // Only the file: with a title, iOS saves that as a second text file.
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return 'cancelled'
    }
  }
  download(file)
  return 'downloaded'
}
