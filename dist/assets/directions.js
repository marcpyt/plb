// Dla tych dwóch torów nowy kierunek normalny odpowiada dawnej jeździe
// odwrotnej. Zamiana działa w obie strony między menu a rankingiem i grą online.
export function courseKey(k) {
  switch (k) {
    case "olszyna2": return "olszyna2_rev";
    case "olszyna2_rev": return "olszyna2";
    case "lask": return "lask_rev";
    case "lask_rev": return "lask";
    default: return k;
  }
}
