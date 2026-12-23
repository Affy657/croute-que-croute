export const PALETTE = {
  void: "#0d0b24",
  field: "rgba(31, 24, 78, 0.45)",
  frame: "rgba(255, 207, 51, 0.22)",
  planet: "#6a3fa3",
  "planet-shade": "#2a1a4f",
  mustard: "#ffcf33",
  flame: "#ff7a1a",
  jam: "#e0244a",
  crust: "#c0712f",
  crumb: "#f6c983",
  butter: "#fff1a8",
  steel: "#d5dbe8",
  "steel-dark": "#7d8499",
  "steel-light": "#f7f9ff",
  "steel-mid": "#aab3c9",
  handle: "#4a2c1d",
  "handle-light": "#7d4e33",
  copper: "#d08a45",
  ink: "#fff6e0",
  wood: "#d9a066",
  "wood-light": "#f2c78f",
  "wood-dark": "#a86b3c",
  trail: "rgba(255, 246, 224, 0.6)",
  "trail-end": "rgba(255, 246, 224, 0)"
};

/** @type {Record<string, string>} */
export const SLOTS = { head: "Sans chapeau", side: "Rien sur les côtés", bread: "Pain de mie", aura: "Sans aura" };

/** @type {Record<string, GearItem>} */
export const GEAR = {
  witch: { slot: "head", name: "Chapeau de sorcière" },
  santa: { slot: "head", name: "Bonnet de Noël" },
  pirate: { slot: "head", name: "Chapeau de pirate" },
  ninja: { slot: "head", name: "Bandeau de ninja" },
  crown: { slot: "head", name: "Couronne" },
  chef: { slot: "head", name: "Toque de chef" },
  astronaut: { slot: "head", name: "Casque d'astronaute" },
  halo: { slot: "head", name: "Auréole" },
  nightcap: { slot: "head", name: "Bonnet de nuit" },
  dog: { slot: "head", name: "Oreilles de chien" },
  bunny: { slot: "head", name: "Oreilles de lapin" },
  antennae: { slot: "head", name: "Antennes d'alien" },
  boosters: { slot: "side", name: "Boosters" },
  cutlery: { slot: "side", name: "Couteau et fourchette" },
  sixseven: { slot: "side", name: "Mains Six Seven" },
  bat: { slot: "side", name: "Ailes de chauve-souris" },
  toasted: { slot: "bread", name: "Pain grillé", crust: "#8f4b1a", crumb: "#dc9a52" },
  burnt: { slot: "bread", name: "Pain carbonisé", crust: "#4b3226", crumb: "#6a4a38" },
  brioche: { slot: "bread", name: "Brioche", crust: "#b9581b", crumb: "#ffdb8c" },
  crustless: { slot: "bread", name: "Sans croûte", crust: "#f6c983", crumb: "#f6c983" },
  hitbox: { slot: "bread", name: "Hitbox", crust: PALETTE.crust, crumb: PALETTE.crumb },
  heat: { slot: "aura", name: "Surchauffe" },
  volt: { slot: "aura", name: "Survoltée" },
  neon: { slot: "aura", name: "Néon de soirée" },
  ring: { slot: "aura", name: "Anneau planétaire" }
};

export const HEAT = ["#0d0b24", "#381496", "#6c1630"];

export const SKY = {
  lit: "rgba(13, 11, 36, 0)",
  shade: "rgba(13, 11, 36, 0.72)",
  gleam: "rgba(255, 246, 224, 0.14)",
  rim: "rgba(255, 240, 214, 0.85)", rimOut: "rgba(255, 240, 214, 0)", bounce: "rgba(150, 110, 255, 0.5)", bounceOut: "rgba(150, 110, 255, 0)",
  backdrop: { night: "#0b0a20", glow: "#281a52", cold: "#17264f", dust: ["#fff6e0", "#cfd8ff", "#cfd8ff", "#ffd9b0", "#d9c4ff"] },
  pancake: {
    base: "#c26d2c", crater: "#7a3a17", floor: "#a65a22",
    sideLight: "#a77c47", side: "#6f3d1a", topLight: "#b19666", top: "#9c6e39",
    glazeLight: "#789a38", glaze: "#396318", jarLight: "#9a2a3f", jar: "#580d1e", jam: "#440917"
  },
  violet: { bands: ["#8d5fd0", "#4b2a80", "#a77fe0", "#5b3494", "#c39cf0"], storm: "#ffcf33", stormDark: "#b9743f", ringLight: "#ffe08a", ring: "#d9a02f", ringDark: "#8a5f2a" },
  green: { light: "#5fb35f", dark: "#122b1c", bands: ["#8cc861", "#2f6f45", "#b9dd78", "#3f8a50", "#79b85c"], ringLight: "#eef0a0", ring: "#b7c653", ringDark: "#63793a" },
  speakers: {
    base: "#74419f", land: "#4f9a3f", landEdge: "#2f6526",
    box: "#1a1030", rim: "#4e3f75", rimLight: "#9583bd", cone: "#3d3060", wave: "#a77fd0"
  },
  moons: { light: "#5fa85a", dark: "#143320", crater: "#2c6435", floor: "#468a48", lip: "#96d68a", sea: "rgba(24, 74, 44, 0.45)" },
  rock: { light: "#bf6a2c", dark: "#341910", crater: "#713617", floor: "#9c4f22", lip: "#eb9a55", sea: "rgba(84, 36, 14, 0.4)" },
  frost: { light: "#c9f0fa", dark: "#2b5f8c", bands: ["#e9fbff", "#86c5de", "#ffffff", "#a5d9ec", "#6fb0d0"], ringLight: "#f3ecff", ring: "#b9aee0", ringDark: "#6c6299" },
  honey: { light: "#f6dca4", dark: "#7a4526", bands: ["#fff0c8", "#d79a55", "#f3c987", "#c58044", "#ffe3ad"], ringLight: "#f3c6d8", ring: "#c987a8", ringDark: "#7d4a6b" },
  coral: { light: "#ff9f8a", dark: "#8f2f4e", bands: ["#ffd9c2", "#e8637a", "#fff0dc", "#d94f70", "#ffb79c"], storm: "#e25370", stormDark: "#b8325a" },
  abyss: { light: "#4d8df5", dark: "#141c66", bands: ["#7fb4ff", "#2c57c4", "#a8d0ff", "#3a6ad8", "#5f9bff"], storm: "#16226e", stormDark: "#2342a0" },
  mars: { light: "#e0614a", dark: "#4a1420", crater: "#8a2b2b", floor: "#b8443a", lip: "#ff9f7d", sea: "rgba(96, 22, 34, 0.42)", cap: "#fff3ea", capDark: "#e3b3a6", canyon: "#5c1722" },
  ash: { light: "#c3c0dc", dark: "#2f2b52", crater: "#6f6a93", floor: "#948fb5", lip: "#f3f1ff", sea: "rgba(70, 64, 112, 0.4)", ray: "rgba(243, 241, 255, 0.3)" },
  ice: { light: "#f6fdff", dark: "#6fa8c8", crack: "#5f9fc4", crackLight: "#ffffff", stain: "rgba(120, 180, 214, 0.45)" },
  ember: { light: "#5a3350", dark: "#170a1c", plate: "rgba(20, 8, 22, 0.35)", glow: "rgba(255, 96, 40, 0.28)", hot: "#f0642e", core: "#ffc45c" },
  ocean: { light: "#4fd3d8", dark: "#0f4a72", shore: "#b9f5e8", land: "#f08a9c", landDark: "#c4577c", cloud: "#ffffff" },
  rose: { light: "#f08db4", dark: "#4d1538", crater: "#a8416f", floor: "#cc6690", lip: "#ffc4da", sea: "rgba(120, 32, 80, 0.4)" },
  aqua: { light: "#5cc9c4", dark: "#0f3a4a", crater: "#24808a", floor: "#3fa5a8", lip: "#b5f5ea", sea: "rgba(16, 80, 96, 0.42)" },
  lilac: { light: "#a98af0", dark: "#2a1866", crater: "#5c3fae", floor: "#7f61cf", lip: "#dccbff", sea: "rgba(56, 32, 128, 0.4)" },
  amber: { light: "#ffc25e", dark: "#6e3412", crater: "#b86f22", floor: "#dd963a", lip: "#ffe9b0", sea: "rgba(140, 70, 16, 0.38)" },
  tung: { light: "#e6bd85", wood: "#bf8a4c", dark: "#6b4421", grain: "#7d5129", bat: "#f0d3a0", batDark: "#b58a52", eye: "#fff6e0", nose: "#8a5a2e" },
  toaster: {
    sky: "#2c2650", skyLight: "#928bc2", horizon: "#d9d3f2", ground: "#1f1a35", groundLight: "#5c5487", rim: "rgba(13, 11, 36, 0.6)", shine: "#ffffff",
    slot: "#14121f", glow: "#ffa04a", glowDark: "#8a2412", crust: "#9a4f1c", crumb: "#ecc27a", toasted: "#c47d36", raw: "#f7e6bd", rawCrust: "#dcae72", smoke: "#eef0f6", bakelite: "#1a1424", bakeliteLight: "#4a3f63", cord: "#6d6490"
  },
  cheese: {
    light: "#ffe98f", mid: "#f7c843", dark: "#c98b1c", shade: "rgba(13, 11, 36, 0.5)",
    hole: "#e6aa30", holeDark: "#a86c16", holeLight: "#fbd766", cut: "#fff2b8", mouse: "#a29bb2", ear: "#d98a9a"
  },
  bass: {
    base: "#1d6f86", land: "#e2a43c", landEdge: "#a86e1c",
    box: "#0f1c2e", rim: "#3e6f8a", rimLight: "#8fd0e0", cone: "#25455c", wave: "#6fe0d8"
  },
  pirate: { light: "#8fe6ff", dark: "#1a6cc4", shallow: "#b8f1ff", foam: "#e8fbff", sand: "#f6d98b", wetSand: "#c79a52", jungle: "#3fae4a", jungleDark: "#2b8a3a", rock: "#8d86a3", rockLight: "#d9d4e6", cave: "#2a2440", palm: "#4cc25a", trunk: "#8a5a2e", ring: "#2ba7e6", ringBack: "#1a6cc4", ringLight: "#6fd0f5", hull: "#9a5428", hullDark: "#5a2e12", trim: "#f2b13a", window: "#ffd66b", sail: "#fff6e0", flag: "#e0244a", mark: "#e0244a", smoke: "#eef0f6", flash: "#ffcf33" },
  egg: { light: "#ffdcec", mid: "#f59cc4", dark: "#a8436e", spot: "#d9578f", speck: "#fff6e0", stripe: "#7ec8ff", zig: "#ffcf33", ribbon: "#4fd6a8", ribbonBack: "#2e9c78", ribbonLight: "#c4f7e4" },
  pumpkin: { light: "#ffb54d", mid: "#f07a12", dark: "#9c3f08", rib: "#b8520c", stem: "#56641f", stemLight: "#94a63f", flesh: "#c9601a", glow: "#ffe27a", deep: "#ff8a1a", stick: "#8a5a2e", straw: "#e0b35a", spill: "rgba(255, 214, 110, 0.4)", spillOut: "rgba(255, 214, 110, 0)" },
  melies: {
    light: "#f7f0de", dark: "#8f8468", spot: "#c9bd9c", shadow: "#6e624a", cheek: "#fffaf0", cheekOut: "rgba(255, 250, 240, 0)", feature: "#4f4032", mouth: "#3a2a22", eye: "#fffdf4",
    goo: "#fff8e6", gooEdge: "#c9bfa6", cloud: "#f2ecdc", cloudDark: "#a89f8a", cloudDeep: "#6f6858", rocketLight: "#eef1f6", rocketDark: "#6f7686", window: "#2f3a5a"
  }
};

/** @type {Record<string, Spread>} */
export const SPREADS = {
  butter: { name: "Beurre", free: true, color: "#fff1a8", shine: "#ffffff" },
  plain: { name: "Nature", free: true, with: "nature", color: "#f6c983", shine: "#fff6e0" },
  jam: { name: "Confiture", with: "à la confiture", color: "#9b1b3a", shine: "#e0577a", bits: true },
  choco: { name: "Pâte à tartiner", with: "à la pâte à tartiner", color: "#5b331d", shine: "#8a5636" },
  honey: { name: "Miel", with: "au miel", color: "#f0a81c", shine: "#ffd36b", drip: true },
  ketchup: { name: "Ketchup", with: "au ketchup", color: "#d8231b", shine: "#ff7a6b" },
  toothpaste: { name: "Dentifrice", with: "au dentifrice", color: "#f4f8ff", shine: "#e8303a" },
  egg: { name: "Œuf au plat", with: "à l'œuf", color: "#fdfdf5", shine: "#ffb81c" },
  sardine: { name: "Sardine", with: "à la sardine", color: "#9fb3c8", shine: "#e3ecf3" },
  slime: { name: "Slime", with: "au slime", color: "#5ed13a", shine: "#b8f59a", bits: true },
  dog: { name: "Pâtée pour chien", with: "à la pâtée pour chien", color: "#6e3f22", shine: "#b07a4e", bits: true },
  sauce: { name: "La sauce du chef", with: "à la sauce du chef", color: "#f7f4ec", shine: "#ffffff", drip: true }
};
