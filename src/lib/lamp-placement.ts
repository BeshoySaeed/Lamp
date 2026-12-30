export const lampPlacement: Partial<
  Record<string, { suggestedUse: string; measure: string }>
> = {
  table: {
    suggestedUse: "Bedside tables, consoles or beside a reading chair",
    measure:
      "Measure the surface where the lamp will sit. Allow space around the base and check the shade height from your usual seat or bedside.",
  },
  floor: {
    suggestedUse: "Next to a sofa or reading chair",
    measure:
      "Check both the base footprint and the reach of the shade. Leave enough clearance for people to pass and for nearby chairs or doors to move.",
  },
  pendant: {
    suggestedUse: "Above a dining table",
    measure:
      "Measure from the ceiling to the surface below. Check the shade diameter, canopy, and the suspension drop your room needs.",
  },
  wall: {
    suggestedUse: "Along a hallway or beside a bed",
    measure:
      "Check the mounting position, backplate area, and projection from the wall, especially beside doors or along a passage.",
  },
  architectural: {
    suggestedUse: "In a corner or near a wall you want to light",
    measure:
      "Check the full height and base footprint. Allow space between the lamp and the wall or surface you want to light.",
  },
};
