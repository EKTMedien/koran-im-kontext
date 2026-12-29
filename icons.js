// Alle Symbole der App als Strichzeichnungen (24×24), Farbe kommt aus currentColor.
(function(){
"use strict";
const S = {
  start: '<path d="M4 11.2 12 4l8 7.2V20h-5.2v-5.4H9.2V20H4z"/>',
  koran: '<path d="M12 6.4C9.9 4.9 7 4.4 3.5 4.6v13.6c3.5-.2 6.400.3 8.500 1.800 2.100-1.500 5-2 8.500-1.800V4.600C17 4.400 14.100 4.900 12 6.400zM12 6.400V20"/>',
  dua: '<path d="M11 20.500V9.200c0-3.200-1-5.400-1.700-5.400-.8 0-1 .9-1 2.100v4.800l-2.600 3.600c-.8 1.100-.9 2.300-.3 3.500l1.300 2.700zM13 20.500V9.200c0-3.200 1-5.400 1.700-5.400.8 0 1 .9 1 2.100v4.800l2.600 3.600c.8 1.100.9 2.300.3 3.500l-1.300 2.700z"/>',
  unterricht: '<path d="M12 5 2.8 9.300 12 13.600l9.200-4.300zM6.500 11.300v4.600c1.500 1.500 3.400 2.200 5.500 2.200s4-.7 5.500-2.200v-4.600M21.200 9.300v5"/>',
  gebet: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.200V12l3.200 2"/>',
  mehr: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  zurueck: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
  weiter: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>',
  spielen: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>',
  pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3"/>',
  vorspulen: '<path d="M6 6v12l8.500-6zM18 6v12" fill="currentColor"/>',
  zurueckspulen: '<path d="M18 6v12L9.500 12zM6 6v12" fill="currentColor"/>',
  wiederholen: '<path d="M5 11V9.500A2.500 2.500 0 0 1 7.500 7H19M16 4l3 3-3 3M19 13v1.500a2.500 2.500 0 0 1-2.500 2.500H5M8 20l-3-3 3-3"/>',
  schliessen: '<path d="m6 6 12 12M18 6 6 18"/>',
  haken: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  laden: '<path d="M12 4v11M7.500 10.800 12 15.300l4.500-4.500M5 19.500h14"/>',
  suche: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>',
  minus: '<path d="M5 12h14"/>',
  auge: '<path d="M3 12c2.4-4 5.400-6 9-6s6.600 2 9 6c-2.400 4-5.400 6-9 6s-6.600-2-9-6z"/><circle cx="12" cy="12" r="2.600"/>',
  kompass: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
window.ICON = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${S[n] || ""}</svg>`;
})();
