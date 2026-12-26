/** A carved frieze of lotus and diamond: the band along the top. */
export const edge = `<rect width="1600" height="26" fill="#c98a30"/><rect y="21" width="1600" height="5" fill="#7a1630"/>` + Array.from({ length: 40 }, (_, i) => {
  const x = i * 40 + 20; if (i % 2) return `<path d="M${x - 13} 10.500L${x} 3L${x + 13} 10.500L${x} 18z" fill="#7a1630"/><circle cx="${x}" cy="10.500" r="2.600" fill="#f3cf7e"/>`;
  return Array.from({ length: 8 }, (_, k) => `<ellipse cx="${x}" cy="5.500" rx="2.200" ry="4" fill="#7a1630" transform="rotate(${k * 45} ${x} 10.500)"/>`).join("") + `<circle cx="${x}" cy="10.500" r="2" fill="#f3cf7e"/>`;
}).join("");
