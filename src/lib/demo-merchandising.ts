import type { Merchandising } from "./merchandising";

// Used when seeding the demonstration catalog.
export const demoMerchandising: Record<string, Merchandising> = {
  forma: {
    homeOrder: 1,
    homeStory:
      "A pool of light for the book on your nightstand or the keys on your console.",
    rooms: {
      reading: {
        caption:
          "Set Forma on the side table within easy reach. Check the shade height from your seat.",
        x: 69,
        y: 55,
        size: 25,
      },
    },
  },
  still: {
    homeOrder: 2,
    homeStory:
      "An arc that reaches over your reading chair and leaves the side table free.",
    rooms: {
      reading: {
        caption:
          "Place Still beside the chair so the shade reaches over the page without taking up table space.",
        x: 70,
        y: 88,
        size: 61,
      },
    },
  },
  halo: {
    homeOrder: 3,
    homeStory:
      "Layers of soft light over a dining table, where a quick meal can turn into an evening.",
    rooms: {
      dining: {
        caption:
          "Center Halo over the tabletop. Check the drop against the ceiling height and the seated sightline.",
        x: 50,
        y: 48,
        size: 44,
      },
    },
  },
  trace: {
    homeOrder: 4,
    homeStory:
      "A wall light for the hallway or beside the bed, where surface space is limited.",
    rooms: {
      hallway: {
        caption:
          "Place Trace above the console. Check how far the globe projects and leave clearance for doors.",
        x: 49,
        y: 50,
        size: 28,
      },
    },
  },
  axis: {
    homeOrder: 5,
    homeStory:
      "A slim upright that gives a quiet corner or a bare wall a wash of light.",
    rooms: {
      hallway: {
        caption:
          "Set Axis beside the console if there’s floor space, and use the wall behind it for a wash of light.",
        x: 74,
        y: 90,
        size: 60,
      },
    },
  },
};
