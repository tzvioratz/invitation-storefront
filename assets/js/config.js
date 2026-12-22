// Replace with the published CSV URLs for each tab. Do not publish the private Orders sheet.
export const CONFIG = {
  sheets: {
    invitations: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=0&single=true&output=csv",
    options: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=581693828&single=true&output=csv",
    addonsCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=2130947124&single=true&output=csv",
addonDesignsCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=1452825439&single=true&output=csv"
  },
  backendUrl: "https://script.google.com/macros/s/AKfycbzy7cewMuYTAjsxLIhBpJc9rOcbDPM10JlAWML5eCt59cEMVyeuam_vFysliF5mnZfr/exec",
  // The site's address, used for RSVP links and QR codes. Once cards are printed, don't change it.
  siteUrl: "https://simchatations.com",
  // Published CSV of the RsvpPublic tab (see backend). Leave "" until it's published; the backend is used instead.
  rsvpEventsCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=1319181587&single=true&output=csv",
  // Published CSV of the RsvpQuestions tab (questions every RSVP page asks). Optional, like the above.
  rsvpQuestionsCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDzdqgLF9rKHuxMvYk_CUTq-Z3mvgoUfYOFUCHtceVa5WSOlu3leM4SuiL9C7wxj5iUqlWO4gUIdig/pub?gid=827315568&single=true&output=csv",
  currency: "USD",
  sampleMode: false
};
