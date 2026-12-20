/* KP 2027 — Workspace State & Seed Data */

import { uid, today } from './utils.js';

const R = (g, n, s, e, cat = '') => ({ id: uid(), g, n, s, e, cat });

export const LEARN_TRACKS = [
  ['ai', 'AI/ML Study'],
  ['py', 'Python Study'],
  ['lang', 'Language Study'],
  ['ds', 'DSA Study']
];

export const STUDY_STATUS = [
  ['', 'Not logged'],
  ['done', 'Completed'],
  ['partial', 'Partially completed'],
  ['skipped', 'Skipped'],
  ['rescheduled', 'Rescheduled']
];

export const CARE_GROUPS = [
  ['face', 'Face Skincare'],
  ['body', 'Body Skincare'],
  ['hyg', 'Bath & Personal Hygiene']
];

export function seed() {
  return {
    prefs: {
      theme: 'light',
      timeFmt: '12h',
      defaultCalView: 'month',
      langName: 'Japanese'
    },
    ev: [],
    importBatches: [],
    tt: [],
    ttOverrides: [],
    classTasks: [],
    tp: [],
    tk: [],
    ll: {},
    lt: [],
    langLog: [],
    ds: [],
    dg: 2,
    lg: { ai: 45, py: 30, lang: 30 },
    gs: { 1: 'Push', 2: 'Pull', 3: 'Legs', 4: 'Push', 5: 'Pull', 6: 'Legs', 7: 'Rest' },
    gl: {},
    bm: {},
    gm: [],
    rt: [
      R('face', 'Cleanser', 'AM', 1, 'Cleanser'),
      R('face', 'Toner', 'AM', 1, 'Toner'),
      R('face', 'Vitamin C / Serum', 'AM', 1, 'Serum'),
      R('face', 'Moisturizer', 'AM', 1, 'Moisturizer'),
      R('face', 'Sunscreen', 'AM', 1, 'Sunscreen'),
      R('face', 'Cleanser', 'PM', 1, 'Cleanser'),
      R('face', 'Toner', 'PM', 1, 'Toner'),
      R('face', 'Night Treatment / Serum', 'PM', 1, 'Night Treatment'),
      R('face', 'Moisturizer', 'PM', 1, 'Moisturizer'),
      R('body', 'Body Lotion', 'Any', 1, 'Lotion'),
      R('body', 'Body Exfoliation', 'Any', 7, 'Exfoliation'),
      R('body', 'Targeted Body Treatment', 'Any', 3, 'Treatment'),
      R('hyg', 'Bath', 'Any', 1, 'Bath'),
      R('hyg', 'Oral Hygiene', 'AM', 1, 'Oral'),
      R('hyg', 'Oral Hygiene', 'PM', 1, 'Oral'),
      R('hyg', 'Hair Wash', 'Any', 2, 'Hair Wash'),
      R('hyg', 'Haircare / Conditioning', 'Any', 3, 'Haircare')
    ],
    rl: {},
    sk: {},
    goals: [],
    jr: {},
    nt: { on: false, leadHours: 24, last: {} }
  };
}

export const S = {
  tab: 'Today',
  view: 'month',
  sel: today(),
  f: '',
  q: '',
  edit: null,
  ln: 'ai',
  careTab: 'face',
  imp: [],
  impFiles: [],
  impLabel: 'VIT Vellore Academic Calendar (Jan–May 2027)',
  impT: [],
  impA: [],
  jd: today(),
  syncStatus: 'Local',
  user: null,
  authMode: 'signin', // 'signin' | 'signup' | 'magic'
  authMsg: ''
};
