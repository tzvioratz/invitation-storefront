// wording-presets.js - ready-made wordings customers can pick for a block of lines.
// Edit this file to add or change wordings. Nothing else needs touching.
//
// Each group:
//   id          unique name for the group (any text; don't change it once customers use it)
//   title       heading the customer sees
//   invitations optional: which invitation ids it's for, e.g. ["test-invite"]. Leave out for all.
//   fields      the template lines this block replaces (any order; they're sorted by position
//               on the card). The group only shows on cards that have every one of these lines.
//   values      words the customer typed that carry over between wordings, usually names.
//               { kallah_parents: "eng_kallah_parents" } means {kallah_parents} in a line below
//               = whatever the customer has in the eng_kallah_parents line.
//   options     the wordings. Each line goes into the block's lines in order, and takes the
//               look (font, size, color) of the template line in that spot. More lines than
//               the block has: lines are added below it. Fewer: the leftover lines are hidden.

export const WORDING_PRESETS = [

  // ───────────────────────── English ─────────────────────────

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

  // ───────────────────────── Hebrew ─────────────────────────

  {
    id: "he-opening",
    title: "Hebrew opening",
    fields: [
      "heb_opening_blessing",
      "heb_opening_verse",
      "heb_gratitude_line",
      "heb_invitation_line1",
      "heb_invitation_line2",
    ],
    options: [
      {
        name: "Od Yishama",
        lines: [
          "בעזרת ה׳ יתברך",
          "עוד ישמע בערי יהודה ובחוצות ירושלים",
          "קול ששון ◆ קול שמחה ◆ קול חתן ◆ וקול כלה",
          "בשבח והודאה להשי״ת ובלב מלא שמחה",
          "מתכבדים אנו להזמין את קרובינו וידידינו",
          "להשתתף בשמחת כלולות בנינו היקרים",
        ],
      },
      {
        name: "Na'aleh es Yerushalayim",
        lines: [
          "בעזרת ה׳ יתברך",
          "נעלה את ירושלים על ראש שמחתנו",
          "קול ששון וקול שמחה קול חתן וקול כלה",
          "בשבח והודאה להשי״ת ובלב מלא שמחה",
          "מתכבדים אנו להזמין את קרובינו וידידינו",
          "להשתתף בשמחת כלולות בנינו היקרים",
        ],
      },
      {
        name: "Shehecheyanu",
        lines: [
          "בעזהשי״ת נעלה את ירושלים על ראש שמחתנו",
          "ברוב שבח והודאה להשי״ת ובלב מלא שמחה",
          "שהחיינו וקימנו והגיענו לזמן הזה",
          "מתכבדים אנו להזמין את קרובינו וידידינו",
          "להשתתף בשמחת כלולות בנינו היקרים",
        ],
      },
    ],
  },

  {
    id: "he-grandparents",
    title: "Grandparents line",
    fields: ["heb_grandparents_heading"],
    options: [
      { name: "Tiferes Banim", lines: ["תפארת בנים אבותם"] },
      { name: "Ateres Zekeinim", lines: ["עטרת זקנים בני בנים ותפארת בנים אבותם"] },
      { name: "Gam Anu", lines: ["גם אנו מצטרפים להשתתף בשמחת נשואי נכדינו היקרים"] },
    ],
  },

  {
    id: "he-chosson-title",
    title: "Chosson's title",
    fields: ["heb_chosson_title"],
    options: [
      { name: "Bochur & Chosson", lines: ["הבחור החתן"] },
      { name: "Chosson", lines: ["החתן"] },
      { name: "Bochur, Chosson & Mufla", lines: ["הבחור החתן המופלג"] },
    ],
  },

  {
    id: "he-kallah-title",
    title: "Kallah's title",
    fields: ["heb_kallah_title"],
    options: [
      { name: "Kallah", lines: ["הכלה"] },
      { name: "Kallah & Besulah", lines: ["הכלה הבתולה"] },
      { name: "Kallah, Besulah & Mehulalah", lines: ["הכלה הבתולה המהוללה"] },
    ],
  },
];