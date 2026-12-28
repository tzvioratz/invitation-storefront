// font-picker.js  (only dependency: ensureGoogleFont)
import { ensureGoogleFont } from "./template-renderer.js";

/**
 * Local fonts. Extra fields drive the picker's filters:
 *   category: any string, e.g. "sans", "serif", "display" — each one used here
 *             becomes a filter chip (label it in CATEGORY_LABELS if you like)
 *   langs:    language codes the font covers, e.g. ["he"]
 * Weights: name each weight "<Family> <Weight>" ("Heebo Light", "Heebo Bold");
 * a name with no weight word is Regular. Or set family/weight on the entry.
 * A font with no category/langs still appears, but only while no filter is on.
 */
export const LOCAL_FONTS = [
  // { name: "My Font", file: "../assets/fonts/my-font.woff2", category: "sans", langs: ["he"] },
 { name: "Alef Bold",                                     file: "../assets/fonts/Alef-Bold.woff2",                             category: "sans",        langs: ["he"] },
  { name: "Alef",                                          file: "../assets/fonts/Alef-Regular.woff2",                          category: "sans",        langs: ["he"] },
 
  { name: "Assistant Extra Light",                         file: "../assets/fonts/Assistant-ExtraLight.woff2",                  category: "sans",        langs: ["he"] },
  { name: "Assistant Light",                               file: "../assets/fonts/Assistant-Light.woff2",                       category: "sans",        langs: ["he"] },
  { name: "Assistant",                                     file: "../assets/fonts/Assistant-Regular.woff2",                     category: "sans",        langs: ["he"] },
  { name: "Assistant Medium",                              file: "../assets/fonts/Assistant-Medium.woff2",                      category: "sans",        langs: ["he"] },
  { name: "Assistant Semi Bold",                           file: "../assets/fonts/Assistant-SemiBold.woff2",                    category: "sans",        langs: ["he"] },
  { name: "Assistant Bold",                                file: "../assets/fonts/Assistant-Bold.woff2",                        category: "sans",        langs: ["he"] },
  { name: "Assistant Extra Bold",                          file: "../assets/fonts/Assistant-ExtraBold.woff2",                   category: "sans",        langs: ["he"] },
 
  { name: "Fredoka Light",                                 file: "../assets/fonts/Fredoka-Light.woff2",                         category: "sans",        langs: ["he"] },
  { name: "Fredoka",                                       file: "../assets/fonts/Fredoka-Regular.woff2",                       category: "sans",        langs: ["he"] },
  { name: "Fredoka Medium",                                file: "../assets/fonts/Fredoka-Medium.woff2",                        category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Bold",                             file: "../assets/fonts/Fredoka-SemiBold.woff2",                      category: "sans",        langs: ["he"] },
  { name: "Fredoka Bold",                                  file: "../assets/fonts/Fredoka-Bold.woff2",                          category: "sans",        langs: ["he"] },
  { name: "Fredoka Condensed Light",                       file: "../assets/fonts/Fredoka_Condensed-Light.woff2",               category: "sans",        langs: ["he"] },
  { name: "Fredoka Condensed",                             file: "../assets/fonts/Fredoka_Condensed-Regular.woff2",             category: "sans",        langs: ["he"] },
  { name: "Fredoka Condensed Medium",                      file: "../assets/fonts/Fredoka_Condensed-Medium.woff2",              category: "sans",        langs: ["he"] },
  { name: "Fredoka Condensed Semi Bold",                   file: "../assets/fonts/Fredoka_Condensed-SemiBold.woff2",            category: "sans",        langs: ["he"] },
  { name: "Fredoka Condensed Bold",                        file: "../assets/fonts/Fredoka_Condensed-Bold.woff2",                category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Condensed Light",                  file: "../assets/fonts/Fredoka_SemiCondensed-Light.woff2",           category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Condensed",                        file: "../assets/fonts/Fredoka_SemiCondensed-Regular.woff2",         category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Condensed Medium",                 file: "../assets/fonts/Fredoka_SemiCondensed-Medium.woff2",          category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Condensed Semi Bold",              file: "../assets/fonts/Fredoka_SemiCondensed-SemiBold.woff2",        category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Condensed Bold",                   file: "../assets/fonts/Fredoka_SemiCondensed-Bold.woff2",            category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Expanded Light",                   file: "../assets/fonts/Fredoka_SemiExpanded-Light.woff2",            category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Expanded",                         file: "../assets/fonts/Fredoka_SemiExpanded-Regular.woff2",          category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Expanded Medium",                  file: "../assets/fonts/Fredoka_SemiExpanded-Medium.woff2",           category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Expanded Semi Bold",               file: "../assets/fonts/Fredoka_SemiExpanded-SemiBold.woff2",         category: "sans",        langs: ["he"] },
  { name: "Fredoka Semi Expanded Bold",                    file: "../assets/fonts/Fredoka_SemiExpanded-Bold.woff2",             category: "sans",        langs: ["he"] },
  { name: "Fredoka Expanded Light",                        file: "../assets/fonts/Fredoka_Expanded-Light.woff2",                category: "sans",        langs: ["he"] },
  { name: "Fredoka Expanded",                              file: "../assets/fonts/Fredoka_Expanded-Regular.woff2",              category: "sans",        langs: ["he"] },
  { name: "Fredoka Expanded Medium",                       file: "../assets/fonts/Fredoka_Expanded-Medium.woff2",               category: "sans",        langs: ["he"] },
     { name: "Fredoka Expanded Semi Bold",                    file: "../assets/fonts/Fredoka_Expanded-SemiBold.woff2",             category: "sans",        langs: ["he"] },
  { name: "Fredoka Expanded Bold",                         file: "../assets/fonts/Fredoka_Expanded-Bold.woff2",                 category: "sans",        langs: ["he"] },
 
  { name: "Heebo Thin",                                    file: "../assets/fonts/Heebo-Thin.woff2",                            category: "sans",        langs: ["he"] },
  { name: "Heebo Extra Light",                             file: "../assets/fonts/Heebo-ExtraLight.woff2",                      category: "sans",        langs: ["he"] },
  { name: "Heebo Light",                                   file: "../assets/fonts/Heebo-Light.woff2",                           category: "sans",        langs: ["he"] },
  { name: "Heebo",                                         file: "../assets/fonts/Heebo-Regular.woff2",                         category: "sans",        langs: ["he"] },
  { name: "Heebo Medium",                                  file: "../assets/fonts/Heebo-Medium.woff2",                          category: "sans",        langs: ["he"] },
  { name: "Heebo Semi Bold",                               file: "../assets/fonts/Heebo-SemiBold.woff2",                        category: "sans",        langs: ["he"] },
  { name: "Heebo Bold",                                    file: "../assets/fonts/Heebo-Bold.woff2",                            category: "sans",        langs: ["he"] },
  { name: "Heebo Extra Bold",                              file: "../assets/fonts/Heebo-ExtraBold.woff2",                       category: "sans",        langs: ["he"] },
  { name: "Heebo Black",                                   file: "../assets/fonts/Heebo-Black.woff2",                           category: "sans",        langs: ["he"] },
 
  { name: "IBM Plex Sans Hebrew Thin",                     file: "../assets/fonts/IBMPlexSansHebrew-Thin.woff2",                category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew Extra Light",              file: "../assets/fonts/IBMPlexSansHebrew-ExtraLight.woff2",          category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew Light",                    file: "../assets/fonts/IBMPlexSansHebrew-Light.woff2",               category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew",                          file: "../assets/fonts/IBMPlexSansHebrew-Regular.woff2",             category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew Medium",                   file: "../assets/fonts/IBMPlexSansHebrew-Medium.woff2",              category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew Semi Bold",                file: "../assets/fonts/IBMPlexSansHebrew-SemiBold.woff2",            category: "sans",        langs: ["he"] },
  { name: "IBM Plex Sans Hebrew Bold",                     file: "../assets/fonts/IBMPlexSansHebrew-Bold.woff2",                category: "sans",        langs: ["he"] },
 
  { name: "Noto Sans Hebrew Thin",                         file: "../assets/fonts/NotoSansHebrew-Thin.woff2",                   category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Light",                  file: "../assets/fonts/NotoSansHebrew-ExtraLight.woff2",             category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Light",                        file: "../assets/fonts/NotoSansHebrew-Light.woff2",                  category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew",                              file: "../assets/fonts/NotoSansHebrew-Regular.woff2",                category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Medium",                       file: "../assets/fonts/NotoSansHebrew-Medium.woff2",                 category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Bold",                    file: "../assets/fonts/NotoSansHebrew-SemiBold.woff2",               category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Bold",                         file: "../assets/fonts/NotoSansHebrew-Bold.woff2",                   category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Bold",                   file: "../assets/fonts/NotoSansHebrew-ExtraBold.woff2",              category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Black",                        file: "../assets/fonts/NotoSansHebrew-Black.woff2",                  category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Thin",          file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Thin.woff2",     category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Extra Light",   file: "../assets/fonts/NotoSansHebrew_SemiCondensed-ExtraLight.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Light",         file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Light.woff2",    category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed",               file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Regular.woff2",  category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Medium",        file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Medium.woff2",   category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Semi Bold",     file: "../assets/fonts/NotoSansHebrew_SemiCondensed-SemiBold.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Bold",          file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Bold.woff2",     category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Extra Bold",    file: "../assets/fonts/NotoSansHebrew_SemiCondensed-ExtraBold.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Semi Condensed Black",         file: "../assets/fonts/NotoSansHebrew_SemiCondensed-Black.woff2",    category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Thin",               file: "../assets/fonts/NotoSansHebrew_Condensed-Thin.woff2",         category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Extra Light",        file: "../assets/fonts/NotoSansHebrew_Condensed-ExtraLight.woff2",   category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Light",              file: "../assets/fonts/NotoSansHebrew_Condensed-Light.woff2",        category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed",                    file: "../assets/fonts/NotoSansHebrew_Condensed-Regular.woff2",      category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Medium",             file: "../assets/fonts/NotoSansHebrew_Condensed-Medium.woff2",       category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Semi Bold",          file: "../assets/fonts/NotoSansHebrew_Condensed-SemiBold.woff2",     category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Bold",               file: "../assets/fonts/NotoSansHebrew_Condensed-Bold.woff2",         category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Extra Bold",         file: "../assets/fonts/NotoSansHebrew_Condensed-ExtraBold.woff2",    category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Condensed Black",              file: "../assets/fonts/NotoSansHebrew_Condensed-Black.woff2",        category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Thin",         file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Thin.woff2",    category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Extra Light",  file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-ExtraLight.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Light",        file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Light.woff2",   category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed",              file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Regular.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Medium",       file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Medium.woff2",  category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Semi Bold",    file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-SemiBold.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Bold",         file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Bold.woff2",    category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Extra Bold",   file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-ExtraBold.woff2", category: "sans",        langs: ["he"] },
  { name: "Noto Sans Hebrew Extra Condensed Black",        file: "../assets/fonts/NotoSansHebrew_ExtraCondensed-Black.woff2",   category: "sans",        langs: ["he"] },
 
  { name: "Rubik Light",                                   file: "../assets/fonts/Rubik-Light.woff2",                           category: "sans",        langs: ["he"] },
  { name: "Rubik",                                         file: "../assets/fonts/Rubik-Regular.woff2",                         category: "sans",        langs: ["he"] },
  { name: "Rubik Medium",                                  file: "../assets/fonts/Rubik-Medium.woff2",                          category: "sans",        langs: ["he"] },
  { name: "Rubik Semi Bold",                               file: "../assets/fonts/Rubik-SemiBold.woff2",                        category: "sans",        langs: ["he"] },
  { name: "Rubik Bold",                                    file: "../assets/fonts/Rubik-Bold.woff2",                            category: "sans",        langs: ["he"] },
  { name: "Rubik Extra Bold",                              file: "../assets/fonts/Rubik-ExtraBold.woff2",                       category: "sans",        langs: ["he"] },
  { name: "Rubik Black",                                   file: "../assets/fonts/Rubik-Black.woff2",                           category: "sans",        langs: ["he"] },
  { name: "Rubik Light Italic",                            file: "../assets/fonts/Rubik-LightItalic.woff2",                     category: "sans",        langs: ["he"] },
  { name: "Rubik Medium Italic",                           file: "../assets/fonts/Rubik-MediumItalic.woff2",                    category: "sans",        langs: ["he"] },
  { name: "Rubik Semi Bold Italic",                        file: "../assets/fonts/Rubik-SemiBoldItalic.woff2",                  category: "sans",        langs: ["he"] },
  { name: "Rubik Bold Italic",                             file: "../assets/fonts/Rubik-BoldItalic.woff2",                      category: "sans",        langs: ["he"] },
  { name: "Rubik Extra Bold Italic",                       file: "../assets/fonts/Rubik-ExtraBoldItalic.woff2",                 category: "sans",        langs: ["he"] },
  { name: "Rubik Black Italic",                            file: "../assets/fonts/Rubik-BlackItalic.woff2",                     category: "sans",        langs: ["he"] },
  { name: "Rubik Italic",                                  file: "../assets/fonts/Rubik-Italic.woff2",                          category: "sans",        langs: ["he"] },
 
  { name: "Varela Round",                                  file: "../assets/fonts/VarelaRound-Regular.woff2",                   category: "sans",        langs: ["he"] },
 
  // ── Serif ───────────────────────────────────────────────────────
  { name: "Bona Nova Bold",                                file: "../assets/fonts/BonaNova-Bold.woff2",                         category: "serif",       langs: ["he"] },
  { name: "Bona Nova Italic",                              file: "../assets/fonts/BonaNova-Italic.woff2",                       category: "serif",       langs: ["he"] },
  { name: "Bona Nova",                                     file: "../assets/fonts/BonaNova-Regular.woff2",                      category: "serif",       langs: ["he"] },
 
  { name: "David Libre Bold",                              file: "../assets/fonts/DavidLibre-Bold.woff2",                       category: "serif",       langs: ["he"] },
  { name: "David Libre Medium",                            file: "../assets/fonts/DavidLibre-Medium.woff2",                     category: "serif",       langs: ["he"] },
  { name: "David Libre",                                   file: "../assets/fonts/DavidLibre-Regular.woff2",                    category: "serif",       langs: ["he"] },
 
  { name: "Frank Ruhl Libre Light",                        file: "../assets/fonts/FrankRuhlLibre-Light.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre",                              file: "../assets/fonts/FrankRuhlLibre-Regular.woff2",                category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre Medium",                       file: "../assets/fonts/FrankRuhlLibre-Medium.woff2",                 category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre Semi Bold",                    file: "../assets/fonts/FrankRuhlLibre-SemiBold.woff2",               category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre Bold",                         file: "../assets/fonts/FrankRuhlLibre-Bold.woff2",                   category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre Extra Bold",                   file: "../assets/fonts/FrankRuhlLibre-ExtraBold.woff2",              category: "serif",       langs: ["he"] },
  { name: "Frank Ruhl Libre Black",                        file: "../assets/fonts/FrankRuhlLibre-Black.woff2",                  category: "serif",       langs: ["he"] },
 
  { name: "Miriam Libre",                                  file: "../assets/fonts/MiriamLibre-Regular.woff2",                   category: "serif",       langs: ["he"] },
  { name: "Miriam Libre Medium",                           file: "../assets/fonts/MiriamLibre-Medium.woff2",                    category: "serif",       langs: ["he"] },
  { name: "Miriam Libre Semi Bold",                        file: "../assets/fonts/MiriamLibre-SemiBold.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Miriam Libre Bold",                             file: "../assets/fonts/MiriamLibre-Bold.woff2",                      category: "serif",       langs: ["he"] },
 
  { name: "Noto Rashi Hebrew Thin",                        file: "../assets/fonts/NotoRashiHebrew-Thin.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Extra Light",                 file: "../assets/fonts/NotoRashiHebrew-ExtraLight.woff2",            category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Light",                       file: "../assets/fonts/NotoRashiHebrew-Light.woff2",                 category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew",                             file: "../assets/fonts/NotoRashiHebrew-Regular.woff2",               category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Medium",                      file: "../assets/fonts/NotoRashiHebrew-Medium.woff2",                category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Semi Bold",                   file: "../assets/fonts/NotoRashiHebrew-SemiBold.woff2",              category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Bold",                        file: "../assets/fonts/NotoRashiHebrew-Bold.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Extra Bold",                  file: "../assets/fonts/NotoRashiHebrew-ExtraBold.woff2",             category: "serif",       langs: ["he"] },
  { name: "Noto Rashi Hebrew Black",                       file: "../assets/fonts/NotoRashiHebrew-Black.woff2",                 category: "serif",       langs: ["he"] },
 
  { name: "Noto Serif Hebrew Thin",                        file: "../assets/fonts/NotoSerifHebrew-Thin.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Light",                 file: "../assets/fonts/NotoSerifHebrew-ExtraLight.woff2",            category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Light",                       file: "../assets/fonts/NotoSerifHebrew-Light.woff2",                 category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew",                             file: "../assets/fonts/NotoSerifHebrew-Regular.woff2",               category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Medium",                      file: "../assets/fonts/NotoSerifHebrew-Medium.woff2",                category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Bold",                   file: "../assets/fonts/NotoSerifHebrew-SemiBold.woff2",              category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Bold",                        file: "../assets/fonts/NotoSerifHebrew-Bold.woff2",                  category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Bold",                  file: "../assets/fonts/NotoSerifHebrew-ExtraBold.woff2",             category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Black",                       file: "../assets/fonts/NotoSerifHebrew-Black.woff2",                 category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Thin",         file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Thin.woff2",    category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Extra Light",  file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-ExtraLight.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Light",        file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Light.woff2",   category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed",              file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Regular.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Medium",       file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Medium.woff2",  category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Semi Bold",    file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-SemiBold.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Bold",         file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Bold.woff2",    category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Extra Bold",   file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-ExtraBold.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Semi Condensed Black",        file: "../assets/fonts/NotoSerifHebrew_SemiCondensed-Black.woff2",   category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Thin",              file: "../assets/fonts/NotoSerifHebrew_Condensed-Thin.woff2",        category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Extra Light",       file: "../assets/fonts/NotoSerifHebrew_Condensed-ExtraLight.woff2",  category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Light",             file: "../assets/fonts/NotoSerifHebrew_Condensed-Light.woff2",       category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed",                   file: "../assets/fonts/NotoSerifHebrew_Condensed-Regular.woff2",     category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Medium",            file: "../assets/fonts/NotoSerifHebrew_Condensed-Medium.woff2",      category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Semi Bold",         file: "../assets/fonts/NotoSerifHebrew_Condensed-SemiBold.woff2",    category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Bold",              file: "../assets/fonts/NotoSerifHebrew_Condensed-Bold.woff2",        category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Extra Bold",        file: "../assets/fonts/NotoSerifHebrew_Condensed-ExtraBold.woff2",   category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Condensed Black",             file: "../assets/fonts/NotoSerifHebrew_Condensed-Black.woff2",       category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Thin",        file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Thin.woff2",   category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Extra Light", file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-ExtraLight.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Light",       file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Light.woff2",  category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed",             file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Regular.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Medium",      file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Medium.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Semi Bold",   file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-SemiBold.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Bold",        file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Bold.woff2",   category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Extra Bold",  file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-ExtraBold.woff2", category: "serif",       langs: ["he"] },
  { name: "Noto Serif Hebrew Extra Condensed Black",       file: "../assets/fonts/NotoSerifHebrew_ExtraCondensed-Black.woff2",  category: "serif",       langs: ["he"] },
 
  // ── Display ─────────────────────────────────────────────────────
  { name: "Bellefair",                                     file: "../assets/fonts/Bellefair-Regular.woff2",                     category: "display",     langs: ["he"] },
 
  { name: "Karantina Light",                               file: "../assets/fonts/Karantina-Light.woff2",                       category: "display",     langs: ["he"] },
  { name: "Karantina",                                     file: "../assets/fonts/Karantina-Regular.woff2",                     category: "display",     langs: ["he"] },
  { name: "Karantina Bold",                                file: "../assets/fonts/Karantina-Bold.woff2",                        category: "display",     langs: ["he"] },
 
  { name: "Rubik Bubbles",                                 file: "../assets/fonts/RubikBubbles-Regular.woff2",                  category: "display",     langs: ["he"] },
      { name: "Rubik Dirt",                                    file: "../assets/fonts/RubikDirt-Regular.woff2",                     category: "display",     langs: ["he"] },
 
  { name: "Rubik Glitch",                                  file: "../assets/fonts/RubikGlitch-Regular.woff2",                   category: "display",     langs: ["he"] },
 
  { name: "Rubik Wet Paint",                               file: "../assets/fonts/RubikWetPaint-Regular.woff2",                 category: "display",     langs: ["he"] },
 
  { name: "Secular One",                                   file: "../assets/fonts/SecularOne-Regular.woff2",                    category: "display",     langs: ["he"] },
 
  { name: "Suez One",                                      file: "../assets/fonts/SuezOne-Regular.woff2",                       category: "display",     langs: ["he"] },
 
  // ── Handwriting ─────────────────────────────────────────────────
  { name: "Amatic SC Bold",                                file: "../assets/fonts/AmaticSC-Bold.woff2",                         category: "handwriting", langs: ["he"] },
  { name: "Amatic SC",                                     file: "../assets/fonts/AmaticSC-Regular.woff2",                      category: "handwriting", langs: ["he"] },
 
  { name: "Playpen Sans Hebrew Thin",                      file: "../assets/fonts/PlaypenSansHebrew-Thin.woff2",                category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Extra Light",               file: "../assets/fonts/PlaypenSansHebrew-ExtraLight.woff2",          category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Light",                     file: "../assets/fonts/PlaypenSansHebrew-Light.woff2",               category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew",                           file: "../assets/fonts/PlaypenSansHebrew-Regular.woff2",             category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Medium",                    file: "../assets/fonts/PlaypenSansHebrew-Medium.woff2",              category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Semi Bold",                 file: "../assets/fonts/PlaypenSansHebrew-SemiBold.woff2",            category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Bold",                      file: "../assets/fonts/PlaypenSansHebrew-Bold.woff2",                category: "handwriting", langs: ["he"] },
  { name: "Playpen Sans Hebrew Extra Bold",                file: "../assets/fonts/PlaypenSansHebrew-ExtraBold.woff2",           category: "handwriting", langs: ["he"] },
 
  { name: "Solitreo",                                      file: "../assets/fonts/Solitreo-Regular.woff2",                      category: "handwriting", langs: ["he"] },
 
  // ── Mono ────────────────────────────────────────────────────────
  { name: "Cousine Bold",                                  file: "../assets/fonts/Cousine-Bold.woff2",                          category: "mono",        langs: ["he"] },
  { name: "Cousine Bold Italic",                           file: "../assets/fonts/Cousine-BoldItalic.woff2",                    category: "mono",        langs: ["he"] },
  { name: "Cousine Italic",                                file: "../assets/fonts/Cousine-Italic.woff2",                        category: "mono",        langs: ["he"] },
  { name: "Cousine",                                       file: "../assets/fonts/Cousine-Regular.woff2",                       category: "mono",        langs: ["he"] },
  
  { name: "Alex Brush Regular",                          file: "../assets/fonts/AlexBrush-Regular.woff2",                   category: "script",      langs: ["en"] },
{ name: "Allison Regular",                             file: "../assets/fonts/Allison-Regular.woff2",                     category: "script",      langs: ["en"] },
{ name: "Allura Regular",                              file: "../assets/fonts/Allura-Regular.woff2",                      category: "script",      langs: ["en"] },
{ name: "Architects Daughter Regular",                 file: "../assets/fonts/ArchitectsDaughter-Regular.woff2",          category: "handwriting", langs: ["en"] },
{ name: "Arimo Bold",                                  file: "../assets/fonts/Arimo-Bold.woff2",                          category: "sans",        langs: ["en"] },
{ name: "Arimo Bold Italic",                           file: "../assets/fonts/Arimo-BoldItalic.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Arimo Italic Variable",                       file: "../assets/fonts/Arimo-Italic-VariableFont_wght.woff2",      category: "sans",        langs: ["en"] },
{ name: "Arimo Italic",                                file: "../assets/fonts/Arimo-Italic.woff2",                        category: "sans",        langs: ["en"] },
{ name: "Arimo Medium",                                file: "../assets/fonts/Arimo-Medium.woff2",                        category: "sans",        langs: ["en"] },
{ name: "Arimo Medium Italic",                         file: "../assets/fonts/Arimo-MediumItalic.woff2",                  category: "sans",        langs: ["en"] },
{ name: "Arimo Regular",                               file: "../assets/fonts/Arimo-Regular.woff2",                       category: "sans",        langs: ["en"] },
{ name: "Arimo SemiBold",                              file: "../assets/fonts/Arimo-SemiBold.woff2",                      category: "sans",        langs: ["en"] },
{ name: "Arimo SemiBold Italic",                       file: "../assets/fonts/Arimo-SemiBoldItalic.woff2",                category: "sans",        langs: ["en"] },
{ name: "Arimo Variable",                              file: "../assets/fonts/Arimo-VariableFont_wght.woff2",             category: "sans",        langs: ["en"] },
{ name: "Arizonia Regular",                            file: "../assets/fonts/Arizonia-Regular.woff2",                    category: "script",      langs: ["en"] },
{ name: "Baskervville SC Bold",                        file: "../assets/fonts/BaskervvilleSC-Bold.woff2",                 category: "serif",       langs: ["en"] },
{ name: "Baskervville SC Medium",                      file: "../assets/fonts/BaskervvilleSC-Medium.woff2",               category: "serif",       langs: ["en"] },
{ name: "Baskervville SC Regular",                     file: "../assets/fonts/BaskervvilleSC-Regular.woff2",              category: "serif",       langs: ["en"] },
{ name: "Baskervville SC SemiBold",                    file: "../assets/fonts/BaskervvilleSC-SemiBold.woff2",             category: "serif",       langs: ["en"] },
{ name: "Baskervville SC Variable",                    file: "../assets/fonts/BaskervvilleSC-VariableFont_wght.woff2",    category: "serif",       langs: ["en"] },
{ name: "Beau Rivage Regular",                         file: "../assets/fonts/BeauRivage-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Bilbo Regular",                               file: "../assets/fonts/Bilbo-Regular.woff2",                       category: "script",      langs: ["en"] },
{ name: "Carattere Regular",                           file: "../assets/fonts/Carattere-Regular.woff2",                   category: "script",      langs: ["en"] },
{ name: "Caveat Bold",                                 file: "../assets/fonts/Caveat-Bold.woff2",                         category: "handwriting", langs: ["en"] },
{ name: "Caveat Medium",                               file: "../assets/fonts/Caveat-Medium.woff2",                       category: "handwriting", langs: ["en"] },
{ name: "Caveat Regular",                              file: "../assets/fonts/Caveat-Regular.woff2",                      category: "handwriting", langs: ["en"] },
{ name: "Caveat SemiBold",                             file: "../assets/fonts/Caveat-SemiBold.woff2",                     category: "handwriting", langs: ["en"] },
{ name: "Caveat Variable",                             file: "../assets/fonts/Caveat-VariableFont_wght.woff2",            category: "handwriting", langs: ["en"] },
{ name: "Cinzel Black",                                file: "../assets/fonts/Cinzel-Black.woff2",                        category: "serif",       langs: ["en"] },
{ name: "Cinzel Bold",                                 file: "../assets/fonts/Cinzel-Bold.woff2",                         category: "serif",       langs: ["en"] },
{ name: "Cinzel ExtraBold",                            file: "../assets/fonts/Cinzel-ExtraBold.woff2",                    category: "serif",       langs: ["en"] },
{ name: "Cinzel Medium",                               file: "../assets/fonts/Cinzel-Medium.woff2",                       category: "serif",       langs: ["en"] },
{ name: "Cinzel Regular",                              file: "../assets/fonts/Cinzel-Regular.woff2",                      category: "serif",       langs: ["en"] },
{ name: "Cinzel SemiBold",                             file: "../assets/fonts/Cinzel-SemiBold.woff2",                     category: "serif",       langs: ["en"] },
{ name: "Cinzel Variable",                             file: "../assets/fonts/Cinzel-VariableFont_wght.woff2",            category: "serif",       langs: ["en"] },
{ name: "Corinthia Bold",                              file: "../assets/fonts/Corinthia-Bold.woff2",                      category: "script",      langs: ["en"] },
{ name: "Corinthia Regular",                           file: "../assets/fonts/Corinthia-Regular.woff2",                   category: "script",      langs: ["en"] },
{ name: "Cormorant Garamond Bold",                     file: "../assets/fonts/CormorantGaramond-Bold.woff2",              category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Bold Italic",              file: "../assets/fonts/CormorantGaramond-BoldItalic.woff2",        category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Italic Variable",          file: "../assets/fonts/CormorantGaramond-Italic-VariableFont_wght.woff2", category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Italic",                   file: "../assets/fonts/CormorantGaramond-Italic.woff2",            category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Light",                    file: "../assets/fonts/CormorantGaramond-Light.woff2",             category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Light Italic",             file: "../assets/fonts/CormorantGaramond-LightItalic.woff2",       category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Medium",                   file: "../assets/fonts/CormorantGaramond-Medium.woff2",            category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Medium Italic",            file: "../assets/fonts/CormorantGaramond-MediumItalic.woff2",      category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Regular",                  file: "../assets/fonts/CormorantGaramond-Regular.woff2",           category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond SemiBold",                 file: "../assets/fonts/CormorantGaramond-SemiBold.woff2",          category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond SemiBold Italic",          file: "../assets/fonts/CormorantGaramond-SemiBoldItalic.woff2",    category: "serif",       langs: ["en"] },
{ name: "Cormorant Garamond Variable",                 file: "../assets/fonts/CormorantGaramond-VariableFont_wght.woff2", category: "serif",       langs: ["en"] },
{ name: "Cormorant SC Bold",                           file: "../assets/fonts/CormorantSC-Bold.woff2",                    category: "serif",       langs: ["en"] },
{ name: "Cormorant SC Light",                          file: "../assets/fonts/CormorantSC-Light.woff2",                   category: "serif",       langs: ["en"] },
{ name: "Cormorant SC Medium",                         file: "../assets/fonts/CormorantSC-Medium.woff2",                  category: "serif",       langs: ["en"] },
{ name: "Cormorant SC Regular",                        file: "../assets/fonts/CormorantSC-Regular.woff2",                 category: "serif",       langs: ["en"] },
{ name: "Cormorant SC SemiBold",                       file: "../assets/fonts/CormorantSC-SemiBold.woff2",                category: "serif",       langs: ["en"] },
{ name: "Damion Regular",                              file: "../assets/fonts/Damion-Regular.woff2",                      category: "script",      langs: ["en"] },
{ name: "Ephesis Regular",                             file: "../assets/fonts/Ephesis-Regular.woff2",                     category: "script",      langs: ["en"] },
{ name: "Felipa Regular",                              file: "../assets/fonts/Felipa-Regular.woff2",                      category: "script",      langs: ["en"] },
{ name: "Fondamento Italic",                           file: "../assets/fonts/Fondamento-Italic.woff2",                   category: "serif",       langs: ["en"] },
{ name: "Fondamento Regular",                          file: "../assets/fonts/Fondamento-Regular.woff2",                  category: "serif",       langs: ["en"] },
{ name: "Gochi Hand Regular",                          file: "../assets/fonts/GochiHand-Regular.woff2",                   category: "handwriting", langs: ["en"] },
{ name: "Great Vibes Regular",                         file: "../assets/fonts/GreatVibes-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Handlee Regular",                             file: "../assets/fonts/Handlee-Regular.woff2",                     category: "handwriting", langs: ["en"] },
{ name: "Herr Von Muellerhoff Regular",                file: "../assets/fonts/HerrVonMuellerhoff-Regular.woff2",          category: "script",      langs: ["en"] },
{ name: "IM Fell English Italic",                      file: "../assets/fonts/IMFellEnglish-Italic.woff2",                category: "serif",       langs: ["en"] },
{ name: "IM Fell English Regular",                     file: "../assets/fonts/IMFellEnglish-Regular.woff2",               category: "serif",       langs: ["en"] },
{ name: "Imperial Script Regular",                     file: "../assets/fonts/ImperialScript-Regular.woff2",              category: "script",      langs: ["en"] },
{ name: "Inter Italic Variable",                       file: "../assets/fonts/Inter-Italic-VariableFont_opsz,wght.woff2", category: "sans",        langs: ["en"] },
{ name: "Inter Variable",                              file: "../assets/fonts/Inter-VariableFont_opsz,wght.woff2",        category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Black",                            file: "../assets/fonts/Inter_18pt-Black.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Black Italic",                     file: "../assets/fonts/Inter_18pt-BlackItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Bold",                             file: "../assets/fonts/Inter_18pt-Bold.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Bold Italic",                      file: "../assets/fonts/Inter_18pt-BoldItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 18pt ExtraBold",                        file: "../assets/fonts/Inter_18pt-ExtraBold.woff2",                category: "sans",        langs: ["en"] },
{ name: "Inter 18pt ExtraBold Italic",                 file: "../assets/fonts/Inter_18pt-ExtraBoldItalic.woff2",          category: "sans",        langs: ["en"] },
{ name: "Inter 18pt ExtraLight",                       file: "../assets/fonts/Inter_18pt-ExtraLight.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 18pt ExtraLight Italic",                file: "../assets/fonts/Inter_18pt-ExtraLightItalic.woff2",         category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Italic",                           file: "../assets/fonts/Inter_18pt-Italic.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Light",                            file: "../assets/fonts/Inter_18pt-Light.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Light Italic",                     file: "../assets/fonts/Inter_18pt-LightItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Medium",                           file: "../assets/fonts/Inter_18pt-Medium.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Medium Italic",                    file: "../assets/fonts/Inter_18pt-MediumItalic.woff2",             category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Regular",                          file: "../assets/fonts/Inter_18pt-Regular.woff2",                  category: "sans",        langs: ["en"] },
{ name: "Inter 18pt SemiBold",                         file: "../assets/fonts/Inter_18pt-SemiBold.woff2",                 category: "sans",        langs: ["en"] },
{ name: "Inter 18pt SemiBold Italic",                  file: "../assets/fonts/Inter_18pt-SemiBoldItalic.woff2",           category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Thin",                             file: "../assets/fonts/Inter_18pt-Thin.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 18pt Thin Italic",                      file: "../assets/fonts/Inter_18pt-ThinItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Black",                            file: "../assets/fonts/Inter_24pt-Black.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Black Italic",                     file: "../assets/fonts/Inter_24pt-BlackItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Bold",                             file: "../assets/fonts/Inter_24pt-Bold.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Bold Italic",                      file: "../assets/fonts/Inter_24pt-BoldItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 24pt ExtraBold",                        file: "../assets/fonts/Inter_24pt-ExtraBold.woff2",                category: "sans",        langs: ["en"] },
{ name: "Inter 24pt ExtraBold Italic",                 file: "../assets/fonts/Inter_24pt-ExtraBoldItalic.woff2",          category: "sans",        langs: ["en"] },
{ name: "Inter 24pt ExtraLight",                       file: "../assets/fonts/Inter_24pt-ExtraLight.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 24pt ExtraLight Italic",                file: "../assets/fonts/Inter_24pt-ExtraLightItalic.woff2",         category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Italic",                           file: "../assets/fonts/Inter_24pt-Italic.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Light",                            file: "../assets/fonts/Inter_24pt-Light.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Light Italic",                     file: "../assets/fonts/Inter_24pt-LightItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Medium",                           file: "../assets/fonts/Inter_24pt-Medium.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Medium Italic",                    file: "../assets/fonts/Inter_24pt-MediumItalic.woff2",             category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Regular",                          file: "../assets/fonts/Inter_24pt-Regular.woff2",                  category: "sans",        langs: ["en"] },
{ name: "Inter 24pt SemiBold",                         file: "../assets/fonts/Inter_24pt-SemiBold.woff2",                 category: "sans",        langs: ["en"] },
{ name: "Inter 24pt SemiBold Italic",                  file: "../assets/fonts/Inter_24pt-SemiBoldItalic.woff2",           category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Thin",                             file: "../assets/fonts/Inter_24pt-Thin.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 24pt Thin Italic",                      file: "../assets/fonts/Inter_24pt-ThinItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Black",                            file: "../assets/fonts/Inter_28pt-Black.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Black Italic",                     file: "../assets/fonts/Inter_28pt-BlackItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Bold",                             file: "../assets/fonts/Inter_28pt-Bold.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Bold Italic",                      file: "../assets/fonts/Inter_28pt-BoldItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 28pt ExtraBold",                        file: "../assets/fonts/Inter_28pt-ExtraBold.woff2",                category: "sans",        langs: ["en"] },
{ name: "Inter 28pt ExtraBold Italic",                 file: "../assets/fonts/Inter_28pt-ExtraBoldItalic.woff2",          category: "sans",        langs: ["en"] },
{ name: "Inter 28pt ExtraLight",                       file: "../assets/fonts/Inter_28pt-ExtraLight.woff2",               category: "sans",        langs: ["en"] },
{ name: "Inter 28pt ExtraLight Italic",                file: "../assets/fonts/Inter_28pt-ExtraLightItalic.woff2",         category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Italic",                           file: "../assets/fonts/Inter_28pt-Italic.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Light",                            file: "../assets/fonts/Inter_28pt-Light.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Light Italic",                     file: "../assets/fonts/Inter_28pt-LightItalic.woff2",              category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Medium",                           file: "../assets/fonts/Inter_28pt-Medium.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Medium Italic",                    file: "../assets/fonts/Inter_28pt-MediumItalic.woff2",             category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Regular",                          file: "../assets/fonts/Inter_28pt-Regular.woff2",                  category: "sans",        langs: ["en"] },
{ name: "Inter 28pt SemiBold",                         file: "../assets/fonts/Inter_28pt-SemiBold.woff2",                 category: "sans",        langs: ["en"] },
{ name: "Inter 28pt SemiBold Italic",                  file: "../assets/fonts/Inter_28pt-SemiBoldItalic.woff2",           category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Thin",                             file: "../assets/fonts/Inter_28pt-Thin.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Inter 28pt Thin Italic",                      file: "../assets/fonts/Inter_28pt-ThinItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Italianno Regular",                           file: "../assets/fonts/Italianno-Regular.woff2",                   category: "script",      langs: ["en"] },
{ name: "Jost Black",                                  file: "../assets/fonts/Jost-Black.woff2",                          category: "sans",        langs: ["en"] },
{ name: "Jost Black Italic",                           file: "../assets/fonts/Jost-BlackItalic.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Jost Bold",                                   file: "../assets/fonts/Jost-Bold.woff2",                           category: "sans",        langs: ["en"] },
{ name: "Jost Bold Italic",                            file: "../assets/fonts/Jost-BoldItalic.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Jost ExtraBold",                              file: "../assets/fonts/Jost-ExtraBold.woff2",                      category: "sans",        langs: ["en"] },
{ name: "Jost ExtraBold Italic",                       file: "../assets/fonts/Jost-ExtraBoldItalic.woff2",                category: "sans",        langs: ["en"] },
{ name: "Jost ExtraLight",                             file: "../assets/fonts/Jost-ExtraLight.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Jost ExtraLight Italic",                      file: "../assets/fonts/Jost-ExtraLightItalic.woff2",               category: "sans",        langs: ["en"] },
{ name: "Jost Italic Variable",                        file: "../assets/fonts/Jost-Italic-VariableFont_wght.woff2",       category: "sans",        langs: ["en"] },
{ name: "Jost Italic",                                 file: "../assets/fonts/Jost-Italic.woff2",                         category: "sans",        langs: ["en"] },
{ name: "Jost Light",                                  file: "../assets/fonts/Jost-Light.woff2",                          category: "sans",        langs: ["en"] },
{ name: "Jost Light Italic",                           file: "../assets/fonts/Jost-LightItalic.woff2",                    category: "sans",        langs: ["en"] },
{ name: "Jost Medium",                                 file: "../assets/fonts/Jost-Medium.woff2",                         category: "sans",        langs: ["en"] },
{ name: "Jost Medium Italic",                          file: "../assets/fonts/Jost-MediumItalic.woff2",                   category: "sans",        langs: ["en"] },
{ name: "Jost Regular",                                file: "../assets/fonts/Jost-Regular.woff2",                        category: "sans",        langs: ["en"] },
{ name: "Jost SemiBold",                               file: "../assets/fonts/Jost-SemiBold.woff2",                       category: "sans",        langs: ["en"] },
{ name: "Jost SemiBold Italic",                        file: "../assets/fonts/Jost-SemiBoldItalic.woff2",                 category: "sans",        langs: ["en"] },
{ name: "Jost Thin",                                   file: "../assets/fonts/Jost-Thin.woff2",                           category: "sans",        langs: ["en"] },
{ name: "Jost Thin Italic",                            file: "../assets/fonts/Jost-ThinItalic.woff2",                     category: "sans",        langs: ["en"] },
{ name: "Jost Variable",                               file: "../assets/fonts/Jost-VariableFont_wght.woff2",              category: "sans",        langs: ["en"] },
{ name: "Kaushan Script Regular",                      file: "../assets/fonts/KaushanScript-Regular.woff2",               category: "script",      langs: ["en"] },
{ name: "League Spartan Black",                        file: "../assets/fonts/LeagueSpartan-Black.woff2",                 category: "sans",        langs: ["en"] },
{ name: "League Spartan Bold",                         file: "../assets/fonts/LeagueSpartan-Bold.woff2",                  category: "sans",        langs: ["en"] },
{ name: "League Spartan ExtraBold",                    file: "../assets/fonts/LeagueSpartan-ExtraBold.woff2",             category: "sans",        langs: ["en"] },
{ name: "League Spartan ExtraLight",                   file: "../assets/fonts/LeagueSpartan-ExtraLight.woff2",            category: "sans",        langs: ["en"] },
{ name: "League Spartan Light",                        file: "../assets/fonts/LeagueSpartan-Light.woff2",                 category: "sans",        langs: ["en"] },
{ name: "League Spartan Medium",                       file: "../assets/fonts/LeagueSpartan-Medium.woff2",                category: "sans",        langs: ["en"] },
{ name: "League Spartan Regular",                      file: "../assets/fonts/LeagueSpartan-Regular.woff2",               category: "sans",        langs: ["en"] },
{ name: "League Spartan SemiBold",                     file: "../assets/fonts/LeagueSpartan-SemiBold.woff2",              category: "sans",        langs: ["en"] },
{ name: "League Spartan Thin",                         file: "../assets/fonts/LeagueSpartan-Thin.woff2",                  category: "sans",        langs: ["en"] },
{ name: "League Spartan Variable",                     file: "../assets/fonts/LeagueSpartan-VariableFont_wght.woff2",     category: "sans",        langs: ["en"] },
{ name: "Lobster Two Bold",                            file: "../assets/fonts/LobsterTwo-Bold.woff2",                     category: "display",     langs: ["en"] },
{ name: "Lobster Two Bold Italic",                     file: "../assets/fonts/LobsterTwo-BoldItalic.woff2",               category: "display",     langs: ["en"] },
{ name: "Lobster Two Italic",                          file: "../assets/fonts/LobsterTwo-Italic.woff2",                   category: "display",     langs: ["en"] },
{ name: "Lobster Two Regular",                         file: "../assets/fonts/LobsterTwo-Regular.woff2",                  category: "display",     langs: ["en"] },
{ name: "Luxurious Script Regular",                    file: "../assets/fonts/LuxuriousScript-Regular.woff2",             category: "script",      langs: ["en"] },
{ name: "Marcellus Regular",                           file: "../assets/fonts/Marcellus-Regular.woff2",                   category: "serif",       langs: ["en"] },
{ name: "Marcellus SC Regular",                        file: "../assets/fonts/MarcellusSC-Regular.woff2",                 category: "serif",       langs: ["en"] },
{ name: "Mea Culpa Regular",                           file: "../assets/fonts/MeaCulpa-Regular.woff2",                    category: "script",      langs: ["en"] },
{ name: "Miss Fajardose Regular",                      file: "../assets/fonts/MissFajardose-Regular.woff2",               category: "script",      langs: ["en"] },
{ name: "Monsieur La Doulaise Regular",                file: "../assets/fonts/MonsieurLaDoulaise-Regular.woff2",          category: "script",      langs: ["en"] },
{ name: "Monte Carlo Regular",                         file: "../assets/fonts/MonteCarlo-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Mr Dafoe Regular",                            file: "../assets/fonts/MrDafoe-Regular.woff2",                     category: "script",      langs: ["en"] },
{ name: "Mr De Haviland Regular",                      file: "../assets/fonts/MrDeHaviland-Regular.woff2",                category: "script",      langs: ["en"] },
{ name: "Mrs Saint Delafield Regular",                 file: "../assets/fonts/MrsSaintDelafield-Regular.woff2",           category: "script",      langs: ["en"] },
{ name: "Parisienne Regular",                          file: "../assets/fonts/Parisienne-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Petit Formal Script Regular",                 file: "../assets/fonts/PetitFormalScript-Regular.woff2",           category: "script",      langs: ["en"] },
{ name: "Pinyon Script Regular",                       file: "../assets/fonts/PinyonScript-Regular.woff2",                category: "script",      langs: ["en"] },
{ name: "Rouge Script Regular",                        file: "../assets/fonts/RougeScript-Regular.woff2",                 category: "script",      langs: ["en"] },
{ name: "Ruthie Regular",                              file: "../assets/fonts/Ruthie-Regular.woff2",                      category: "script",      langs: ["en"] },
{ name: "Sacramento Regular",                          file: "../assets/fonts/Sacramento-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Tangerine Bold",                              file: "../assets/fonts/Tangerine-Bold.woff2",                      category: "script",      langs: ["en"] },
{ name: "Tangerine Regular",                           file: "../assets/fonts/Tangerine-Regular.woff2",                   category: "script",      langs: ["en"] },
{ name: "The Nautigal Bold",                           file: "../assets/fonts/TheNautigal-Bold.woff2",                    category: "script",      langs: ["en"] },
{ name: "The Nautigal Regular",                        file: "../assets/fonts/TheNautigal-Regular.woff2",                 category: "script",      langs: ["en"] },
{ name: "Yellowtail Regular",                          file: "../assets/fonts/Yellowtail-Regular.woff2",                  category: "script",      langs: ["en"] },
{ name: "Yesteryear Regular",                          file: "../assets/fonts/Yesteryear-Regular.woff2",                  category: "script",      langs: ["en"] },
];
// Style words recognized at the end of a font name, in any order and with or
// without a space ("Semi Condensed" = "SemiCondensed"):
//   weight  "Heebo Light"              -> Heebo, 300
//   width   "Fredoka Condensed Bold"   -> Fredoka, condensed, 700
//   italic  "Lora Bold Italic"         -> Lora, 700, italic
// All styles of a family share one row in the picker and one style dropdown.
// A name with none is Regular. Set family/weight/width/italic on an entry to override.
// Style words recognized at the end of a font name, in any order and with or
// without a space ("Semi Condensed" = "SemiCondensed"):
//   weight  "Heebo Light"              -> Heebo, 300
//   width   "Fredoka Condensed Bold"   -> Fredoka, condensed, 700
//   italic  "Lora Bold Italic"         -> Lora, 700, italic
// All styles of a family share one row in the picker and one style menu.
// A name with none is Regular. Set family/weight/width/italic on an entry to override.
const WEIGHTS = { thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300,
  regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600,
  bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
const WIDTHS = { ultracondensed: 50, extracondensed: 62.5, condensed: 75, narrow: 75,
  compressed: 75, semicondensed: 87.5, semiexpanded: 112.5, expanded: 125, wide: 125,
  extraexpanded: 150, ultraexpanded: 200 };
const WEIGHT_NAMES = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular",
  500: "Medium", 600: "Semi Bold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
const WIDTH_NAMES = { 50: "Ultra Condensed", 62.5: "Extra Condensed", 75: "Condensed",
  87.5: "Semi Condensed", 100: "Normal", 112.5: "Semi Expanded", 125: "Expanded",
  150: "Extra Expanded", 200: "Ultra Expanded" };
const weightLabel = (w) => WEIGHT_NAMES[w] || String(w);
const widthLabel = (w) => WIDTH_NAMES[w] || `${w}%`;

function splitStyle(f) {
  const words = f.name.split(" ");
  let weight = 400, width = 100, italic = false;
  const take = (key) => {
    if (key === "italic" || key === "oblique") { italic = true; return true; }
    if (WEIGHTS[key]) { weight = WEIGHTS[key]; return true; }
    if (WIDTHS[key]) { width = WIDTHS[key]; return true; }
    return false;
  };
  // Peel style words off the end, always leaving at least one word of family name.
  while (words.length > 1) {
    if (words.length > 2 && take(words.slice(-2).join("").toLowerCase())) words.splice(-2);
    else if (take(words.at(-1).toLowerCase())) words.pop();
    else break;
  }
  return {
    family: f.family ?? words.join(" "),
    weight: f.weight ?? weight,
    width: f.width ?? width,
    italic: f.italic ?? italic,
  };
}
 
// LOCAL_FONTS grouped by family: normal width first, then narrow to wide; upright before italic; light to bold.
const FAMILIES = (() => {
  const m = new Map();
  LOCAL_FONTS.forEach((f) => {
    const { family, weight, width, italic } = splitStyle(f);
    let fam = m.get(family);
    if (!fam) m.set(family, (fam = { family, category: f.category, langs: [], faces: [] }));
    fam.faces.push({ name: f.name, weight, width, italic });
    (f.langs || []).forEach((l) => fam.langs.includes(l) || fam.langs.push(l));
  });
  const widthOrder = (w) => (w === 100 ? -1 : w);
  m.forEach((fam) => {
    fam.faces.sort((a, b) => widthOrder(a.width) - widthOrder(b.width) || a.italic - b.italic || a.weight - b.weight);
    fam.multiWidth = new Set(fam.faces.map((x) => x.width)).size > 1;
    fam.styled = fam.multiWidth || fam.faces.some((x) => x.italic);
  });
  return [...m.values()];
})();
const familyOf = (name) => FAMILIES.find((fam) => fam.faces.some((x) => x.name === name));
// "Bold", "Bold Italic", or with the width too: "Condensed Bold".
const faceLabel = (x, withWidth) => [
  withWidth && x.width !== 100 ? widthLabel(x.width) : "",
  weightLabel(x.weight),
  x.italic ? "Italic" : "",
].filter(Boolean).join(" ");
// Normal width, upright, closest to Regular: what a family row shows and picks first.
const defaultFace = (fam) => {
  const plain = fam.faces.filter((x) => x.width === 100 && !x.italic);
  return (plain.length ? plain : fam.faces)
    .reduce((b, x) => (Math.abs(x.weight - 400) < Math.abs(b.weight - 400) ? x : b));
};
 
/**
 * The LOCAL_FONTS entry for a family + weight + style, or null if you don't host it.
 * Used by templates to load your own files instead of Google's:
 *   findLocalFont("Heebo", 300)           -> { name: "Heebo Light", file: … }
 *   findLocalFont("Lora", 700, "italic")  -> the "Lora Bold Italic" entry, if listed
 * Only an exact weight counts, so a template never gets a different weight than it asked for.
 */
export function findLocalFont(family, weight = 400, style = "normal") {
  const want = splitStyle({ name: String(family || "").trim().replace(/\s+/g, " ") });
  const fam = FAMILIES.find((f) => f.family.toLowerCase() === want.family.toLowerCase());
  if (!fam) return null;
  const w = { normal: 400, bold: 700 }[String(weight).toLowerCase()] ?? (Number(weight) || 400);
  const italic = /italic|oblique/i.test(style);
  const face = fam.faces.find((x) => x.weight === w && x.width === want.width && x.italic === italic);
  return face ? LOCAL_FONTS.find((f) => f.name === face.name) : null;
}
 
/** "Heebo Light" -> "Heebo"; Google and unknown names come back unchanged. */
export const fontDisplayName = (name) => familyOf(name)?.family || name;
 
const SUGGESTED = ["Heebo", "Assistant", "Rubik", "Alef", "Secular One", "Suez One",
  "Miriam Libre", "Noto Serif Hebrew", "Cormorant Garamond", "Great Vibes", "Lora"];
 
// Labels for the picker's filters. Add a line here for any new language code.
const LANG_LABELS = { he: "עברית", en: "English", ar: "العربية", ru: "Русский" };
// Optional nicer names for category chips. Any category used in LOCAL_FONTS
// gets a chip automatically; without a label here it shows as "Category".
const CATEGORY_LABELS = { sans: "Sans-serif", serif: "Serif", display: "Display",
  handwriting: "Handwriting", mono: "Monospace" };
const categoryLabel = (id) => CATEGORY_LABELS[id] || id.charAt(0).toUpperCase() + id.slice(1);
const DEFAULT_SAMPLE = "שלום עולם · Hello 123";
 
// Friendly names for the rows: "English font 1", "Hebrew font 2", "Font 3".
const SCRIPT_NAMES = { en: "English font ", he: "Hebrew font ", other: "Font " };
 
// The language to filter the picker to for some text: "he" for Hebrew only, "en" for English
// only, "" (all languages) for mixed text or none.
export function textLanguage(text) {
  const t = String(text || "");
  const he = (t.match(HEB) || []).length, en = (t.match(LAT) || []).length;
  return he && !en ? "he" : en && !he ? "en" : "";
}

// Picker settings shared by every picker (card fonts and line fonts), kept while the page is open.
const prefs = { text: "", size: 28, lang: "", cats: new Set() };
 
export const isLocalFont = (n) => LOCAL_FONTS.some((f) => f.name === n);
const isLocal = isLocalFont;
const first = (f) => (f || "").split(",")[0].replace(/["']/g, "").trim();
const textEls = (svg) => svg.querySelectorAll("text, tspan");
 
// name -> FontFace. Registered up front, but each file downloads only the
// first time it's used (shown in the picker, hovered, or chosen).
const localFaces = {};
let localLoaded = false;
export function loadLocalFonts() {
  if (localLoaded) return;
  localLoaded = true;
  LOCAL_FONTS.forEach((f) => {
    const face = new FontFace(f.name, `url(${f.file})`);
    document.fonts.add(face);
    localFaces[f.name] = face;
  });
}

/** Loads a local or Google font; throws if it can't be found. */
export async function ensureFontLoaded(fam) {
  if (isLocal(fam)) {
    loadLocalFonts();
    try { await localFaces[fam].load(); } // reuses the download if it already started
    catch { throw new Error("local file missing: " + fam); }
  } else {
    await ensureGoogleFont(fam);
  }
  const faces = await document.fonts.load(`16px "${fam}"`);
  if (!faces.length) throw new Error("font not found: " + fam);
}
const ensureLoaded = ensureFontLoaded;
 
/** Adds the <datalist id="gf-list"> of suggested Google fonts once. */
export function ensureSuggestionList() {
  if (document.getElementById("gf-list")) return;
  const dl = document.createElement("datalist");
  dl.id = "gf-list";
  dl.innerHTML = SUGGESTED.map((n) => `<option value="${n}">`).join("");
  document.body.appendChild(dl);
}
 
function fontOf(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    const f = n.style?.fontFamily || n.getAttribute("font-family");
    if (f && !/var\(/.test(f)) return first(f);
    if (n.tagName === "svg") break;
  }
  return el.isConnected ? first(getComputedStyle(el).fontFamily) : "";
}
 
export function collectFonts(svgs, isLocked = () => false) {
  const set = new Set();
  svgs.forEach((svg) => textEls(svg).forEach((el) => {
    if (isLocked(el)) return;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    if (el.dataset.origFont) set.add(el.dataset.origFont);
  }));
  return [...set];
}
 
const HEB = /[\u0590-\u05FF\uFB1D-\uFB4F]/g;
const LAT = /[A-Za-z]/g;
// Only the element's own text, so a <text> and its <tspan>s aren't counted twice.
const ownText = (el) =>
  [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join("").trim();
 
// ───────────────────────── Per-page font choices ─────────────────────────
// Font choices are saved per page: fontMap["Cormorant@templates/x/english.svg"] = "Heebo".
// A key without "@page" (older drafts and orders) applies to every page that has no
// choice of its own. "" means "keep the original font" on that page.

// The template file of the page an element is on ("" if unknown, e.g. an imported SVG).
export function pageFileOf(el) {
  return el?.closest?.("svg[data-page-file]")?.getAttribute("data-page-file") || "";
}

export function fontKey(orig, file) {
  return file ? `${orig}@${file}` : orig;
}

// The font chosen for `orig` on page `file`, or "" / undefined for the original.
export function chosenFont(map, orig, file) {
  const key = fontKey(orig, file);
  if (file && Object.prototype.hasOwnProperty.call(map, key)) return map[key];
  return map[orig];
}

/**
 * Fonts on the card, with friendly names and the pages they're used on.
 * -> { fonts: [{ orig, label, script, pages: [pageIndex…], sample }],
 *      pages: [[orig…] for each page] }
 * Numbering runs across the whole card in page order, so "English font 1"
 * means the same font on every page.
 */
// The weight the template gives an element (400 if none).
function weightOf(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    const w = n.getAttribute?.("data-orig-weight") || n.style?.fontWeight || n.getAttribute?.("font-weight");
    if (w) return { normal: 400, bold: 700 }[String(w).toLowerCase()] ?? (Number(w) || 400);
    if (n.tagName === "svg") break;
  }
  return 400;
}

// The hosted face that matches a page's original font at its weight ("Cormorant Garamond" at
// 400 -> "Cormorant Garamond Regular"), so its weight can be changed without changing the font.
// "" when that family isn't in LOCAL_FONTS (e.g. a Google font you don't host).
function originalFace(orig, weight) {
  if (familyOf(orig)) return orig;   // the template already names a face ("Heebo Light")
  return findLocalFont(orig, weight)?.name || "";
}

export function collectFontGroups(svgs, isLocked = () => false) {
  const info = new Map();
  const pages = svgs.map(() => []);
  svgs.forEach((svg, page) => textEls(svg).forEach((el) => {
    if (isLocked(el)) return;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    const orig = el.dataset.origFont;
    if (!orig || !el.textContent.trim()) return; // empty lines don't count
    // One entry per font PER PAGE, so each page's fonts can be changed separately.
    const file = pageFileOf(el);
    const id = `${orig}\u0000${page}`;
    let f = info.get(id);
    if (!f) info.set(id, (f = { orig, file, pages: [page], he: 0, en: 0, sample: "", weight: weightOf(el) }));
    if (!pages[page].includes(orig)) pages[page].push(orig);
    const t = ownText(el);
    f.he += (t.match(HEB) || []).length;
    f.en += (t.match(LAT) || []).length;
    if (!f.sample && t) f.sample = t;
  }));

  // Friendly names: "English font 1" is the same font wherever it appears.
  const counts = {};
  const names = new Map();
  const fonts = [...info.values()]; // already in page order
  fonts.forEach((f) => {
    f.script = f.he > f.en ? "he" : f.en > 0 ? "en" : "other";
    if (!names.has(f.orig)) {
      counts[f.script] = (counts[f.script] || 0) + 1;
      names.set(f.orig, `${SCRIPT_NAMES[f.script]}${counts[f.script]}`);    }
    f.label = names.get(f.orig);
  });
  return { fonts, pages };
}

// Standalone: also what the print page calls.
export async function applyFontMap(svgs, map = {}, isLocked = () => false) {
  loadLocalFonts();
  for (const fam of Object.values(map))
    if (fam && !isLocal(fam)) await ensureGoogleFont(fam).catch(() => {});
  svgs.forEach((svg) => textEls(svg).forEach((el) => {
    if (el.dataset.origInline === undefined) el.dataset.origInline = el.style.fontFamily;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    const next = isLocked(el) ? null : chosenFont(map, el.dataset.origFont, pageFileOf(el));
    el.style.fontFamily = next ? `"${next}"` : el.dataset.origInline;
  }));
}
 
const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);
 
// ───────────────────────── Shared picker window ─────────────────────────
 
let closeActive = null; // closes whichever picker window is open (one at a time on the page)
 
/** Closes the open picker window, if any, and undoes its hover preview. */
export function closeFontPicker() { closeActive?.(); }
 
/**
 * openFontPicker({
 *   anchor,         // the button it opens from (gets aria-expanded)
 *   current,        // chosen font name, "" for the original
 *   original,       // font name to draw the "Original" row in ("" = page font)
 *   originalLabel,  // text of that row, default "Original"
 *   sampleText,     // preview text when the person hasn't typed any
 *   title,          // accessible name of the window
 *   onChoose,       // (name) => void; "" means back to the original
 *   onPreview,      // optional (name) => void, while hovering/focusing a row (font already loaded)
 *   onUnpreview,    // optional () => void, when the hover preview should be undone
 *   onGoogle,       // optional () => void; shows "Use a Google font by name…" when given
 *   lang,           // optional: language filter to open on ("he", "en", "" = all);
 *                   //   left out = whatever was chosen last time
 * }) -> close()
 */
export function openFontPicker({
  anchor, current = "", original = "", originalLabel = "Original",
  sampleText = DEFAULT_SAMPLE, title = "Choose a font",
  onChoose, onPreview = () => {}, onUnpreview = () => {}, onGoogle = null, lang: openLang,
}) {
  closeFontPicker();
  if (openLang !== undefined) prefs.lang = openLang;   // e.g. Hebrew text opens on Hebrew fonts
  loadLocalFonts();
 
  // Hover preview: waits for the font to load, ignores rows the pointer already left.
  let seq = 0;
  const preview = async (value) => {
    const mine = ++seq;
    if (value) await ensureLoaded(value).catch(() => {});
    if (mine === seq && closeActive === close) onPreview(value);
  };
  const unpreview = () => { seq++; onUnpreview(); };
 
  const p = el("div", "fp-pop");
  p.setAttribute("role", "dialog");
  p.setAttribute("aria-label", title);
  p.style.setProperty("--fp-size", `${prefs.size}px`);
 
  // Row 1: sample text + preview size
  const top = el("div", "fp-top");
  const txt = el("input", "fp-text", { type: "text", value: prefs.text, placeholder: "Type to preview…" });
  txt.dir = "auto";
  txt.setAttribute("aria-label", "Preview text");
  const sizeWrap = el("label", "fp-size");
  const size = el("input", "", { type: "number", min: 10, max: 96, step: 2, value: prefs.size });
  size.setAttribute("aria-label", "Preview size in pixels");
  sizeWrap.append(size, el("span", "", { textContent: "px" }));
  top.append(txt, sizeWrap);
 
  // Row 2: filters
  const filters = el("div", "fp-filters");
  const langs = [...new Set(LOCAL_FONTS.flatMap((f) => f.langs || []))];
  const lang = el("select", "fp-lang");
  lang.setAttribute("aria-label", "Language");
  lang.append(new Option("All languages", ""),
    ...langs.map((c) => new Option(LANG_LABELS[c] || c.toUpperCase(), c)));
  if (!langs.includes(prefs.lang)) prefs.lang = "";
  lang.value = prefs.lang;
  filters.append(lang);
 
  // Categories come from LOCAL_FONTS, in the order they first appear.
  const cats = [...new Set(LOCAL_FONTS.map((f) => f.category).filter(Boolean))];
  prefs.cats.forEach((id) => { if (!cats.includes(id)) prefs.cats.delete(id); });
  //re-add for chkbox style filters in the font selector
/*  cats.forEach((id) => {
    const chip = el("button", "fp-chip", { type: "button", textContent: categoryLabel(id) });
    chip.setAttribute("aria-pressed", String(prefs.cats.has(id)));
    chip.addEventListener("click", () => {
      prefs.cats.has(id) ? prefs.cats.delete(id) : prefs.cats.add(id);
      chip.setAttribute("aria-pressed", String(prefs.cats.has(id)));
      fillList();
    });
    filters.append(chip);
  });*/
  
    // One type at a time: picking a type turns off the one picked before.
  // Clicking the type that's already on turns it off (all types again).
  if (prefs.cats.size > 1) prefs.cats = new Set([...prefs.cats].slice(0, 1));
  const chips = [];
  const showChips = () =>
    chips.forEach((c) => c.setAttribute("aria-pressed", String(prefs.cats.has(c.dataset.cat))));

  cats.forEach((id) => {
    const chip = el("button", "fp-chip", { type: "button", textContent: categoryLabel(id) });
    chip.dataset.cat = id;
    chip.addEventListener("click", () => {
      const turnOn = !prefs.cats.has(id);
      prefs.cats.clear();
      if (turnOn) prefs.cats.add(id);
      showChips();
      fillList();
    });
    chips.push(chip);
    filters.append(chip);
  });
  showChips();
  
 
  // Font list: one row per family
  const list = el("div", "fp-list");
  list.setAttribute("role", "listbox");
  list.addEventListener("mouseleave", unpreview);
 
  const sample = () => prefs.text.trim() || sampleText;
  const matches = (f) =>
    (!prefs.lang || (f.langs || []).includes(prefs.lang)) &&
    (!prefs.cats.size || prefs.cats.has(f.category));
 
  function fillList() {
    list.innerHTML = "";
    const curFam = familyOf(current);
    const items = [
      { value: "", label: originalLabel, font: original, pinned: true },
      ...(current && !isLocal(current) ? [{ value: current, label: `${current} (Google)`, font: current, pinned: true }] : []),
      ...FAMILIES.filter(matches).map((fam) => {
        // Keep the chosen weight when this is the current family.
        const face = (fam === curFam && fam.faces.find((x) => x.name === current)) || defaultFace(fam);
        return { value: face.name, label: fam.family, font: face.name, count: fam.faces.length, styled: fam.styled };
      }),
    ];
    items.forEach((it) => {
      const r = el("button", "fp-row", { type: "button" });
      r.setAttribute("role", "option");
      const selected = it.value === current;
      r.setAttribute("aria-selected", String(selected));
      r.classList.toggle("is-current", selected);
      r.classList.toggle("is-pinned", !!it.pinned);
      const s = el("span", "fp-sample", { textContent: sample() });
      s.dir = "auto";
      if (it.font) s.style.fontFamily = `"${it.font}"`;
      const name = el("span", "fp-name", { textContent: it.label });
      if (it.count > 1) name.append(el("span", "fp-weights", {
        textContent: ` · ${it.count} ${it.styled ? "styles" : "weights"}`,
      }));
      r.append(name, s);
      r.addEventListener("mouseenter", () => preview(it.value));
      r.addEventListener("focus", () => preview(it.value));
      r.addEventListener("click", () => { close(false); onChoose(it.value); });
      list.appendChild(r);
    });
    if (!items.some((i) => !i.pinned)) {
      list.appendChild(el("p", "fp-empty", {
        textContent: LOCAL_FONTS.length ? "No fonts match these filters." : "No fonts added yet.",
      }));
    }
  }
  fillList();
 
  // Arrow keys move between fonts
  list.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const rows = [...list.querySelectorAll(".fp-row")];
    const i = rows.indexOf(document.activeElement);
    rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  });
 
  txt.addEventListener("input", () => {
    prefs.text = txt.value;
    list.querySelectorAll(".fp-sample").forEach((s) => { s.textContent = sample(); });
  });
  size.addEventListener("input", () => {
    const v = Math.max(10, Math.min(96, Number(size.value) || 28));
    prefs.size = v;
    p.style.setProperty("--fp-size", `${v}px`);
  });
  lang.addEventListener("change", () => { prefs.lang = lang.value; fillList(); });
 
  p.append(top, filters, list);
 
  // Footer: Google font by name
  if (onGoogle) {
    const foot = el("div", "fp-foot");
    const g = el("button", "fp-google", { type: "button", textContent: "Use a Google font by name…" });
    g.addEventListener("click", () => { close(); onGoogle(); });
    foot.append(g);
    p.append(foot);
  }
 
  function place() {
    const r = anchor.getBoundingClientRect();
    const w = Math.min(400, innerWidth - 16);
    const below = innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const downward = below >= 360 || below >= above;
    p.style.width = `${w}px`;
    p.style.left = `${Math.min(Math.max(8, r.left), innerWidth - w - 8)}px`;
    p.style.maxHeight = `${Math.min(520, downward ? below : above)}px`;
    p.style.top = downward ? `${r.bottom + 4}px` : "";
    p.style.bottom = downward ? "" : `${innerHeight - r.top + 4}px`;
  }
 
  const outside = (e) => {
    if (!p.contains(e.target) && !anchor.contains(e.target)) close();
  };
  const onKey = (e) => { if (e.key === "Escape") { close(); anchor.focus(); } };
 
  function close(restore = true) {
    if (closeActive !== close) return;
    closeActive = null;
    p.remove();
    anchor.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", onKey);
    removeEventListener("resize", place);
    removeEventListener("scroll", place, true);
    if (restore) unpreview(); else seq++;
  }
 
  closeActive = close;
  document.body.appendChild(p);
  place();
  anchor.setAttribute("aria-expanded", "true");
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", onKey);
  addEventListener("resize", place);
  addEventListener("scroll", place, true);
  (p.querySelector(".fp-row.is-current") || p.querySelector(".fp-row"))?.focus({ preventScroll: true });
  p.querySelector(".fp-row.is-current")?.scrollIntoView({ block: "nearest" });
  return close;
}
 
/**
 * Style menu (weight, width, italic) for a chosen font; hidden unless that
 * font has more than one style. Widths are grouped: Normal, Condensed, …
 * Hovering a style previews it, like the font picker.
 * createWeightSelect({
 *   label,        // accessible name
 *   onPick,       // (name) => void
 *   onPreview,    // optional (name) => void, while hovering/focusing a style (font already loaded)
 *   onUnpreview,  // optional () => void, when the preview should be undone
 * }) -> { el, set(name) }
 */
export function createWeightSelect({ label = "Weight", onPick, onPreview = () => {}, onUnpreview = () => {} }) {
  const wrap = el("div", "font-weight");
  const btn = el("button", "font-weight-btn", { type: "button" });
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-label", label);
  wrap.append(btn);
 
  let current = "", fam = null, menu = null, seq = 0, previewing = false;
 
  const preview = async (name) => {
    const mine = ++seq;
    await ensureLoaded(name).catch(() => {});
    if (mine !== seq || !menu) return;
    previewing = true;
    onPreview(name);
  };
  const unpreview = () => {
    seq++;
    if (previewing) { previewing = false; onUnpreview(); }
  };
 
  function place() {
    if (!menu) return;
    const r = btn.getBoundingClientRect();
    const below = innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const down = below >= 240 || below >= above;
    menu.style.minWidth = `${r.width}px`;
    menu.style.maxHeight = `${Math.min(360, down ? below : above)}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = down ? `${r.bottom + 4}px` : "";
    menu.style.bottom = down ? "" : `${innerHeight - r.top + 4}px`;
  }
 
  const outside = (e) => { if (!menu?.contains(e.target) && !btn.contains(e.target)) close(); };
  const onKey = (e) => { if (e.key === "Escape") { close(); btn.focus(); } };
 
  function close(restore = true) {
    if (!menu) return;
    menu.remove();
    menu = null;
    if (closeActive === close) closeActive = null;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", onKey);
    removeEventListener("resize", place);
    removeEventListener("scroll", place, true);
    if (restore) unpreview(); else { seq++; previewing = false; }
  }
 
  function open() {
    closeFontPicker(); // one picker or menu at a time
    menu = el("div", "fw-menu");
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", label);
    let group = null;
    fam.faces.forEach((x) => {
      if (fam.multiWidth && x.width !== group) {
        group = x.width;
        menu.append(el("div", "fw-group", { textContent: widthLabel(x.width) }));
      }
      const o = el("button", "fw-opt", { type: "button", textContent: faceLabel(x, false) });
      o.setAttribute("role", "option");
      o.setAttribute("aria-selected", String(x.name === current));
      o.classList.toggle("is-current", x.name === current);
      o.style.fontFamily = `"${x.name}"`;
      o.addEventListener("mouseenter", () => preview(x.name));
      o.addEventListener("focus", () => preview(x.name));
      o.addEventListener("click", () => {
        close(false);
        if (x.name !== current) onPick(x.name);
        else onUnpreview();
      });
      menu.append(o);
    });
    menu.addEventListener("mouseleave", unpreview);
    menu.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const opts = [...menu.querySelectorAll(".fw-opt")];
      const i = opts.indexOf(document.activeElement);
      opts[Math.max(0, Math.min(opts.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
    });
 
    closeActive = close;
    document.body.append(menu);
    place();
    btn.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", onKey);
    addEventListener("resize", place);
    addEventListener("scroll", place, true);
    const cur = menu.querySelector(".fw-opt.is-current");
    cur?.scrollIntoView({ block: "nearest" });
  }
 
  btn.addEventListener("click", () => (menu ? close() : open()));
 
  function set(name) {
    close(false);
    current = name || "";
    fam = familyOf(current);
    const on = !!fam && fam.faces.length > 1;
    wrap.hidden = !on;
    wrap.style.display = on ? "" : "none";
    if (!on) return;
    const face = fam.faces.find((x) => x.name === current);
    btn.textContent = `${faceLabel(face, fam.multiWidth)} ▾`;
    btn.style.fontFamily = `"${current}"`;
  }
  set("");
  return { el: wrap, set };
}
 
// ───────────────────────── Card fonts panel ─────────────────────────
 
/**
 * createFontPanel({
 *   host,        // element to mount into (the caller decides where)
 *   getSvgs,     // () => array of live <svg>s, one per page
 *   state,       // object holding .fontMap (e.g. editor); read fresh each time
 *   isLocked,    // optional (el) => true if that line has its own font
 *   onChange,    // optional (fontMap) => void
 *   label,       // optional toggle / heading text, default "Fonts"
 *   layout,      // optional "link" (small "Fonts ▾" toggle, default) or
 *                //   "dropdown" (looks like the invitation option dropdowns;
 *                //   host becomes the .option-price-group)
 *   pageLabel,   // optional (pageIndex) => heading text, default "Page 1", "Page 2"…
 * }) -> { sync(force?), apply(), setOpen(bool), destroy() }
 */
export function createFontPanel({
  host, getSvgs, state, isLocked = () => false, onChange = () => {},
  label = "Fonts", layout = "link", pageLabel = (i) => `Page ${i + 1}`,
  // Optional: a size control per font and page. { get(fieldIds, pageFile) -> percent,
  // set(fieldIds, percent, pageFile) }
  // (see font-size-scale.js). Without it the rows have no size control.
  sizeControl = null,
  // Optional: letter/word spacing per font and page (see fontSpacingControl in font-size-scale.js).
  spacingControl = null,
  // Optional: space above / below lines per font and page (see fontRoomControl in font-size-scale.js).
  roomControl = null,
  // Optional: lighter / bolder per font and page (see fontWeightControl in font-size-scale.js).
  weightControl = null,
  // Optional: (pageFile) => void. Called when a font's card is used, so the host can
  // show that page in the preview.
  onPageUse = () => {},
}) {
  loadLocalFonts();
  ensureSuggestionList();
  const map = () => (state.fontMap ||= {});
  const dropdown = layout === "dropdown";
  let key = "";
 
  const body = document.createElement("div");
  body.className = "field-advanced font-panel-body";
 
  let toggle, summary = null;
  if (dropdown) {
    // Same markup as the Card format / Paper / Design option dropdowns.
    host.classList.add("option-price-group", "font-option-group");
 
    const heading = document.createElement("label");
    heading.textContent = label;
 
    const dd = document.createElement("div");
    dd.className = "custom-price-dropdown";
 
    toggle = Object.assign(document.createElement("button"),
      { type: "button", className: "custom-price-trigger" });
    summary = document.createElement("span");
    const side = document.createElement("span");
    side.className = "dropdown-price price-neutral";
    toggle.append(summary, side);
 
    dd.append(toggle);
    heading.append(dd);
    // The pane sits outside the <label>, so clicks inside it don't toggle it.
    host.append(heading, body);
  } else {
    toggle = Object.assign(document.createElement("button"),
      { type: "button", className: "field-advanced-link" });
    host.append(toggle, body);
  }
 
  const setOpen = (open) => {
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!dropdown) toggle.textContent = `${label} ${open ? "▴" : "▾"}`;
    if (!open && body.querySelector('.font-dd-btn[aria-expanded="true"]')) closeFontPicker();
  };
  toggle.addEventListener("click", () => setOpen(body.hidden));
  setOpen(false);
 
  const badge = () => {
    const chosen = Object.values(map()).filter(Boolean);
    toggle.classList.toggle("has-overrides", chosen.length > 0);
    if (summary) summary.textContent = chosen.length ? [...new Set(chosen)].join(", ") : "As designed";
  };
  
  const apply = () => applyFontMap(getSvgs(), map(), isLocked);
 
  // The real pages only: drops <svg>s nested inside another one in the list
  // (their text is already counted with the outer page) and hidden copies
  // such as thumbnails or templates (unless nothing is visible yet).
  const pageSvgs = () => {
    const all = [...new Set(getSvgs().filter(Boolean))]; // same element listed twice
    const top = all.filter((s) => !all.some((o) => o !== s && o.contains(s)));
    const shown = top.filter((s) => s.getClientRects().length > 0);
    // Drop pages with no words, and copies of a page already counted (the large
    // preview and its thumbnail are the same page).
    const seen = new Set();
    const list = (shown.length ? shown : top).filter((s) => {
      const words = [...s.querySelectorAll("text")].map((t) => t.textContent.trim()).join("\n");
      const id = s.getAttribute("data-page-file") || words;
      if (!words.trim() || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    // In page order (the large preview is listed first but may be any page).
    const order = (s) => Number(s.closest("[data-page-index]")?.dataset.pageIndex ?? 1e6);
    return list.map((s, i) => [s, i]).sort((a, b) => order(a[0]) - order(b[0]) || a[1] - b[1]).map(([s]) => s);
  };

  // The page's own name from the catalog ("English", "Hebrew"…), else "Page n".
  const nameOfPage = (svgs, i) =>
    svgs[i]?.closest("[data-page-label]")?.dataset.pageLabel || pageLabel(i);

  // Refreshers for the size rows (their % can change from a line's Advanced panel).
  let sizeRows = [];

  function render() {
    if (body.querySelector('.font-dd-btn[aria-expanded="true"]')) closeFontPicker();
    body.innerHTML = "";
    sizeRows = [];
    const svgs = pageSvgs();
    const { fonts, pages } = collectFontGroups(svgs, isLocked);
    if (dropdown) host.hidden = !fonts.length; // nothing to change: hide the whole option
    const multi = pages.length > 1;

    pages.forEach((_, i) => {
      const own = fonts.filter((f) => f.pages[0] === i);
      if (!own.length) return;

      let target = body;
      if (multi) {
        target = el("section", "font-page");
        target.append(el("h4", "font-page-title", { textContent: nameOfPage(svgs, i) }));
        body.appendChild(target);
      }
      own.forEach((f) => target.appendChild(makeRow(f)));
    });
  }

  function makeRow(info) {
    const orig = info.orig;
    const file = info.file;          // this page's template file
    const key = fontKey(orig, file); // where this page's choice is saved
    const row = el("div", "font-row");
    
        // Using this font's card shows its page in the preview.
    const showPage = () => onPageUse(file);
    row.addEventListener("pointerdown", showPage, true);
    row.addEventListener("focusin", showPage);
 
    // Left side: friendly name + a line of the card's own text in the current font
    const meta = el("div", "font-row-meta");
    meta.append(el("span", "font-row-label", { textContent: info.label }));
    const cardText = (info.sample || DEFAULT_SAMPLE).replace(/\s+/g, " ").slice(0, 40);
    const sample = el("span", "font-sample", { textContent: cardText });
    sample.dir = "auto";
    const show = (f) => { sample.style.fontFamily = `"${f}"`; };
    meta.append(sample);
 
    const btn = el("button", "font-dd-btn", { type: "button" });
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", `Change ${info.label}`);
    const originalName = `${fontDisplayName(orig)} (original)`;
    const setBtn = (font, text) => {
      btn.textContent = text + " ▾";
      btn.style.fontFamily = font ? `"${font}"` : "";
    };
 
    // The original font as a hosted face, so its weight menu shows before any font is chosen.
    const origFace = originalFace(orig, info.weight || 400);
    const weights = createWeightSelect({
      label: `Weight for ${info.label}`,
      // Back to the template's own weight = back to the original font.
      onPick: (name) => choose(name === origFace ? "" : name),
      onPreview: (name) => applyFontMap(getSvgs(), withFont(name), isLocked),
      onUnpreview: () => apply(),
    });
 
    const showChoice = () => {
      const cur = chosenFont(map(), orig, file);
      show(cur || orig);
      // "Cormorant (original)" until another font is chosen; the original stays in the tooltip.
      setBtn(cur || orig, cur ? fontDisplayName(cur) : originalName);
      btn.title = cur ? `${fontDisplayName(cur)} · original: ${fontDisplayName(orig)}` : originalName;
      weights.set(cur || origFace);
    };
    showChoice();
 
    // The font map with this font swapped, for hover previews.
    const withFont = (v) => {
      const m = { ...map() };
      setChoice(m, v);
      return m;
    };

    // Saves this page's choice. "Original" is saved as "" only when an older whole-card
    // choice would otherwise still apply to this page.
    function setChoice(m, v) {
      if (v && v !== orig) m[key] = v;
      else if (file && m[orig]) m[key] = "";
      else delete m[key];
    }
 
    btn.addEventListener("click", () => {
      if (btn.getAttribute("aria-expanded") === "true") return closeFontPicker();
      openFontPicker({
        anchor: btn,
        current: chosenFont(map(), orig, file) || "",
        original: orig,
        originalLabel: originalName,
        sampleText: cardText,
        title: `Choose a font for ${info.label}`,
        // Hebrew-only text opens on Hebrew fonts, English-only on English; mixed shows all.
        lang: info.he && !info.en ? "he" : info.en && !info.he ? "en" : "",
        onPreview: (v) => applyFontMap(getSvgs(), withFont(v), isLocked),
        onUnpreview: apply,
        onChoose: (v) => { showGoogle(false); choose(v); },
        onGoogle: () => { showGoogle(true); gInput.focus(); },
      });
    });
 
    // ----- Google font name box (only after choosing "Use a Google font by name…") -----
    const gInput = el("input", "", { type: "text", placeholder: "Google font name" });
    gInput.setAttribute("list", "gf-list");
    const showGoogle = (on) => { gInput.hidden = !on; gInput.style.display = on ? "" : "none"; };
    showGoogle(false);
 
    const status = el("span", "font-status");
 
    async function choose(fam) {
      status.textContent = "";
      if (fam && fam !== orig) {
        try { await ensureLoaded(fam); }
        catch { status.textContent = "Couldn't load this font. Check the name."; apply(); return; }
        setChoice(map(), fam);
      } else setChoice(map(), "");
      showChoice();
      await apply();
      badge();
      onChange(map());
    }
 
    gInput.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (gInput.value.trim()) choose(gInput.value.trim());
    });
 
    const dd = el("div", "font-dd");
    dd.append(btn, weights.el);

    // Line 1: which font (and its style). Line 2: its size and spacing.
    const tools = el("div", "font-row-tools");
    if (sizeControl) tools.append(makeSizeRow(orig, file, info.label));
    if (weightControl) tools.append(makeWeightAdjustRow(orig, file, info.label));
    let spacing = null;
    if (spacingControl || roomControl) {
      spacing = makeSpacingPanel(orig, file);
      tools.append(spacing.button);
    }

    row.append(meta, dd, gInput, status);
    if (tools.children.length) row.append(tools);
    if (spacing) row.append(spacing.panel);
    return row;
  }

  // The editable lines written in this font on this page (lines given their own font are left out).
  function fieldIdsFor(orig, file) {
    const ids = new Set();
    pageSvgs().forEach((svg) => textEls(svg).forEach((t) => {
      if (isLocked(t) || t.dataset.origFont !== orig || pageFileOf(t) !== file) return;
      const own = t.closest("[data-field]");
      if (own) ids.add(own.getAttribute("data-field"));
      t.querySelectorAll("[data-field]").forEach((n) => ids.add(n.getAttribute("data-field")));
    }));
    return [...ids];
  }
  
  // One "Spacing" button per font and page, next to Size. It opens a panel with two sections,
  // each with its own Reset:
  //   Letters & words: letter and word spacing  (spacingControl)
  //   Between lines:   space above / below      (roomControl)
  let spacingCount = 0;
  function makeSpacingPanel(orig, file) {
    const ids = () => fieldIdsFor(orig, file);
    const sign = (n) => (n > 0 ? `+${n}` : String(n));

    const button = el("button", "font-spacing-btn", { type: "button" });
    button.setAttribute("aria-label", "Spacing: letters, words and lines");
    const summaryText = el("span", "font-spacing-summary");
    const arrow = el("span", "font-spacing-arrow");
    button.append(el("span", "font-spacing-name", { textContent: "Spacing" }), summaryText, arrow);

    const panel = el("div", "font-spacing-panel");
    const sections = [];

    function section(title, control, describe, resetTitle) {
      const box = el("div", "font-spacing-section");
      const head = el("div", "font-spacing-head");
      head.append(el("span", "font-spacing-title", { textContent: title }));
      const reset = el("button", "font-size-reset", { type: "button", textContent: "Reset", title: resetTitle });
      head.append(reset);

      const sliders = control.create({ getIds: ids, file, idPrefix: `font-spacing-${++spacingCount}` });
      box.append(head, sliders.el);
      panel.append(box);

      const words = () => describe(control.values(ids(), file));
      const mark = () => box.classList.toggle("has-overrides", words().length > 0);   // shows its Reset
      reset.addEventListener("click", () => {
        control.reset(ids(), file);
        sliders.show();
        mark();
        summary();
      });
      sections.push({ words, mark, show: () => { sliders.show(); mark(); } });
    }

    if (spacingControl) section("Letters & words", spacingControl, (v) => {
      const out = [];
      const l = Math.round((v.letterSpacing || 0) * 100), w = Math.round((v.wordSpacing || 0) * 100);
      if (l) out.push(`letters ${sign(l)}`);
      if (w) out.push(`words ${sign(w)}`);
      return out;
    }, "Back to normal letter and word spacing");

    if (roomControl) section("Between lines", roomControl, (v) => {
      const out = [];
      if (v.spaceBefore) out.push(`above ${sign(v.spaceBefore)}`);
      if (v.spaceAfter) out.push(`below ${sign(v.spaceAfter)}`);
      return out;
    }, "Back to the design's space between lines");

    // The closed button shows what's set, e.g. "letters +10, below +5", or "Normal".
    function summary() {
      const all = sections.flatMap((s) => s.words());
      summaryText.textContent = all.length ? all.join(", ") : "Normal";
      button.classList.toggle("has-overrides", all.length > 0);
    }

    panel.addEventListener("input", () => { summary(); sections.forEach((s) => s.mark()); });   // while dragging

    const refreshAll = () => { sections.forEach((s) => s.show()); summary(); };
    const setOpen = (open) => {
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      arrow.textContent = open ? "\u25B4" : "\u25BE";
      if (open) refreshAll();
    };
    button.addEventListener("click", () => setOpen(panel.hidden));
    setOpen(false);
    sizeRows.push(refreshAll);   // refreshed after every redraw, like Size
    refreshAll();
    return { button, panel };
  }

  // "Size  − 100% +": makes every line in this font bigger or smaller together (5% a click,
  // holding the button keeps going). 100% = as designed.
  function makeSizeRow(orig, file, fontLabel) {
    const wrap = el("div", "font-size-row");
    sizeRows.push(() => show());
    wrap.append(el("span", "font-size-label", { textContent: "Size" }));

    const value = el("span", "size-stepper-input font-size-value");
    value.setAttribute("aria-live", "polite");
    const show = () => {
      const ids = fieldIdsFor(orig, file);
      const pct = ids.length ? sizeControl.get(ids, file) : 100;
      value.textContent = `${pct}%`;
      wrap.classList.toggle("has-overrides", pct !== 100);
      return ids;
    };

    const step = (dir) => {
      const ids = fieldIdsFor(orig, file);
      if (!ids.length) return;
      const now = sizeControl.get(ids, file);
      const next = Math.min(200, Math.max(50, Math.round(now / 5) * 5 + dir * 5));
      if (next === now) return;
      sizeControl.set(ids, next, file);
      show();
    };

    const button = (dir, text, title) => {
      const b = el("button", "size-stepper-btn", { type: "button", textContent: text, title });
      b.setAttribute("aria-label", `${title}: ${fontLabel}`);
      let wait = null, repeat = null;
      const stop = () => { clearTimeout(wait); clearInterval(repeat); wait = repeat = null; };
      b.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        step(dir);
        wait = setTimeout(() => { repeat = setInterval(() => step(dir), 120); }, 450);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => b.addEventListener(ev, stop));
      b.addEventListener("click", (e) => { if (e.detail === 0) step(dir); }); // keyboard
      return b;
    };

    const reset = el("button", "font-size-reset", { type: "button", textContent: "Reset", title: "Back to the design's sizes (100%)" });
    reset.addEventListener("click", () => {
      const ids = fieldIdsFor(orig, file);
      if (ids.length) sizeControl.set(ids, 100, file);
      show();
    });

    const stepper = el("div", "size-stepper");
    stepper.append(button(-1, "\u2212", "Smaller"), value, button(1, "+", "Bigger"));
    wrap.append(stepper, reset);
    show();
    return wrap;
  }
 
  // "Weight  − Normal +": lighter or bolder than the font itself (an outline on the letters),
  // for when the font has no lighter or bolder weight to pick. -3…3, Normal = as designed.
  function makeWeightAdjustRow(orig, file, fontLabel) {
    const wrap = el("div", "font-size-row font-weight-adjust");
    wrap.append(el("span", "font-size-label", { textContent: "Weight" }));
    const value = el("span", "size-stepper-input font-size-value");
    value.setAttribute("aria-live", "polite");
    const words = (n) => (n < 0 ? `Lighter ${-n}` : n > 0 ? `Bolder ${n}` : "Normal");
    const show = () => {
      const ids = fieldIdsFor(orig, file);
      const n = ids.length ? weightControl.get(ids, file) : 0;
      value.textContent = words(n);
      wrap.classList.toggle("has-overrides", n !== 0);
    };
    sizeRows.push(show);
    const step = (dir) => {
      const ids = fieldIdsFor(orig, file);
      if (!ids.length) return;
      const now = weightControl.get(ids, file);
      const next = Math.max(-3, Math.min(3, now + dir));
      if (next === now) return;
      weightControl.set(ids, next, file);
      show();
    };
    const button = (dir, text, title) => {
      const b = el("button", "size-stepper-btn", { type: "button", textContent: text, title });
      b.setAttribute("aria-label", `${title}: ${fontLabel}`);
      b.addEventListener("click", () => step(dir));
      return b;
    };
    const reset = el("button", "font-size-reset", { type: "button", textContent: "Reset", title: "Back to the font's own weight" });
    reset.addEventListener("click", () => {
      const ids = fieldIdsFor(orig, file);
      if (ids.length) weightControl.set(ids, 0, file);
      show();
    });
    const stepper = el("div", "size-stepper");
    stepper.append(button(-1, "\u2212", "Lighter"), value, button(1, "+", "Bolder"));
    wrap.append(stepper, reset);
    show();
    return wrap;
  }

  // Call after every redraw. Rebuilds the list only if the fonts or their pages changed.
  function sync(force = false) {
    const { fonts } = collectFontGroups(pageSvgs(), isLocked);
    const k = fonts.map((f) => `${f.orig}@${f.file}@${f.pages.join(".")}`).join("|");
    if (force || k !== key) { key = k; render(); }
    else sizeRows.forEach((refresh) => refresh());
    badge();
    return apply();
  }
 
  sync(true);
  return {
    sync, apply, setOpen,
    destroy: () => {
      if (body.querySelector('.font-dd-btn[aria-expanded="true"]')) closeFontPicker();
      if (dropdown) { host.replaceChildren(); host.remove(); }
      else { toggle.remove(); body.remove(); }
    },
  };
}

