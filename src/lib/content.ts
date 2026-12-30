import type { RoomSample } from "./room-samples";

export const articles = [
  {
    slug: "layers-of-light",
    title: "A room in three layers",
    description: "How ambient, task and accent lighting work together.",
    image: "/images/room.webp",
    body: [
      "Start with the light you need to move through a room. A soft wash on a wall can provide that base without drawing attention to the fixture.",
      "Next, place a tighter pool of light where you read, work or eat. A table lamp next to a chair often works better for reading than a brighter light across the room.",
      "Finish with an accent. Pick one surface or object to bring forward and leave a little shadow around it. The contrast is what gives the room depth.",
    ],
  },
  {
    slug: "after-daylight",
    title: "After daylight",
    description: "Creating a gentler transition from daylight to evening.",
    image: "/images/hero.webp",
    body: [
      "Look at the room at the hour you use it most. After sunset, surfaces near a lamp become especially important. Linen diffuses the light while wood and clay soften reflections.",
      "Try light at seated eye level. A low shade can keep the bulb out of view and light the surfaces around it. Use a dimmer to fine-tune the effect.",
    ],
  },
  {
    slug: "materials-in-light",
    title: "Materials in light",
    description: "What linen, opal glass and bronze bring to a fixture.",
    image: "/images/detail.webp",
    body: [
      "Linen gives light a visible texture. Its weave can make a shade feel warm even in daylight.",
      "Opal glass spreads the light over the surface of the shade. Bronze and ceramic set it off with a softer reflection and a more grounded silhouette.",
    ],
  },
];

export type LightingGuide = {
  slug: string;
  title: string;
  description: string;
  sample: RoomSample;
  steps: { title: string; text: string }[];
};

export const lightingGuides: LightingGuide[] = [
  {
    slug: "lighting-a-reading-corner",
    title: "How to light a reading corner",
    description:
      "Place the lamp so the page is easy to see, the bulb stays out of your sightline, and the rest of the room still feels comfortable.",
    sample: "reading",
    steps: [
      {
        title: "Start from the seat",
        text: "Sit where you normally read and hold the book as you would in the evening. Try a table lamp on the side closest to the page. If the chair has no side table, position a floor lamp beside or slightly behind it so the light reaches the page without taking up surface space.",
      },
      {
        title: "Check for glare and shadows",
        text: "Look ahead and then down at the page. Move the shade until the bulb stays out of your direct view and your head doesn’t cast a shadow over the text. If glossy paper catches a reflection, move the lamp a little to one side and check again from your seat.",
      },
      {
        title: "Leave some light in the room",
        text: "With the reading lamp on, leave a softer source in the background so the page feels comfortable against the rest of the room. Try the setup after dark, and check that the switch is within reach and the cord stays clear of the walkway.",
      },
    ],
  },
  {
    slug: "lighting-a-dining-table",
    title: "How to light a dining table",
    description:
      "Use the table to choose a pendant position, then check the view across it before deciding on the drop.",
    sample: "dining",
    steps: [
      {
        title: "Plan from the tabletop",
        text: "Start with the table in its usual position and use its center as your reference. On an extending table, check how that center shifts when the leaves are out. Think about where people sit, as well as where the light lands on the empty table.",
      },
      {
        title: "Test the seated sightline",
        text: "Sit at opposite ends and along both sides. Use the fixture’s published size and suspension range to visualize how much room it takes up above eye level. Leave a clear view across the table and room to lift serving dishes.",
      },
      {
        title: "Try it at dinner time",
        text: "Check the tabletop after dark, with the surrounding room lit as you usually leave it. A softer lamp on a sideboard can make the edges of the room feel less stark. If you plan to dim the pendant, check that the fixture and controls are compatible.",
      },
    ],
  },
  {
    slug: "lighting-a-hallway",
    title: "How to light a hallway",
    description:
      "Follow the route through the hallway and find room for a wall light or an upright lamp where it won’t crowd the passage.",
    sample: "hallway",
    steps: [
      {
        title: "Walk the route after dark",
        text: "Start at the entrance and walk toward the rooms you use most. Notice where the route is hard to read, such as a turn or the area near the console. Use those spots to decide where a lamp could help you see the way through.",
      },
      {
        title: "Check clearance before choosing a fixture",
        text: "Mark the wall light’s projection on the wall using its published dimensions, then open nearby doors and walk past with a bag or coat on. If there’s space for an upright lamp, mark its footprint on the floor and check that its cord can stay out of the walking line.",
      },
      {
        title: "Look at the wall from both ends",
        text: "Check the proposed position looking in both directions along the hallway. A low-glare wall light or a lamp aimed toward the wall can make the passage feel welcoming. Keep enough light to see the floor and any changes in level as you walk through.",
      },
    ],
  },
];
