// ============================================================
// TOAST – kurze Nachricht, die oben rechts erscheint und wieder verschwindet
// holdToasts() sammelt Nachrichten (z.B. während der Tagesabschluss die Kämpfe zeigt,
// sonst verraten sie das Ergebnis), releaseToasts() zeigt sie dann.
// takeHeldToasts() holt die gesammelten Nachrichten ab, ohne sie zu zeigen: Der Tagesabschluss
// zeigt sie dann als kleine Chips in der Bilanz, statt Karten und Knöpfe zu verdecken.
// Gleichartige Nachrichten (gleicher groupKey, z.B. "X ist wieder fit!") fasst groupToastEntries
// zu einer zusammen ("4 Helden wieder fit").
// ============================================================

// Höchstens so viele Nachrichten gleichzeitig, damit sie nichts verdecken
const MAX_TOASTS = 4;

let isHeld = false;
let heldToasts = []; // zurückgehaltene Nachrichten: [{ text, color, action, groupKey }]

// Nachrichten vorerst nur sammeln
export function holdToasts() {
  isHeld = true;
}

// Gesammelte Nachrichten jetzt zeigen
export function releaseToasts() {
  isHeld = false;
  const waiting = heldToasts;
  heldToasts = [];
  for (const entry of waiting) {
    showToast(entry.text, entry.color, entry.action, entry.groupKey);
  }
}

// Gesammelte Nachrichten abholen, ohne sie zu zeigen (danach werden neue wieder sofort gezeigt).
// Gibt die Liste [{ text, color, action, groupKey }] zurück.
export function takeHeldToasts() {
  isHeld = false;
  const waiting = heldToasts;
  heldToasts = [];
  return waiting;
}

// Fasst Nachrichten mit gleichem groupKey zusammen.
// groupTexts = { groupKey: (anzahl) => Text }, z.B. { healed: (count) => count + ' Helden wieder fit' }
// Nur ein einzelner Eintrag einer Gruppe behält seinen eigenen Text. Die Reihenfolge bleibt (erster Eintrag zählt).
export function groupToastEntries(entries, groupTexts) {
  const result = [];
  const byKey = {}; // groupKey → { entry, count }
  for (const entry of entries) {
    if (!entry.groupKey || !groupTexts[entry.groupKey]) {
      result.push(entry);
      continue;
    }
    if (byKey[entry.groupKey]) {
      byKey[entry.groupKey].count++;
      continue;
    }
    const grouped = { entry: Object.assign({}, entry), count: 1 };
    byKey[entry.groupKey] = grouped;
    result.push(grouped.entry);
  }
  for (const key of Object.keys(byKey)) {
    if (byKey[key].count > 1) {
      byKey[key].entry.text = groupTexts[key](byKey[key].count);
    }
  }
  return result;
}

// action = freiwillig { label, onClick }: ein Knopf in der Nachricht (z.B. "Rückgängig").
// Mit Knopf bleibt die Nachricht länger stehen, damit man ihn erreicht.
// groupKey = freiwillig: Art der Nachricht, damit gleichartige zusammengefasst werden können (siehe oben)
export function showToast(text, color = '#ffd23f', action = null, groupKey = null) {
  if (isHeld) {
    heldToasts.push({ text, color, action, groupKey });
    return;
  }
  const container = document.getElementById('toasts');
  while (container.children.length >= MAX_TOASTS) {
    container.firstChild.remove();
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.borderColor = color;
  toast.textContent = text;
  if (action) {
    const button = document.createElement('button');
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      action.onClick();
      toast.remove();
    });
    toast.appendChild(button);
  }
  container.appendChild(toast);

  // Nach 3 Sekunden (mit Knopf nach 6) ausblenden, danach entfernen
  const visibleMs = action ? 6000 : 3000;
  setTimeout(() => toast.classList.add('toast-hide'), visibleMs);
  setTimeout(() => toast.remove(), visibleMs + 500);
}
