// wording-presets.js - ready-made wordings customers can pick for a block of lines.
// Edit this file to add or change wordings. Nothing else needs touching.
//
// Each group:
//   id          unique name for the group (any text; don't change it once customers use it)
//   title       heading the customer sees
//   invitations optional: which invitation ids it's for, e.g. ["test-invite"]. Leave out for all.
//   fields      the template lines this block replaces, TOP TO BOTTOM. The group only shows
//               on cards that have every one of these lines.
//   values      words the customer typed that carry over between wordings, usually names.
//               { kallah_parents: "eng_kallah_parents" } means {kallah_parents} in a line below
//               = whatever the customer has in the eng_kallah_parents line.
//   options     the wordings. Each line goes into the block's lines in order, and takes the
//               look (font, size, color) of the template line in that spot. More lines than
//               the block has: lines are added below it. Fewer: the leftover lines are hidden.

export const WORDING_PRESETS = [
  {
    id: "en-opening",
    title: "Opening wording",
    fields: [
      "eng_gratitude_line",
      "eng_kallah_parents",
      "eng_chosson_parents",
      "eng_invitation_line1",
      "eng_invitation_line2",
    ],
    values: {
      kallah_parents: "eng_kallah_parents",
      chosson_parents: "eng_chosson_parents",
    },
    options: [
      {
        name: "Parents request",
        lines: [
          "{kallah_parents}",
          "{chosson_parents}",
          "request the honor of your presence",
          "at the marriage of their children",
        ],
      },
      {
        name: "With gratitude",
        lines: [
          "With gratitude to Hashem",
          "{kallah_parents}",
          "{chosson_parents}",
          "would be honored by your presence",
          "at the marriage of their children",
        ],
      },
      {
        name: "We invite you",
        lines: [
          "With gratitude to Hashem Yisborach",
          "we are honoured to invite you",
          "to join us as we celebrate",
          "the marriage of our children",
        ],
      },
    ],
  },
];