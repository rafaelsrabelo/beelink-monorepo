/** Lower case with the accents gone, so "calca" finds "Calça": nobody types the accents on a phone or at a counter. */
export function folded(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase()
}
