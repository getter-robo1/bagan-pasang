// spots-and-weather.js — 6 spots, 4 times of day, tide and weather that
// change the bite, plus the 5 rod tiers and 6 baits the shop sells.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.SPOTS = [
  { id: 'muara', name: 'Muara Bakau', note: 'kakap · kepiting',
    depth: 0.6, backdrop: 'mangrove',
    blurb: 'Air payau bertemu sungai. <b>Kakap putih</b> menunggu di akar bakau saat <b>pasang naik</b>; kepiting bakau keluar malam hari.' },
  { id: 'dermaga', name: 'Dermaga Tua', note: 'kembung · selar',
    depth: 0.45, backdrop: 'pier',
    blurb: 'Tiang dermaga jadi rumah gerombolan <b>kembung dan selar</b>. Ikan kecil cepat, tapi kerapu mengintai di bawah.' },
  { id: 'tambak', name: 'Tambak Bandeng', note: 'bandeng · nila',
    depth: 0.35, backdrop: 'pond',
    blurb: 'Petak tambak yang tenang. <b>Bandeng</b> menyambar di fajar dan senja; udang windu bersembunyi di lumpur.' },
  { id: 'sungai', name: 'Sungai Keruh', note: 'gabus · patin',
    depth: 0.65, backdrop: 'river',
    blurb: 'Arus cokelat membawa <b>gabus dan patin</b>. Malam hari baung dan lele keluar; arwana sungai sangat langka.' },
  { id: 'karang', name: 'Karang Dangkal', note: 'kakap merah',
    depth: 0.85, backdrop: 'reef',
    blurb: 'Karang jernih penuh ikan mahal: <b>kakap merah, kerapu macan, baronang</b>. Tali gampang tersangkut, mainkan tegangan.' },
  { id: 'lepas', name: 'Laut Lepas', note: 'tongkol · tenggiri',
    depth: 0.75, backdrop: 'open-sea', needsBoat: true,
    blurb: 'Dari perahu motor: <b>tongkol, cakalang, tenggiri</b> berlari kencang. Butuh joran kuat dan tangan sabar.' }
];

BAGAN.spotById = function spotById(id) {
  for (var i = 0; i < BAGAN.SPOTS.length; i++) {
    if (BAGAN.SPOTS[i].id === id) return BAGAN.SPOTS[i];
  }
  return BAGAN.SPOTS[0];
};

// Sky and water palettes per time of day; the scene is painted from these.
BAGAN.TIMES = [
  { id: 'fajar', name: 'Fajar', clock: '05.30',
    sky: ['#2c4a6e', '#c96f4a', '#f2b879'], water: ['#2a5d68', '#123c47'],
    sun: '#ffd9a0', sunY: 0.78, dark: 0.25, bite: 1.25,
    note: 'Ikan menyambar agresif di cahaya pertama.' },
  { id: 'siang', name: 'Siang', clock: '11.30',
    sky: ['#3d7ca8', '#7fb6c9', '#cfe4dd'], water: ['#2b7d8c', '#14505e'],
    sun: '#fff3cf', sunY: 0.16, dark: 0, bite: 0.85,
    note: 'Terik: ikan turun ke air dalam, lempar lebih jauh.' },
  { id: 'senja', name: 'Senja', clock: '17.45',
    sky: ['#3a3566', '#b4503f', '#f09a52'], water: ['#275d66', '#0f3644'],
    sun: '#ffb35c', sunY: 0.86, dark: 0.35, bite: 1.3,
    note: 'Jam emas: predator muara mulai berburu.' },
  { id: 'malam', name: 'Malam', clock: '21.15',
    sky: ['#0a1a33', '#14304d', '#1d4258'], water: ['#123845', '#071e29'],
    sun: '#e8eef2', sunY: 0.2, dark: 0.75, bite: 1.1, moon: true,
    note: 'Lampu petromaks menarik teri dan predator malam.' }
];

BAGAN.timeById = function timeById(id) {
  for (var i = 0; i < BAGAN.TIMES.length; i++) {
    if (BAGAN.TIMES[i].id === id) return BAGAN.TIMES[i];
  }
  return BAGAN.TIMES[2];
};

BAGAN.TIDES = [
  { id: 'pasang', name: 'Pasang naik', bite: 1.3, level: 14,
    note: 'Air masuk membawa makanan: ikan muara aktif.' },
  { id: 'tenang', name: 'Air tenang', bite: 1.0, level: 0,
    note: 'Arus berhenti sebentar, gigitan santai.' },
  { id: 'surut', name: 'Surut', bite: 0.8, level: -14,
    note: 'Air keluar: ikan berkumpul di palung dalam.' }
];

BAGAN.WEATHERS = [
  { id: 'cerah', name: 'Cerah', bite: 1.0, wind: 0, rain: 0,
    note: 'Langit bersih, bayangan ikan terbaca jelas.' },
  { id: 'berangin', name: 'Cerah berangin', bite: 1.1, wind: 0.6, rain: 0,
    note: 'Angin menggeser lemparan ke kanan.' },
  { id: 'gerimis', name: 'Gerimis', bite: 1.35, wind: 0.25, rain: 0.6,
    note: 'Hujan rintik: ikan naik ke permukaan.' },
  { id: 'badai-kecil', name: 'Angin kencang', bite: 0.75, wind: 1.2, rain: 0.25,
    note: 'Ombak besar, lemparan sulit, ikan besar berani.' }
];

// 5 rod tiers: cast reach, line strength, reel speed, price.
BAGAN.RODS = [
  { id: 'bambu-kuning', name: 'Bambu Kuning', reach: 0.55, lineKg: 4, reel: 0.8, price: 0,
    desc: 'Joran pertama dari kebun belakang.' },
  { id: 'bambu-petung', name: 'Bambu Petung', reach: 0.68, lineKg: 6, reel: 0.95, price: 180,
    desc: 'Lebih panjang, lentur enak.' },
  { id: 'fiberglass', name: 'Fiberglass', reach: 0.8, lineKg: 9, reel: 1.1, price: 420,
    desc: 'Lemparan jauh, tali lebih kuat.' },
  { id: 'karbon-ringan', name: 'Karbon Ringan', reach: 0.92, lineKg: 12, reel: 1.3, price: 900,
    desc: 'Ringan di tangan, galak di air.' },
  { id: 'karbon-naga', name: 'Karbon Naga', reach: 1.05, lineKg: 18, reel: 1.55, price: 2100,
    desc: 'Untuk tenggiri dan pari kembang.' }
];

// 6 baits: what they attract is in species-data; price per pack of 5.
BAGAN.BAITS = [
  { id: 'cacing', name: 'Cacing Tanah', price: 8, desc: 'Klasik sungai & tambak' },
  { id: 'udang', name: 'Udang Kupas', price: 16, desc: 'Kakap & karang suka' },
  { id: 'ikan-kecil', name: 'Ikan Kecil', price: 20, desc: 'Predator besar menyambar' },
  { id: 'pelet', name: 'Pelet Wangi', price: 10, desc: 'Bandeng, nila, gerombolan' },
  { id: 'kepiting', name: 'Kepiting Kecil', price: 24, desc: 'Kerapu & pari di dasar' },
  { id: 'kilau', name: 'Umpan Kilau', price: 30, desc: 'Umpan tiruan, tidak habis', lure: true }
];

BAGAN.baitById = function baitById(id) {
  for (var i = 0; i < BAGAN.BAITS.length; i++) {
    if (BAGAN.BAITS[i].id === id) return BAGAN.BAITS[i];
  }
  return BAGAN.BAITS[0];
};

BAGAN.UPGRADES = [
  { id: 'petromaks', name: 'Lampu Petromaks', price: 350,
    desc: 'Gigitan malam +40%, teri berkumpul di cahaya.' },
  { id: 'perahu', name: 'Perahu Motor', price: 1200,
    desc: 'Membuka spot Laut Lepas.' },
  { id: 'keranjang-es', name: 'Keranjang Es', price: 500,
    desc: 'Hasil jual +15%, ikan tetap segar.' }
];
