import { createContext, useContext } from 'react'
import type { Lang } from './settings'
import type { BackupError } from './backup'

// Plural word for a count. Polish has three forms: 1 szczyt, 2–4 szczyty, 5+ szczytów
// (but 12–14 take the "many" form, and 22–24 the "few" form again).
export function pluralForm(lang: Lang, n: number, forms: Forms): string {
  if (lang === 'en') return n === 1 ? forms[0] : forms[1]
  const [one, few, many = few] = forms
  if (n === 1) return one
  const d = n % 10
  const dd = n % 100
  return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many
}

type Forms = readonly [one: string, many: string, polishMany?: string]

const en = {
  appTitle: 'Peaks Counter',
  peaks: ['peak', 'peaks'] as Forms,
  ascents: ['ascent', 'ascents'] as Forms,
  backToPeaks: '‹ Peaks',
  backToPeaksLabel: 'Back to all peaks',
  settings: 'Settings',
  undo: 'Undo',
  newKgpToast: (name: string, done: number, total: number) => `👑 New KGP peak: ${name} (${done}/${total})`,
  plusToast: (name: string) => `+1 on ${name}`,
  minusToast: (name: string, date: string) => `−1 on ${name} (${date})`,

  backup: 'Backup',
  backupIntro: 'Your data lives only in this browser. Keep a copy somewhere else, like Google Drive or your email.',
  shareBackup: 'Share backup',
  saveFile: 'Save to file',
  shareHelp: 'Share sends the file to Google Drive, Gmail or a chat with yourself, so a copy lives off this phone.',
  lastBackup: (date: string) => `Last backup: ${date}.`,
  noBackupYet: 'No backup yet.',
  persistedYes: 'This browser has agreed to keep your data even when space runs low.',
  persistedNo: 'This browser may clear the data if the phone runs low on space. Installing the app (Add to Home screen) makes that less likely.',
  backupShared: 'Backup sent.',
  backupSaved: 'Backup file saved.',
  shareFailed: "Couldn't open sharing, so the file was saved instead.",
  nudgeTitle: 'Time to back up!',
  nudgeNever: (things: string) => `Not in any backup yet: ${things}.`,
  nudgeSince: (date: string, things: string) => `Since your last backup (${date}) you added ${things}.`,
  backUpNow: 'Back up now',
  later: 'Later',
  importFile: 'Import from file',
  importDialog: 'Import backup',
  fileHas: 'has',
  and: 'and',
  merge: 'Merge',
  replaceAll: 'Replace all',
  cancel: 'Cancel',
  mergeHelp: "Merge keeps everything here and adds what's new. Replace makes this device match the file.",
  merged: (peaks: string, ascents: string) => `Merged: added ${peaks} and ${ascents}.`,
  restored: (peaks: string, ascents: string) => `Restored ${peaks} and ${ascents}.`,
  replaceConfirm: (peaks: string) => `Replace all ${peaks} on this device with the backup? This cannot be undone.`,
  backupErrors: {
    json: 'This file is not valid JSON.',
    foreign: 'This file is not a Peaks Counter backup.',
    newer: 'This backup was made by a newer version of the app.',
    invalid: 'This file is not a valid Peaks Counter backup.',
  } satisfies Record<BackupError, string>,

  damagedTitle: "Your climbs can't be read",
  damagedIntro: 'The data saved in this browser is damaged, so the app cannot show your peaks. Nothing has been overwritten.',
  damagedKept: 'The damaged data has been set aside as a separate copy.',
  damagedNotKept: 'There was no room to set a copy aside. Download the damaged copy before you do anything else.',
  damagedImportTitle: 'Import your latest backup',
  damagedImportHelp: 'Brings back everything up to that backup.',
  damagedDownloadTitle: 'Save the damaged copy',
  damagedDownloadHelp: 'It can often be repaired. Once it is, bring it back with Import from file.',
  damagedDownload: 'Download damaged copy',
  damagedFreshTitle: 'Start fresh',
  damagedFreshHelp: 'Begin with an empty list. You can still import a backup later.',
  damagedFresh: 'Start with an empty list',
  damagedFreshConfirm: 'Start with an empty list? The damaged copy stays in this browser, in Settings under Backup.',
  damagedNoCopyConfirm: 'There is no separate copy of the damaged data, so it will be gone for good unless you have downloaded it. Continue?',
  damagedCopyFrom: (date: string) => `A damaged copy of your data from ${date} is kept in this browser.`,
  damagedDeleteConfirm: 'Delete this damaged copy? This cannot be undone.',

  peakName: 'Peak name',
  addPeakPlaceholder: 'Add a peak, e.g. Rysy',
  suggestions: 'Suggested peaks',
  onYourList: 'on your list ›',
  duplicatePeak: (name: string, ascents: string) => `${name} is already on your list (${ascents}).`,
  addAnyway: 'Add anyway',
  elevationLabel: 'Elevation in metres (optional)',
  add: 'Add',
  noPeaks: 'No peaks yet. Add the first one above, or import a backup in Settings.',
  showAscents: (name: string) => `${name}: show ascent dates`,
  last: (date: string) => `last ${date}`,
  removeLastLabel: (name: string) => `Remove last logged ascent of ${name}`,
  addAscentLabel: (name: string) => `Add ascent of ${name}`,
  listHint: 'Tap a peak to see its ascent dates, log a past one, or take one back with −1.',

  edit: 'Edit',
  save: 'Save',
  plusToday: '+1 today',
  logEarlier: 'Log an earlier ascent',
  kgpAuto: (name: string) => `Auto: ${name}`,
  kgpAutoNone: 'Auto: no match by name',
  kgpNone: 'Not a KGP peak',
  kgpSelectLabel: 'Korona Gór Polski peak',
  history: 'History',
  noAscents: 'No ascents yet.',
  remove: 'Remove',
  removeAscentConfirm: (date: string) => `Remove the ascent on ${date}?`,
  addNote: '+ Note',
  addNoteLabel: (date: string) => `Add a note to the ascent on ${date}`,
  editNoteLabel: (date: string) => `Edit the note on the ascent on ${date}`,
  noteLabel: (date: string) => `Note for ${date}`,
  notePlaceholder: 'Who you went with, the route, the weather…',
  deletePeak: 'Delete peak',
  deletePeakConfirm: (name: string, ascents: string) => `Delete ${name} and all ${ascents}?`,

  albums: ['photo album', 'photo albums'] as Forms,
  photoAlbums: 'Photo albums',
  noAlbums: "Link your Google Photos albums from this peak, so it's easy to find the photos later. Only the link is saved, not the photos.",
  addAlbum: '+ Add album link',
  albumLink: 'Album link',
  albumLinkPlaceholder: 'https://photos.app.goo.gl/…',
  albumTitle: 'Name (optional)',
  albumTitlePlaceholder: 'e.g. Winter, sunrise',
  albumVisit: 'Visit',
  albumNoVisit: 'Not tied to a visit',
  albumInvalid: "That doesn't look like a link.",
  albumExists: 'This album is already linked.',
  googlePhotosAlbum: 'Google Photos album',
  photosFrom: (date: string) => `Photos from ${date}`,
  removeAlbumConfirm: (name: string) => `Remove the link to ${name}? The photos stay in your album.`,
  mergedAlbums: (albums: string) => ` Plus ${albums}.`,
  mergedNotes: (n: number) => ` Notes filled in: ${n}.`,

  kgpReached: 'Korona Gór Polski: reached',
  kgpNotReached: 'Korona Gór Polski: not reached yet',
  kgpCardLabel: (done: number, total: number) => `Korona Gór Polski: ${done} of ${total} reached. Show list`,
  peaksReached: 'peaks reached',
  crownComplete: 'Crown complete. Congratulations!',
  remaining: 'Remaining',
  reached: 'Reached',
  open: 'Open',
  addToMyPeaks: '+ Add to my peaks',
  addToMyPeaksLabel: (name: string) => `Add ${name} to my peaks`,
  firstOn: (date: string) => `first ${date}`,
  kgpHint: 'Your peaks count automatically when the name matches. To link a peak by hand, open it and pick its KGP peak.',

  timeline: 'Timeline',
  timelineOpen: 'All climbs by year',
  newPeaks: ['new', 'new'] as Forms,
  firstTime: 'first time',

  language: 'Language',
  theme: 'Theme',
  themeAuto: 'Auto',
  themeLight: 'Day',
  themeDark: 'Night',
  themeAutoHelp: 'Auto follows your phone: day when it is light, night when it is dark.',
  kgpToggle: 'Korona Gór Polski',
  kgpToggleHelp: 'Progress card, KGP badges, the list of the 28 peaks and suggestions when adding.',
}

export type Strings = typeof en

const pl: Strings = {
  appTitle: 'Licznik Szczytów',
  peaks: ['szczyt', 'szczyty', 'szczytów'],
  ascents: ['wejście', 'wejścia', 'wejść'],
  backToPeaks: '‹ Szczyty',
  backToPeaksLabel: 'Wróć do listy szczytów',
  settings: 'Ustawienia',
  undo: 'Cofnij',
  newKgpToast: (name, done, total) => `👑 Nowy szczyt KGP: ${name} (${done}/${total})`,
  plusToast: (name) => `+1: ${name}`,
  minusToast: (name, date) => `−1: ${name} (${date})`,

  backup: 'Kopia zapasowa',
  backupIntro: 'Dane są zapisane tylko w tej przeglądarce. Trzymaj kopię gdzie indziej, np. na Dysku Google albo w mailu.',
  shareBackup: 'Udostępnij kopię',
  saveFile: 'Zapisz do pliku',
  shareHelp: 'Udostępnij wysyła plik na Dysk Google, do Gmaila lub na czat ze sobą, więc kopia jest też poza telefonem.',
  lastBackup: (date) => `Ostatnia kopia: ${date}.`,
  noBackupYet: 'Nie ma jeszcze kopii.',
  persistedYes: 'Przeglądarka zgodziła się nie usuwać danych, nawet gdy brakuje miejsca.',
  persistedNo: 'Przeglądarka może usunąć dane, gdy w telefonie zabraknie miejsca. Zainstalowanie aplikacji (Dodaj do ekranu głównego) zmniejsza to ryzyko.',
  backupShared: 'Kopia wysłana.',
  backupSaved: 'Plik kopii zapisany.',
  shareFailed: 'Nie udało się udostępnić, więc plik został zapisany.',
  nudgeTitle: 'Czas na kopię zapasową!',
  nudgeNever: (things) => `Jeszcze bez kopii: ${things}.`,
  nudgeSince: (date, things) => `Od ostatniej kopii (${date}) dodano ${things}.`,
  backUpNow: 'Zrób kopię',
  later: 'Później',
  importFile: 'Importuj z pliku',
  importDialog: 'Import kopii zapasowej',
  fileHas: 'zawiera',
  and: 'i',
  merge: 'Scal',
  replaceAll: 'Zastąp wszystko',
  cancel: 'Anuluj',
  mergeHelp: 'Scalenie zachowuje wszystko, co tu jest, i dodaje nowe wpisy. Zastąpienie ustawia dane jak w pliku.',
  merged: (peaks, ascents) => `Scalono: dodano ${peaks} i ${ascents}.`,
  restored: (peaks, ascents) => `Przywrócono ${peaks} i ${ascents}.`,
  replaceConfirm: (peaks) => `Zastąpić wszystkie dane (${peaks}) na tym urządzeniu kopią? Tego nie da się cofnąć.`,
  backupErrors: {
    json: 'Ten plik nie jest poprawnym plikiem JSON.',
    foreign: 'Ten plik nie jest kopią Licznika Szczytów.',
    newer: 'Ta kopia pochodzi z nowszej wersji aplikacji.',
    invalid: 'Ten plik nie jest poprawną kopią Licznika Szczytów.',
  },

  damagedTitle: 'Nie można odczytać wejść',
  damagedIntro: 'Dane zapisane w tej przeglądarce są uszkodzone, więc aplikacja nie może pokazać szczytów. Nic nie zostało nadpisane.',
  damagedKept: 'Uszkodzone dane zostały odłożone jako osobna kopia.',
  damagedNotKept: 'Zabrakło miejsca, żeby odłożyć kopię. Zanim zrobisz cokolwiek innego, pobierz uszkodzoną kopię.',
  damagedImportTitle: 'Zaimportuj ostatnią kopię zapasową',
  damagedImportHelp: 'Przywraca wszystko do momentu zrobienia tej kopii.',
  damagedDownloadTitle: 'Zachowaj uszkodzoną kopię',
  damagedDownloadHelp: 'Często da się ją naprawić. Potem można ją wczytać przez Importuj z pliku.',
  damagedDownload: 'Pobierz uszkodzoną kopię',
  damagedFreshTitle: 'Zacznij od nowa',
  damagedFreshHelp: 'Zacznij z pustą listą. Kopię zapasową można zaimportować też później.',
  damagedFresh: 'Zacznij z pustą listą',
  damagedFreshConfirm: 'Zacząć z pustą listą? Uszkodzona kopia zostanie w tej przeglądarce, w Ustawieniach pod sekcją Kopia zapasowa.',
  damagedNoCopyConfirm: 'Nie ma osobnej kopii uszkodzonych danych, więc przepadną na zawsze, jeśli nie zostały pobrane. Kontynuować?',
  damagedCopyFrom: (date) => `W tej przeglądarce jest uszkodzona kopia danych z ${date}.`,
  damagedDeleteConfirm: 'Usunąć tę uszkodzoną kopię? Tego nie da się cofnąć.',

  peakName: 'Nazwa szczytu',
  addPeakPlaceholder: 'Szczyt, np. Rysy',
  suggestions: 'Podpowiedzi szczytów',
  onYourList: 'na liście ›',
  duplicatePeak: (name, ascents) => `${name}: ten szczyt jest już na liście (${ascents}).`,
  addAnyway: 'Dodaj mimo to',
  elevationLabel: 'Wysokość w metrach (opcjonalnie)',
  add: 'Dodaj',
  noPeaks: 'Nie ma jeszcze szczytów. Dodaj pierwszy powyżej albo zaimportuj kopię w Ustawieniach.',
  showAscents: (name) => `${name}: pokaż daty wejść`,
  last: (date) => `ostatnio ${date}`,
  removeLastLabel: (name) => `Usuń ostatnie wejście na ${name}`,
  addAscentLabel: (name) => `Dodaj wejście na ${name}`,
  listHint: 'Dotknij szczytu, aby zobaczyć daty wejść, dodać wcześniejsze lub cofnąć ostatnie przez −1.',

  edit: 'Edytuj',
  save: 'Zapisz',
  plusToday: '+1 dziś',
  logEarlier: 'Dodaj wcześniejsze wejście',
  kgpAuto: (name) => `Auto: ${name}`,
  kgpAutoNone: 'Auto: brak dopasowania po nazwie',
  kgpNone: 'Nie należy do KGP',
  kgpSelectLabel: 'Szczyt Korony Gór Polski',
  history: 'Historia',
  noAscents: 'Brak wejść.',
  remove: 'Usuń',
  removeAscentConfirm: (date) => `Usunąć wejście z ${date}?`,
  addNote: '+ Notatka',
  addNoteLabel: (date) => `Dodaj notatkę do wejścia z ${date}`,
  editNoteLabel: (date) => `Edytuj notatkę do wejścia z ${date}`,
  noteLabel: (date) => `Notatka z ${date}`,
  notePlaceholder: 'Z kim, którym szlakiem, jaka pogoda…',
  deletePeak: 'Usuń szczyt',
  deletePeakConfirm: (name, ascents) => `Usunąć ${name} razem z zapisanymi wejściami (${ascents})?`,

  albums: ['album ze zdjęciami', 'albumy ze zdjęciami', 'albumów ze zdjęciami'],
  photoAlbums: 'Albumy ze zdjęciami',
  noAlbums: 'Podepnij albumy ze Zdjęć Google z tego szczytu, żeby łatwo wrócić do zdjęć. Zapisuje się tylko link, nie zdjęcia.',
  addAlbum: '+ Dodaj link do albumu',
  albumLink: 'Link do albumu',
  albumLinkPlaceholder: 'https://photos.app.goo.gl/…',
  albumTitle: 'Nazwa (opcjonalnie)',
  albumTitlePlaceholder: 'np. zima, wschód słońca',
  albumVisit: 'Wejście',
  albumNoVisit: 'Bez przypisanego wejścia',
  albumInvalid: 'To nie wygląda na link.',
  albumExists: 'Ten album jest już podpięty.',
  googlePhotosAlbum: 'Album w Zdjęciach Google',
  photosFrom: (date) => `Zdjęcia z ${date}`,
  removeAlbumConfirm: (name) => `Usunąć link do: ${name}? Zdjęcia zostaną w albumie.`,
  mergedAlbums: (albums) => ` Do tego ${albums}.`,
  mergedNotes: (n) => ` Uzupełnione notatki: ${n}.`,

  kgpReached: 'Korona Gór Polski: zdobyty',
  kgpNotReached: 'Korona Gór Polski: jeszcze nie zdobyty',
  kgpCardLabel: (done, total) => `Korona Gór Polski: zdobyto ${done} z ${total}. Pokaż listę`,
  peaksReached: 'zdobytych szczytów',
  crownComplete: 'Korona zdobyta. Gratulacje!',
  remaining: 'Do zdobycia',
  reached: 'Zdobyte',
  open: 'Otwórz',
  addToMyPeaks: '+ Dodaj do moich szczytów',
  addToMyPeaksLabel: (name) => `Dodaj ${name} do moich szczytów`,
  firstOn: (date) => `pierwsze wejście ${date}`,
  kgpHint: 'Szczyty liczą się automatycznie, gdy nazwa się zgadza. Aby przypisać szczyt ręcznie, otwórz go i wybierz szczyt KGP.',

  timeline: 'Oś czasu',
  timelineOpen: 'Wszystkie wejścia po latach',
  newPeaks: ['nowy', 'nowe', 'nowych'],
  firstTime: 'pierwszy raz',

  language: 'Język',
  theme: 'Motyw',
  themeAuto: 'Auto',
  themeLight: 'Dzień',
  themeDark: 'Noc',
  themeAutoHelp: 'Auto podąża za telefonem: dzień, gdy jest jasny motyw, noc, gdy ciemny.',
  kgpToggle: 'Korona Gór Polski',
  kgpToggleHelp: 'Karta postępu, odznaki KGP, lista 28 szczytów i podpowiedzi przy dodawaniu.',
}

export const STRINGS: Record<Lang, Strings> = { en, pl }

export interface I18n {
  lang: Lang
  t: Strings
  /** "3 peaks", "5 szczytów" */
  count: (n: number, forms: Forms) => string
  /** Just the word for a count: "ascents", "wejść" */
  word: (n: number, forms: Forms) => string
  fmtDate: (iso: string) => string
  /** Day and month only, for lists already grouped by year. */
  fmtDay: (iso: string) => string
}

export function makeI18n(lang: Lang): I18n {
  const word: I18n['word'] = (n, forms) => pluralForm(lang, n, forms)
  return {
    lang,
    t: STRINGS[lang],
    word,
    count: (n, forms) => `${n} ${word(n, forms)}`,
    fmtDate: (iso) =>
      new Date(iso).toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    fmtDay: (iso) =>
      new Date(iso).toLocaleDateString(lang === 'pl' ? 'pl-PL' : 'en-US', { month: 'short', day: 'numeric' }),
  }
}

export const I18nContext = createContext<I18n>(makeI18n('en'))
export const useI18n = () => useContext(I18nContext)
