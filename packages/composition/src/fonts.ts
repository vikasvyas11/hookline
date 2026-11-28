import { cancelRender, continueRender, delayRender } from "remotion";

// Fonts come from Google Fonts CSS (no @remotion/google-fonts dependency, keeps the hosted tree small).
export const FONT_STACK: Record<string, string> = {
  Anton: `"Anton", Impact, sans-serif`,
  Inter: `"Inter", system-ui, sans-serif`,
  "Space Grotesk": `"Space Grotesk", "Inter", system-ui, sans-serif`,
  "Playfair Display": `"Playfair Display", Georgia, "Times New Roman", serif`,
  Poppins: `"Poppins", "Inter", system-ui, sans-serif`,
  "DM Sans": `"DM Sans", "Inter", system-ui, sans-serif`,
};

const FAMILIES = "family=Anton&family=Inter:wght@500;700;800;900&family=Space+Grotesk:wght@500;700&family=Playfair+Display:ital,wght@0,700;0,800;0,900;1,700&family=Poppins:wght@600;800&family=DM+Sans:wght@500;800";

if (typeof document !== "undefined" && !document.getElementById("hookline-fonts")) {
  const link = document.createElement("link");
  link.id = "hookline-fonts";
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${FAMILIES}&display=swap`;
  document.head.appendChild(link);
  const handle = delayRender("hookline fonts", { timeoutInMilliseconds: 30000 });
  const done = () => {
    Promise.all([
      document.fonts.load('400 40px "Anton"'),
      document.fonts.load('800 40px "Inter"'),
      document.fonts.load('500 40px "Inter"'),
      document.fonts.load('700 40px "Space Grotesk"'),
      document.fonts.load('800 40px "Playfair Display"'),
      document.fonts.load('italic 700 40px "Playfair Display"'),
      document.fonts.load('800 40px "Poppins"'),
      document.fonts.load('800 40px "DM Sans"'),
    ]).catch(() => {}).finally(() => continueRender(handle));
  };
  link.addEventListener("load", done);
  link.addEventListener("error", () => continueRender(handle)); // offline: fall back to system fonts
  void cancelRender;
}
