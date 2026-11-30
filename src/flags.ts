export function flagCode(icon: string): string | null {
  const letters = Array.from(icon);
  if (letters.length !== 2 || letters.some(letter => {
    const point = letter.codePointAt(0)!;
    return point < 0x1f1e6 || point > 0x1f1ff;
  })) return null;
  return letters.map(letter => String.fromCharCode(letter.codePointAt(0)! - 0x1f1e6 + 97)).join('');
}
