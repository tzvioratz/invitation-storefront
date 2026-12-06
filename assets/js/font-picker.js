// font-picker.js  (only dependency: ensureGoogleFont)
import { ensureGoogleFont } from "./template-renderer.js";

/**
 * Local fonts. Extra fields drive the picker's filters:
 *   category: any string, e.g. "sans", "serif", "display" — each one used here
 *         becomes a filter chip (label it in CATEGORY_LABELS if you like)
 *   langs:    language codes the font covers, e.g. ["he", "en"]
 * A font with no category/langs still appears, but only while no filter is on.
 */
export const LOCAL_FONTS = [
  // { name: "My Font", file: "../assets/fonts/my-font.woff2", category: "sans", langs: ["he", "en"] },
  { name: "Alef Bold",                                     file: "../assets/fonts/Alef-Bold.woff2",                             category: "sans",        langs: ["he", "en"] },
  { name: "Alef",                                          file: "../assets/fonts/Alef-Regular.woff2",                          category: "sans",        langs: ["he", "en"] },
 
  { name: "Assistant Extra Light",                         file: "../assets/fonts/Assistant-ExtraLight.woff2",                  category: "sans",        langs: ["he", "en"] },
  { name: "Assistant Light",                               file: "../assets/fonts/Assistant-Light.woff2",                       category: "sans",        langs: ["he", "en"] },
  { name: "Assistant",                                     file: "../assets/fonts/Assistant-Regular.woff2",                     category: "sans",        langs: ["he", "en"] },
  { name: "Assistant Medium",                              file: "../assets/fonts/Assistant-Medium.woff2",                      category: "sans",        langs: ["he", "en"] },
  { name: "Assistant Semi Bold",                           file: "../assets/fonts/Assistant-SemiBold.woff2",                    category: "sans",        langs: ["he", "en"] },
  { name: "Assistant Bold",                                file: "../assets/fonts/Assistant-Bold.woff2",                        category: "sans",        langs: ["he", "en"] },
  { name: "Assistant Extra Bold",                          file: "../assets/fonts/Assistant-ExtraBold.woff2",                   category: "sans",        langs: ["he", "en"] },
 
  { name: "Fredoka Light",                                 file: "../assets/fonts/Fredoka-Light.woff2",                         category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka",                                       file: "../assets/fonts/Fredoka-Regular.woff2",                       category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Medium",                                file: "../assets/fonts/Fredoka-Medium.woff2",                        category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Bold",                             file: "../assets/fonts/Fredoka-SemiBold.woff2",                      category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Bold",                                  file: "../assets/fonts/Fredoka-Bold.woff2",                          category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Condensed Light",                       file: "../assets/fonts/Fredoka_Condensed-Light.woff2",               category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Condensed",                             file: "../assets/fonts/Fredoka_Condensed-Regular.woff2",             category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Condensed Medium",                      file: "../assets/fonts/Fredoka_Condensed-Medium.woff2",              category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Condensed Semi Bold",                   file: "../assets/fonts/Fredoka_Condensed-SemiBold.woff2",            category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Condensed Bold",                        file: "../assets/fonts/Fredoka_Condensed-Bold.woff2",                category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Condensed Light",                  file: "../assets/fonts/Fredoka_SemiCondensed-Light.woff2",           category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Condensed",                        file: "../assets/fonts/Fredoka_SemiCondensed-Regular.woff2",         category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Condensed Medium",                 file: "../assets/fonts/Fredoka_SemiCondensed-Medium.woff2",          category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Condensed Semi Bold",              file: "../assets/fonts/Fredoka_SemiCondensed-SemiBold.woff2",        category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Condensed Bold",                   file: "../assets/fonts/Fredoka_SemiCondensed-Bold.woff2",            category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Expanded Light",                   file: "../assets/fonts/Fredoka_SemiExpanded-Light.woff2",            category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Expanded",                         file: "../assets/fonts/Fredoka_SemiExpanded-Regular.woff2",          category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Expanded Medium",                  file: "../assets/fonts/Fredoka_SemiExpanded-Medium.woff2",           category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Expanded Semi Bold",               file: "../assets/fonts/Fredoka_SemiExpanded-SemiBold.woff2",         category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Semi Expanded Bold",                    file: "../assets/fonts/Fredoka_SemiExpanded-Bold.woff2",             category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Expanded Light",                        file: "../assets/fonts/Fredoka_Expanded-Light.woff2",                category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Expanded",                              file: "../assets/fonts/Fredoka_Expanded-Regular.woff2",              category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Expanded Medium",                       file: "../assets/fonts/Fredoka_Expanded-Medium.woff2",               category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Expanded Semi Bold",                    file: "../assets/fonts/Fredoka_Expanded-SemiBold.woff2",             category: "sans",        langs: ["he", "en"] },
  { name: "Fredoka Expanded Bold",                         file: "../assets/fonts/Fredoka_Expanded-Bold.woff2",                 category: "sans",        langs: ["he", "en"] },
 
  { name: "Heebo Thin",                                    file: "../assets/fonts/Heebo-Thin.woff2",                            category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Extra Light",                             file: "../assets/fonts/Heebo-ExtraLight.woff2",                      category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Light",                                   file: "../assets/fonts/Heebo-Light.woff2",                           category: "sans",        langs: ["he", "en"] },
  { name: "Heebo",                                         file: "../assets/fonts/Heebo-Regular.woff2",                         category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Medium",                                  file: "../assets/fonts/Heebo-Medium.woff2",                          category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Semi Bold",                               file: "../assets/fonts/Heebo-SemiBold.woff2",                        category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Bold",                                    file: "../assets/fonts/Heebo-Bold.woff2",                            category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Extra Bold",                              file: "../assets/fonts/Heebo-ExtraBold.woff2",                       category: "sans",        langs: ["he", "en"] },
  { name: "Heebo Black",                                   file: "../assets/fonts/Heebo-Black.woff2",                           category: "sans",        langs: ["he", "en"] },
 
  { name: "IBM Plex Sans Hebrew Thin",                     file: "../assets/fonts/IBMPlexSansHebrew-Thin.woff2",                category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew Extra Light",              file: "../assets/fonts/IBMPlexSansHebrew-ExtraLight.woff2",          category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew Light",                    file: "../assets/fonts/IBMPlexSansHebrew-Light.woff2",               category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew",                          file: "../assets/fonts/IBMPlexSansHebrew-Regular.woff2",             category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew Medium",                   file: "../assets/fonts/IBMPlexSansHebrew-Medium.woff2",              category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew Semi Bold",                file: "../assets/fonts/IBMPlexSansHebrew-SemiBold.woff2",            category: "sans",        langs: ["he", "en"] },
  { name: "IBM Plex Sans Hebrew Bold",                     file: "../assets/fonts/IBMPlexSansHebrew-Bold.woff2",                category: "sans",        langs: ["he", "en"] },
 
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
 
  { name: "Rubik Light",                                   file: "../assets/fonts/Rubik-Light.woff2",                           category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik",                                         file: "../assets/fonts/Rubik-Regular.woff2",                         category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Medium",                                  file: "../assets/fonts/Rubik-Medium.woff2",                          category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Semi Bold",                               file: "../assets/fonts/Rubik-SemiBold.woff2",                        category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Bold",                                    file: "../assets/fonts/Rubik-Bold.woff2",                            category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Extra Bold",                              file: "../assets/fonts/Rubik-ExtraBold.woff2",                       category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Black",                                   file: "../assets/fonts/Rubik-Black.woff2",                           category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Light Italic",                            file: "../assets/fonts/Rubik-LightItalic.woff2",                     category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Medium Italic",                           file: "../assets/fonts/Rubik-MediumItalic.woff2",                    category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Semi Bold Italic",                        file: "../assets/fonts/Rubik-SemiBoldItalic.woff2",                  category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Bold Italic",                             file: "../assets/fonts/Rubik-BoldItalic.woff2",                      category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Extra Bold Italic",                       file: "../assets/fonts/Rubik-ExtraBoldItalic.woff2",                 category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Black Italic",                            file: "../assets/fonts/Rubik-BlackItalic.woff2",                     category: "sans",        langs: ["he", "en", "ru"] },
  { name: "Rubik Italic",                                  file: "../assets/fonts/Rubik-Italic.woff2",                          category: "sans",        langs: ["he", "en", "ru"] },
 
  { name: "Varela Round",                                  file: "../assets/fonts/VarelaRound-Regular.woff2",                   category: "sans",        langs: ["he", "en"] },
 
  // ── Serif ───────────────────────────────────────────────────────
  { name: "Bona Nova Bold",                                file: "../assets/fonts/BonaNova-Bold.woff2",                         category: "serif",       langs: ["he", "en", "ru", "el"] },
  { name: "Bona Nova Italic",                              file: "../assets/fonts/BonaNova-Italic.woff2",                       category: "serif",       langs: ["he", "en", "ru", "el"] },
  { name: "Bona Nova",                                     file: "../assets/fonts/BonaNova-Regular.woff2",                      category: "serif",       langs: ["he", "en", "ru", "el"] },
 
  { name: "David Libre Bold",                              file: "../assets/fonts/DavidLibre-Bold.woff2",                       category: "serif",       langs: ["he", "en"] },
  { name: "David Libre Medium",                            file: "../assets/fonts/DavidLibre-Medium.woff2",                     category: "serif",       langs: ["he", "en"] },
  { name: "David Libre",                                   file: "../assets/fonts/DavidLibre-Regular.woff2",                    category: "serif",       langs: ["he", "en"] },
 
  { name: "Frank Ruhl Libre Light",                        file: "../assets/fonts/FrankRuhlLibre-Light.woff2",                  category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre",                              file: "../assets/fonts/FrankRuhlLibre-Regular.woff2",                category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre Medium",                       file: "../assets/fonts/FrankRuhlLibre-Medium.woff2",                 category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre Semi Bold",                    file: "../assets/fonts/FrankRuhlLibre-SemiBold.woff2",               category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre Bold",                         file: "../assets/fonts/FrankRuhlLibre-Bold.woff2",                   category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre Extra Bold",                   file: "../assets/fonts/FrankRuhlLibre-ExtraBold.woff2",              category: "serif",       langs: ["he", "en"] },
  { name: "Frank Ruhl Libre Black",                        file: "../assets/fonts/FrankRuhlLibre-Black.woff2",                  category: "serif",       langs: ["he", "en"] },
 
  { name: "Miriam Libre",                                  file: "../assets/fonts/MiriamLibre-Regular.woff2",                   category: "serif",       langs: ["he", "en"] },
  { name: "Miriam Libre Medium",                           file: "../assets/fonts/MiriamLibre-Medium.woff2",                    category: "serif",       langs: ["he", "en"] },
  { name: "Miriam Libre Semi Bold",                        file: "../assets/fonts/MiriamLibre-SemiBold.woff2",                  category: "serif",       langs: ["he", "en"] },
  { name: "Miriam Libre Bold",                             file: "../assets/fonts/MiriamLibre-Bold.woff2",                      category: "serif",       langs: ["he", "en"] },
 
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
  { name: "Bellefair",                                     file: "../assets/fonts/Bellefair-Regular.woff2",                     category: "display",     langs: ["he", "en"] },
 
  { name: "Karantina Light",                               file: "../assets/fonts/Karantina-Light.woff2",                       category: "display",     langs: ["he", "en"] },
  { name: "Karantina",                                     file: "../assets/fonts/Karantina-Regular.woff2",                     category: "display",     langs: ["he", "en"] },
  { name: "Karantina Bold",                                file: "../assets/fonts/Karantina-Bold.woff2",                        category: "display",     langs: ["he", "en"] },
 
  { name: "Rubik Bubbles",                                 file: "../assets/fonts/RubikBubbles-Regular.woff2",                  category: "display",     langs: ["he", "en", "ru"] },
 
  { name: "Rubik Dirt",                                    file: "../assets/fonts/RubikDirt-Regular.woff2",                     category: "display",     langs: ["he", "en", "ru"] },
 
  { name: "Rubik Glitch",                                  file: "../assets/fonts/RubikGlitch-Regular.woff2",                   category: "display",     langs: ["he", "en", "ru"] },
 
  { name: "Rubik Wet Paint",                               file: "../assets/fonts/RubikWetPaint-Regular.woff2",                 category: "display",     langs: ["he", "en", "ru"] },
 
  { name: "Secular One",                                   file: "../assets/fonts/SecularOne-Regular.woff2",                    category: "display",     langs: ["he", "en"] },
 
  { name: "Suez One",                                      file: "../assets/fonts/SuezOne-Regular.woff2",                       category: "display",     langs: ["he", "en"] },
 
  // ── Handwriting ─────────────────────────────────────────────────
  { name: "Amatic SC Bold",                                file: "../assets/fonts/AmaticSC-Bold.woff2",                         category: "handwriting", langs: ["he", "en", "ru"] },
  { name: "Amatic SC",                                     file: "../assets/fonts/AmaticSC-Regular.woff2",                      category: "handwriting", langs: ["he", "en", "ru"] },
 
  { name: "Playpen Sans Hebrew Thin",                      file: "../assets/fonts/PlaypenSansHebrew-Thin.woff2",                category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Extra Light",               file: "../assets/fonts/PlaypenSansHebrew-ExtraLight.woff2",          category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Light",                     file: "../assets/fonts/PlaypenSansHebrew-Light.woff2",               category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew",                           file: "../assets/fonts/PlaypenSansHebrew-Regular.woff2",             category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Medium",                    file: "../assets/fonts/PlaypenSansHebrew-Medium.woff2",              category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Semi Bold",                 file: "../assets/fonts/PlaypenSansHebrew-SemiBold.woff2",            category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Bold",                      file: "../assets/fonts/PlaypenSansHebrew-Bold.woff2",                category: "handwriting", langs: ["he", "en"] },
  { name: "Playpen Sans Hebrew Extra Bold",                file: "../assets/fonts/PlaypenSansHebrew-ExtraBold.woff2",           category: "handwriting", langs: ["he", "en"] },
 
  { name: "Solitreo",                                      file: "../assets/fonts/Solitreo-Regular.woff2",                      category: "handwriting", langs: ["he"] },
 
  // ── Mono ────────────────────────────────────────────────────────
  { name: "Cousine Bold",                                  file: "../assets/fonts/Cousine-Bold.woff2",                          category: "mono",        langs: ["he", "en", "ru", "el"] },
  { name: "Cousine Bold Italic",                           file: "../assets/fonts/Cousine-BoldItalic.woff2",                    category: "mono",        langs: ["he", "en", "ru", "el"] },
  { name: "Cousine Italic",                                file: "../assets/fonts/Cousine-Italic.woff2",                        category: "mono",        langs: ["he", "en", "ru", "el"] },
  { name: "Cousine",                                       file: "../assets/fonts/Cousine-Regular.woff2",                       category: "mono",        langs: ["he", "en", "ru", "el"] },
];

// Weight words recognized at the end of a font name ("Heebo Light" -> Heebo, 300).
// A name with none is Regular. Set family/weight on an entry to override.
const WEIGHTS = { thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300,
  regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600,
  bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
const WEIGHT_NAMES = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular",
  500: "Medium", 600: "Semi Bold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
const weightLabel = (w) => WEIGHT_NAMES[w] || String(w);

function splitWeight(f) {
  if (f.family) return { family: f.family, weight: f.weight ?? 400 };
  const words = f.name.split(" ");
  const last = words.at(-1).toLowerCase();
  const last2 = words.slice(-2).join("").toLowerCase(); // "Extra Bold"
  let weight = 400;
  if (words.length > 2 && WEIGHTS[last2]) { weight = WEIGHTS[last2]; words.splice(-2); }
  else if (words.length > 1 && WEIGHTS[last]) { weight = WEIGHTS[last]; words.pop(); }
  return { family: words.join(" "), weight: f.weight ?? weight };
}

// LOCAL_FONTS grouped by family, weights lightest first.
const FAMILIES = (() => {
  const m = new Map();
  LOCAL_FONTS.forEach((f) => {
    const { family, weight } = splitWeight(f);
    let fam = m.get(family);
    if (!fam) m.set(family, (fam = { family, category: f.category, langs: [], faces: [] }));
    fam.faces.push({ name: f.name, weight });
    (f.langs || []).forEach((l) => fam.langs.includes(l) || fam.langs.push(l));
  });
  m.forEach((fam) => fam.faces.sort((a, b) => a.weight - b.weight));
  return [...m.values()];
})();
const familyOf = (name) => FAMILIES.find((fam) => fam.faces.some((x) => x.name === name));
const displayName = (name) => familyOf(name)?.family || name;
// The weight closest to Regular: what a family row shows and picks first.
const defaultFace = (fam) =>
  fam.faces.reduce((b, x) => (Math.abs(x.weight - 400) < Math.abs(b.weight - 400) ? x : b));

const SUGGESTED = ["Heebo", "Assistant", "Rubik", "Alef", "Secular One", "Suez One",
  "Miriam Libre", "Noto Serif Hebrew", "Cormorant Garamond", "Great Vibes", "Lora"];

// Labels for the picker's filters. Add a line here for any new language code.
const LANG_LABELS = { he: "עברית", en: "English" };
// Optional nicer names for category chips. Any category used in LOCAL_FONTS
// gets a chip automatically; without a label here it shows as "Category".
const CATEGORY_LABELS = { sans: "Sans-serif", serif: "Serif", display: "Display",
  handwriting: "Handwriting", mono: "Monospace" };
const categoryLabel = (id) => CATEGORY_LABELS[id] || id.charAt(0).toUpperCase() + id.slice(1);
const DEFAULT_SAMPLE = "שלום עולם · Hello 123";

// Friendly names for the rows: "English font 1", "Hebrew font 2", "Font 3".
const SCRIPT_NAMES = { en: "English font ", he: "Hebrew font ", other: "Font " };

// Picker settings shared by every font row, kept while the page is open.
const prefs = { text: "", size: 28, lang: "", cats: new Set() };

const isLocal = (n) => LOCAL_FONTS.some((f) => f.name === n);
const first = (f) => (f || "").split(",")[0].replace(/["']/g, "").trim();
const textEls = (svg) => svg.querySelectorAll("text, tspan");

// name -> Promise<boolean> (true once the local file has loaded)
const localReady = {};
let localLoaded = false;
export function loadLocalFonts() {
  if (localLoaded) return;
  localLoaded = true;
  LOCAL_FONTS.forEach((f) => {
    localReady[f.name] = new FontFace(f.name, `url(${f.file})`).load()
      .then((ff) => { document.fonts.add(ff); return true; })
      .catch(() => false);
  });
}

async function ensureLoaded(fam) {
  if (isLocal(fam)) {
    loadLocalFonts();
    if (!(await localReady[fam])) throw new Error("local file missing: " + fam);
  } else {
    await ensureGoogleFont(fam);
  }
  const faces = await document.fonts.load(`16px "${fam}"`);
  if (!faces.length) throw new Error("font not found: " + fam);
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

/**
 * Fonts on the card, with friendly names and the pages they're used on.
 * -> { fonts: [{ orig, label, script, pages: [pageIndex…], sample }],
 *      pages: [[orig…] for each page] }
 * Numbering runs across the whole card in page order, so "English font 1"
 * means the same font on every page.
 */
export function collectFontGroups(svgs, isLocked = () => false) {
  const info = new Map();
  const pages = svgs.map(() => []);
  svgs.forEach((svg, page) => textEls(svg).forEach((el) => {
    if (isLocked(el)) return;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    const orig = el.dataset.origFont;
    if (!orig || !el.textContent.trim()) return; // empty lines don't count
    let f = info.get(orig);
    if (!f) info.set(orig, (f = { orig, pages: [], he: 0, en: 0, sample: "" }));
    if (!f.pages.includes(page)) f.pages.push(page);
    if (!pages[page].includes(orig)) pages[page].push(orig);
    const t = ownText(el);
    f.he += (t.match(HEB) || []).length;
    f.en += (t.match(LAT) || []).length;
    if (!f.sample && t) f.sample = t;
  }));

  const counts = {};
  const fonts = [...info.values()]; // already in page order
  fonts.forEach((f) => {
    f.script = f.he > f.en ? "he" : f.en > 0 ? "en" : "other";
    counts[f.script] = (counts[f.script] || 0) + 1;
    f.label = `${SCRIPT_NAMES[f.script]}  ${counts[f.script]} `;
  });
  return { fonts, pages };
}

// Standalone: also what the print page calls.
export async function applyFontMap(svgs, map = {}, isLocked = () => false) {
  loadLocalFonts();
  for (const fam of Object.values(map))
    if (!isLocal(fam)) await ensureGoogleFont(fam).catch(() => {});
  svgs.forEach((svg) => textEls(svg).forEach((el) => {
    if (el.dataset.origInline === undefined) el.dataset.origInline = el.style.fontFamily;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    const next = isLocked(el) ? null : map[el.dataset.origFont];
    el.style.fontFamily = next ? `"${next}"` : el.dataset.origInline;
  }));
}

const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);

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
}) {
  loadLocalFonts();
  const map = () => (state.fontMap ||= {});
  const dropdown = layout === "dropdown";
  let key = "";
  let closeOpenPicker = null; // closes whichever picker window is open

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
    if (!open) closeOpenPicker?.();
  };
  toggle.addEventListener("click", () => setOpen(body.hidden));
  setOpen(false);

  const badge = () => {
    const chosen = Object.values(map());
    toggle.classList.toggle("has-overrides", chosen.length > 0);
    if (summary) summary.textContent = chosen.length ? [...new Set(chosen)].join(", ") : "Original fonts";
  };
  const apply = () => applyFontMap(getSvgs(), map(), isLocked);

  // The real pages only: drops <svg>s nested inside another one in the list
  // (their text is already counted with the outer page) and hidden copies
  // such as thumbnails or templates (unless nothing is visible yet).
  const pageSvgs = () => {
    const all = [...new Set(getSvgs().filter(Boolean))]; // same element listed twice
    const top = all.filter((s) => !all.some((o) => o !== s && o.contains(s)));
    const shown = top.filter((s) => s.getClientRects().length > 0);
    // Drop pages with no words, and copies of a page already counted.
    const seen = new Set();
    return (shown.length ? shown : top).filter((s) => {
      const words = [...s.querySelectorAll("text")].map((t) => t.textContent.trim()).join("\n");
      if (!words.trim() || seen.has(words)) return false;
      seen.add(words);
      return true;
    });
  };

  function render() {
    closeOpenPicker?.();
    body.innerHTML = "";
    const { fonts, pages } = collectFontGroups(pageSvgs(), isLocked);
    if (dropdown) host.hidden = !fonts.length; // nothing to change: hide the whole option
    const multi = pages.length > 1;

    pages.forEach((origs, i) => {
      const own = fonts.filter((f) => f.pages[0] === i);
      if (!own.length) return; // nothing new to change here; its fonts are listed under an earlier page
      const shared = fonts.filter((f) => f.pages[0] !== i && f.pages.includes(i));

      let target = body;
      if (multi) {
        target = el("section", "font-page");
        target.append(el("h4", "font-page-title", { textContent: pageLabel(i) }));
        body.appendChild(target);
      }
      own.forEach((f) => target.appendChild(makeRow(f, multi)));
      if (multi && shared.length) {
        target.appendChild(el("p", "font-page-note", {
          textContent: `${own.length ? "Also uses" : "Uses"} ${shared.map((f) => f.label).join(", ")} from earlier pages.`,
        }));
      }
    });
  }

  function makeRow(info, multi) {
    const orig = info.orig;
    const row = el("div", "font-row");

    // Left side: friendly name + a line of the card's own text in the current font
    const meta = el("div", "font-row-meta");
    meta.append(el("span", "font-row-label", { textContent: info.label }));
    const cardText = (info.sample || DEFAULT_SAMPLE).replace(/\s+/g, " ").slice(0, 40);
    const sample = el("span", "font-sample", { textContent: cardText });
    sample.dir = "auto";
    const show = (f) => { sample.style.fontFamily = `"${f}"`; };
    show(map()[orig] || orig);
    meta.append(sample);
    if (multi && info.pages.length > 1) {
      meta.append(el("span", "font-row-also", {
        textContent: `Also on ${info.pages.slice(1).map(pageLabel).join(", ")}`,
      }));
    }

    const btn = el("button", "font-dd-btn", { type: "button" });
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", `Change ${info.label}`);
    const setBtn = (font, text) => {
      btn.textContent = text + " ▾";
      btn.style.fontFamily = font ? `"${font}"` : "";
    };
    const cur0 = map()[orig];
    setBtn(cur0 || orig, cur0 ? displayName(cur0) : "Original");
      
    // hover preview: shows the font on the card without saving it
    let seq = 0;
    const preview = async (fam) => {
      const mine = ++seq;
      await ensureLoaded(fam).catch(() => {});
      if (mine !== seq) return;
      applyFontMap(getSvgs(), { ...map(), [orig]: fam }, isLocked);
    };
    const unpreview = () => { seq++; apply(); };

    // ----- picker window -----
    let pop = null;

    function place() {
      if (!pop) return;
      const r = btn.getBoundingClientRect();
      const w = Math.min(400, innerWidth - 16);
      const below = innerHeight - r.bottom - 12;
      const above = r.top - 12;
      const downward = below >= 360 || below >= above;
      pop.style.width = `${w}px`;
      pop.style.left = `${Math.min(Math.max(8, r.left), innerWidth - w - 8)}px`;
      pop.style.maxHeight = `${Math.min(520, downward ? below : above)}px`;
      pop.style.top = downward ? `${r.bottom + 4}px` : "";
      pop.style.bottom = downward ? "" : `${innerHeight - r.top + 4}px`;
    }

    const outside = (e) => {
      if (!pop?.contains(e.target) && !btn.contains(e.target)) closeMenu();
    };
    const onKey = (e) => { if (e.key === "Escape") { closeMenu(); btn.focus(); } };

    function closeMenu(restore = true) {
      if (!pop) return;
      pop.remove();
      pop = null;
      if (closeOpenPicker === closeMenu) closeOpenPicker = null;
      btn.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", onKey);
      removeEventListener("resize", place);
      removeEventListener("scroll", place, true);
      if (restore) unpreview(); else seq++;
    }

    function openMenu() {
      closeOpenPicker?.(); // only one picker window at a time
      closeOpenPicker = closeMenu;
      pop = buildPicker();
      document.body.appendChild(pop);
      place();
      btn.setAttribute("aria-expanded", "true");
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", onKey);
      addEventListener("resize", place);
      addEventListener("scroll", place, true);
      (pop.querySelector(".fp-row.is-current") || pop.querySelector(".fp-row"))?.focus({ preventScroll: true });
      pop.querySelector(".fp-row.is-current")?.scrollIntoView({ block: "nearest" });
    }
    btn.addEventListener("click", () => (pop ? closeMenu() : openMenu()));

    function buildPicker() {
      const p = el("div", "fp-pop");
      p.setAttribute("role", "dialog");
      p.setAttribute("aria-label", `Choose a font for ${info.label}`);
      p.style.setProperty("--fp-size", `${prefs.size}px`);

      // Row 1: sample text + preview size
      const top = el("div", "fp-top");
      const txt = el("input", "fp-text", {
        type: "text", value: prefs.text, placeholder: "Type to preview…",
      });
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
      cats.forEach((id) => {
        const chip = el("button", "fp-chip", { type: "button", textContent: categoryLabel(id) });
        chip.setAttribute("aria-pressed", String(prefs.cats.has(id)));
        chip.addEventListener("click", () => {
          prefs.cats.has(id) ? prefs.cats.delete(id) : prefs.cats.add(id);
          chip.setAttribute("aria-pressed", String(prefs.cats.has(id)));
          fillList();
        });
        filters.append(chip);
      });

      // Font list
      const list = el("div", "fp-list");
      list.setAttribute("role", "listbox");
      list.addEventListener("mouseleave", unpreview);

      const sampleText = () => prefs.text.trim() || cardText;
      const matches = (f) =>
        (!prefs.lang || (f.langs || []).includes(prefs.lang)) &&
        (!prefs.cats.size || prefs.cats.has(f.category));

      function fillList() {
        list.innerHTML = "";
        const cur = map()[orig] || "";
        const curFam = familyOf(cur);
        const items = [
          { value: "", label: "Original", font: orig, pinned: true },
          ...(cur && !isLocal(cur) ? [{ value: cur, label: `${cur} (Google)`, font: cur, pinned: true }] : []),
          ...FAMILIES.filter(matches).map((fam) => {
            // Keep the chosen weight when this is the current family.
            const face = fam === curFam ? fam.faces.find((x) => x.name === cur) : defaultFace(fam);
            return { value: face.name, label: fam.family, font: face.name, count: fam.faces.length };
          }),
        ];
        items.forEach((it) => {
          const r = el("button", "fp-row", { type: "button" });
          r.setAttribute("role", "option");
          const selected = it.value === cur;
          r.setAttribute("aria-selected", String(selected));
          r.classList.toggle("is-current", selected);
          r.classList.toggle("is-pinned", !!it.pinned);
          const s = el("span", "fp-sample", { textContent: sampleText() });
          s.dir = "auto";
          s.style.fontFamily = `"${it.font}"`;
          const name = el("span", "fp-name", { textContent: it.label });
          if (it.count > 1) name.append(el("span", "fp-weights", { textContent: ` · ${it.count} weights` }));
          r.append(name, s);
          r.addEventListener("mouseenter", () => preview(it.font));
          r.addEventListener("focus", () => preview(it.font));
          r.addEventListener("click", () => {
            closeMenu(false);
            showGoogle(false);
            setBtn(it.font, it.label);
            choose(it.value);
          });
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
        list.querySelectorAll(".fp-sample").forEach((s) => { s.textContent = sampleText(); });
      });
      size.addEventListener("input", () => {
        const v = Math.max(10, Math.min(96, Number(size.value) || 28));
        prefs.size = v;
        p.style.setProperty("--fp-size", `${v}px`);
      });
      lang.addEventListener("change", () => { prefs.lang = lang.value; fillList(); });

      // Footer: Google font by name
      const foot = el("div", "fp-foot");
      const g = el("button", "fp-google", { type: "button", textContent: "Use a Google font by name…" });
      g.addEventListener("click", () => { closeMenu(); showGoogle(true); gInput.focus(); });
      foot.append(g);

      p.append(top, filters, list, foot);
      return p;
    }

    // ----- Google font name box (only after choosing "Google Fonts…") -----
    const gInput = el("input", "", { type: "text", placeholder: "Google font name" });
    gInput.setAttribute("list", "gf-list");
    const showGoogle = (on) => { gInput.hidden = !on; gInput.style.display = on ? "" : "none"; };
    showGoogle(false);

    const status = el("span", "font-status");

        // Weight dropdown: shown once a font with more than one weight is chosen.
    const weightSel = el("select", "font-weight");
    weightSel.setAttribute("aria-label", `Weight for ${info.label}`);
    const syncWeights = () => {
      const fam = familyOf(map()[orig]);
      const on = !!fam && fam.faces.length > 1;
      weightSel.hidden = !on;
      weightSel.style.display = on ? "" : "none";
      if (!on) return;
      weightSel.replaceChildren(...fam.faces.map((x) => {
        const o = new Option(weightLabel(x.weight), x.name);
        o.style.fontFamily = `"${x.name}"`;
        return o;
      }));
      weightSel.value = map()[orig];
    };
    weightSel.addEventListener("change", () => choose(weightSel.value));
    syncWeights();
      
    async function choose(fam) {
      status.textContent = "";
      if (fam && fam !== orig) {
        try { await ensureLoaded(fam); }
        catch { status.textContent = "Couldn't load this font. Check the name."; apply(); return; }
        map()[orig] = fam;
      } else delete map()[orig];
      const shown = map()[orig] || orig;
      show(shown);
      setBtn(shown, map()[orig] ? displayName(shown) : "Original");
      syncWeights();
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
    dd.append(btn, weightSel);
    row.append(meta, dd, gInput, status);
    return row;
  }

  if (!document.getElementById("gf-list")) {
    const dl = document.createElement("datalist");
    dl.id = "gf-list";
    dl.innerHTML = SUGGESTED.map((n) => `<option value="${n}">`).join("");
    document.body.appendChild(dl);
  }

  // Call after every redraw. Rebuilds the list only if the fonts or their pages changed.
  function sync(force = false) {
    const { fonts } = collectFontGroups(pageSvgs(), isLocked);
    const k = fonts.map((f) => `${f.orig}@${f.pages.join(".")}`).join("|");
    if (force || k !== key) { key = k; render(); }
    badge();
    return apply();
  }

  sync(true);
  return {
    sync, apply, setOpen,
    destroy: () => {
      closeOpenPicker?.();
      if (dropdown) { host.replaceChildren(); host.remove(); }
      else { toggle.remove(); body.remove(); }
    },
  };
}