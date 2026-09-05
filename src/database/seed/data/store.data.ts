// ─── INSTRUCTIONS ─────────────────────────────────────────────────────────────
//
// This file is generated / maintained manually.
// See STORE_SEED_PROMPT.md for the ChatGPT prompt to generate more products.
// Run: npm run seed:store       (upsert — safe to re-run)
//      npm run seed:store:clear (wipe then seed)
//
// ─────────────────────────────────────────────────────────────────────────────

export interface SeedProductImage {
  url: string;
  isPrimary: boolean;
  alt: string;
}

// parentName: null → top-level category
// parentName: "Instruments" | "Accessories" → sub-category
export interface SeedCategory {
  name: string;
  description: string;
  isActive: boolean;
  isSystem?: boolean;
  parentName: string | null;
}

export interface SeedProduct {
  name: string;
  sku: string;
  description: string;
  images: SeedProductImage[];
  categoryNames: string[];      // sub-category names — must match SeedCategory.name
  tags: string[];
  price: number;
  costPrice: number;
  currency: "MWK";
  stockQty: number;
  lowStockThreshold: number;
  trackStock: boolean;
  isFeatured: boolean;
  status: "active" | "draft" | "archived";
}

// ─── CATEGORIES ───────────────────────────────────────────────────────────────
//
// Two top-level categories (Instruments, Accessories) matching the original
// store design. Sub-categories live under each.

export const categoriesData: SeedCategory[] = [
  // ── Top-level ──────────────────────────────────────────────────────────────
  {
    name: "Instruments",
    description: "All musical instruments — string, wind, percussion, keyboard and traditional.",
    isActive: true,
    isSystem: true,
    parentName: null,
  },
  {
    name: "Accessories",
    description: "Everything you need to support your instrument and performance.",
    isActive: true,
    isSystem: true,
    parentName: null,
  },

  // ── Instrument sub-categories ──────────────────────────────────────────────
  {
    name: "String Instruments",
    description: "Acoustic guitars, electric guitars, bass guitars, violins, cellos and more.",
    isActive: true,
    parentName: "Instruments",
  },
  {
    name: "Wind Instruments",
    description: "Flutes, clarinets, trumpets, saxophones and all wind-family instruments.",
    isActive: true,
    parentName: "Instruments",
  },
  {
    name: "Percussion",
    description: "Drum kits, djembes, cajons, xylophones and all rhythm instruments.",
    isActive: true,
    parentName: "Instruments",
  },
  {
    name: "Keyboards",
    description: "Digital pianos, portable keyboards, organs and synthesizers.",
    isActive: true,
    parentName: "Instruments",
  },
  {
    name: "Traditional & African",
    description: "Mbira, ngoma, kora, kalimba and instruments rooted in African musical heritage.",
    isActive: true,
    parentName: "Instruments",
  },

  // ── Accessories sub-categories ─────────────────────────────────────────────
  {
    name: "Strings & Picks",
    description: "Replacement strings for guitar, violin, bass and ukulele, plus picks and plectrums.",
    isActive: true,
    parentName: "Accessories",
  },
  {
    name: "Cases & Bags",
    description: "Hard cases, gig bags and padded bags for instruments of all sizes.",
    isActive: true,
    parentName: "Accessories",
  },
  {
    name: "Stands & Mounts",
    description: "Guitar stands, keyboard stands, mic stands, sheet music stands and wall mounts.",
    isActive: true,
    parentName: "Accessories",
  },
  {
    name: "Tuners & Metronomes",
    description: "Clip-on tuners, pedal tuners, chromatic tuners and metronomes.",
    isActive: true,
    parentName: "Accessories",
  },
  {
    name: "Audio & Cables",
    description: "Instrument cables, patch cables, audio interfaces, amplifiers and speakers.",
    isActive: true,
    parentName: "Accessories",
  },
];

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
// Prices in MWK. Reference: 1 USD ≈ 1,700 MWK.
// Products are linked to SUB-categories (e.g. "String Instruments", not "Instruments").

export const productsData: SeedProduct[] = [
  // ── String Instruments ─────────────────────────────────────────────────────
  {
    name: "Yamaha F310 Acoustic Guitar",
    sku: "YMH-F310-AC",
    description:
      "Full-size dreadnought acoustic guitar with spruce top and meranti back and sides. Warm, balanced tone — ideal for beginners and students.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1510915361880-cecc6bacfe14?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Yamaha F310 Acoustic Guitar",
      },
      {
        url: "https://images.unsplash.com/photo-1525201548942-d8732f6617a0?w=800&q=80&auto=format&fit=crop",
        isPrimary: false,
        alt: "Guitar close-up",
      },
    ],
    categoryNames: ["String Instruments"],
    tags: ["guitar", "acoustic", "yamaha", "beginner", "dreadnought"],
    price: 85000,
    costPrice: 60000,
    currency: "MWK",
    stockQty: 12,
    lowStockThreshold: 3,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },
  {
    name: "Fender Squier Stratocaster Electric Guitar",
    sku: "FDR-SQ-STRAT",
    description:
      "Classic Stratocaster body with three single-coil pickups. Smooth playability and iconic tone — the perfect first electric guitar.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1564186763535-ebb21ef5277f?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Fender Squier Stratocaster",
      },
    ],
    categoryNames: ["String Instruments"],
    tags: ["guitar", "electric", "fender", "squier", "stratocaster"],
    price: 145000,
    costPrice: 105000,
    currency: "MWK",
    stockQty: 7,
    lowStockThreshold: 2,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },
  {
    name: "4/4 Student Violin Outfit",
    sku: "VLN-44-STD",
    description:
      "Complete beginner outfit — violin, bow, rosin and lightweight case. Solid spruce top with maple back and sides for clear, resonant tone.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Student violin with bow and case",
      },
    ],
    categoryNames: ["String Instruments"],
    tags: ["violin", "student", "beginner", "outfit", "strings"],
    price: 75000,
    costPrice: 52000,
    currency: "MWK",
    stockQty: 10,
    lowStockThreshold: 3,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },
  {
    name: "Tanglewood TW15 Concert Ukulele",
    sku: "TNG-TW15-UK",
    description:
      "Concert-size ukulele with mahogany top, back and sides. Warm, mellow sound — a great choice for beginners of all ages.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Concert ukulele",
      },
    ],
    categoryNames: ["String Instruments"],
    tags: ["ukulele", "concert", "tanglewood", "mahogany", "beginner"],
    price: 45000,
    costPrice: 30000,
    currency: "MWK",
    stockQty: 18,
    lowStockThreshold: 4,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Wind Instruments ────────────────────────────────────────────────────────
  {
    name: "Yamaha YFL-222 Student Flute",
    sku: "YMH-YFL222",
    description:
      "Closed-hole student flute with C-foot and silver-plated body. Excellent intonation and response for beginner players.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1555244162-803834f70033?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Silver student flute",
      },
    ],
    categoryNames: ["Wind Instruments"],
    tags: ["flute", "yamaha", "student", "silver", "woodwind"],
    price: 120000,
    costPrice: 85000,
    currency: "MWK",
    stockQty: 6,
    lowStockThreshold: 2,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },
  {
    name: "Bach TR300 Student Trumpet",
    sku: "BCH-TR300",
    description:
      "Bb student trumpet with lacquered yellow brass body and monel pistons. Fast, smooth valve action for developing players.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1593697821028-7cc59cfd7399?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Brass student trumpet",
      },
    ],
    categoryNames: ["Wind Instruments"],
    tags: ["trumpet", "brass", "bach", "student", "Bb"],
    price: 155000,
    costPrice: 110000,
    currency: "MWK",
    stockQty: 5,
    lowStockThreshold: 2,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Percussion ──────────────────────────────────────────────────────────────
  {
    name: "Pearl Roadshow 5-Piece Drum Kit",
    sku: "PRL-RS525SC",
    description:
      "Complete 5-piece beginner drum kit with cymbals, hardware and throne. Poplar shells deliver punchy, versatile sound.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1519892300165-cb5542fb47c7?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Pearl drum kit",
      },
    ],
    categoryNames: ["Percussion"],
    tags: ["drums", "drum kit", "pearl", "beginner", "5-piece"],
    price: 420000,
    costPrice: 295000,
    currency: "MWK",
    stockQty: 3,
    lowStockThreshold: 1,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },
  {
    name: "Djembe Hand Drum 12-inch",
    sku: "DJB-12-AFK",
    description:
      "Traditional West African djembe with 12-inch goatskin head and hand-carved wooden shell. Rope tuning for easy adjustment.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1519689680058-324335c77eba?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "African djembe drum",
      },
    ],
    categoryNames: ["Percussion", "Traditional & African"],
    tags: ["djembe", "african", "hand drum", "percussion", "traditional"],
    price: 55000,
    costPrice: 35000,
    currency: "MWK",
    stockQty: 15,
    lowStockThreshold: 4,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Keyboards ───────────────────────────────────────────────────────────────
  {
    name: "Casio CT-S300 Portable Keyboard",
    sku: "CSO-CTS300",
    description:
      "61-key touch-sensitive keyboard with 100 tones and 50 rhythms. Battery or adapter powered — perfect for home and classroom.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1520523839897-bd0b17eb8bff?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Casio portable keyboard",
      },
    ],
    categoryNames: ["Keyboards"],
    tags: ["keyboard", "casio", "portable", "61-key", "beginner"],
    price: 95000,
    costPrice: 68000,
    currency: "MWK",
    stockQty: 8,
    lowStockThreshold: 2,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },
  {
    name: "Yamaha P-45 Digital Piano",
    sku: "YMH-P45-DP",
    description:
      "88-key weighted action digital piano with GHS keyboard. Authentic feel and tone in a slim, lightweight design.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1552422535-c45813c61732?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Yamaha digital piano",
      },
    ],
    categoryNames: ["Keyboards"],
    tags: ["piano", "digital", "yamaha", "88-key", "weighted"],
    price: 340000,
    costPrice: 240000,
    currency: "MWK",
    stockQty: 4,
    lowStockThreshold: 1,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },

  // ── Traditional & African ───────────────────────────────────────────────────
  {
    name: "Mbira Dzavadzimu (22 Keys)",
    sku: "MBR-DZV-22",
    description:
      "Hand-crafted mbira with 22 metal tines on a hardwood board. Traditional Zimbabwean thumb piano — includes gourd resonator.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1517502884422-41eaead166d4?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Mbira thumb piano with gourd",
      },
    ],
    categoryNames: ["Traditional & African"],
    tags: ["mbira", "thumb piano", "zimbabwe", "traditional", "african"],
    price: 35000,
    costPrice: 22000,
    currency: "MWK",
    stockQty: 20,
    lowStockThreshold: 5,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },
  {
    name: "Ngoma African Drum Set (3 Pieces)",
    sku: "NGM-3PC-SET",
    description:
      "Three-piece ngoma set in traditional Malawian style. Cowhide heads, hand-carved teak bodies. Used in ceremonial and cultural performances.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1524230616393-b39494e2cd2b?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Ngoma drum set",
      },
    ],
    categoryNames: ["Traditional & African", "Percussion"],
    tags: ["ngoma", "malawi", "african drums", "traditional", "ceremonial"],
    price: 95000,
    costPrice: 65000,
    currency: "MWK",
    stockQty: 8,
    lowStockThreshold: 2,
    trackStock: true,
    isFeatured: true,
    status: "active",
  },

  // ── Strings & Picks ─────────────────────────────────────────────────────────
  {
    name: "D'Addario EJ16 Acoustic Guitar Strings (3-Pack)",
    sku: "DAD-EJ16-3PK",
    description:
      "Phosphor bronze light-gauge acoustic guitar strings (.012–.053). Three sets — long-lasting with a bright, balanced tone.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1612200691647-a8a41fe574d3?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Acoustic guitar strings",
      },
    ],
    categoryNames: ["Strings & Picks"],
    tags: ["strings", "guitar", "acoustic", "daddario", "phosphor bronze"],
    price: 12000,
    costPrice: 7500,
    currency: "MWK",
    stockQty: 60,
    lowStockThreshold: 15,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },
  {
    name: "Dunlop Tortex Guitar Picks (12-Pack, 0.73mm)",
    sku: "DLP-TPX-73-12",
    description:
      "A dozen medium Dunlop Tortex picks — the go-to choice for clean attack and comfortable grip. Suitable for acoustic and electric guitar.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Guitar picks assortment",
      },
    ],
    categoryNames: ["Strings & Picks"],
    tags: ["picks", "plectrum", "dunlop", "tortex", "guitar"],
    price: 4500,
    costPrice: 2800,
    currency: "MWK",
    stockQty: 80,
    lowStockThreshold: 20,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Stands & Mounts ─────────────────────────────────────────────────────────
  {
    name: "Hercules GS412B Guitar Stand",
    sku: "HRC-GS412B",
    description:
      "A-frame guitar stand with auto-grip neck rest. Holds acoustic and electric guitars. Folds flat for easy transport.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Hercules guitar stand",
      },
    ],
    categoryNames: ["Stands & Mounts"],
    tags: ["stand", "guitar", "hercules", "a-frame", "accessories"],
    price: 18000,
    costPrice: 12000,
    currency: "MWK",
    stockQty: 25,
    lowStockThreshold: 5,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Tuners & Metronomes ─────────────────────────────────────────────────────
  {
    name: "Snark SN-5X Clip-On Chromatic Tuner",
    sku: "SNK-SN5X",
    description:
      "Chromatic clip-on tuner for guitar, bass and violin. Bright display, 360° swivel, built-in tap-tempo metronome.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1619983081563-430f63602796?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Snark clip-on tuner",
      },
    ],
    categoryNames: ["Tuners & Metronomes"],
    tags: ["tuner", "clip-on", "snark", "chromatic", "metronome"],
    price: 8500,
    costPrice: 5000,
    currency: "MWK",
    stockQty: 40,
    lowStockThreshold: 8,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },

  // ── Cases & Bags ────────────────────────────────────────────────────────────
  {
    name: "Acoustic Guitar Gig Bag — Padded",
    sku: "GBG-AC-PAD",
    description:
      "600D nylon gig bag with 10mm padding, backpack straps and accessory pocket. Fits most dreadnought and concert acoustic guitars.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1510915361880-cecc6bacfe14?w=800&q=80&auto=format&fit=crop",
        isPrimary: true,
        alt: "Guitar gig bag",
      },
    ],
    categoryNames: ["Cases & Bags"],
    tags: ["gig bag", "guitar", "padded", "case", "accessories"],
    price: 22000,
    costPrice: 14000,
    currency: "MWK",
    stockQty: 20,
    lowStockThreshold: 5,
    trackStock: true,
    isFeatured: false,
    status: "active",
  },
];
