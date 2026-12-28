/** OKLCH to sRGB for drawing the picker. The engine does the same for the colors a design keeps; this one also says when a color is outside sRGB. */
export function oklchToSrgb(l: number, c: number, h: number): { rgb: [number, number, number]; inGamut: boolean } {
  const radians = (h * Math.PI) / 180;
  const a = c * Math.cos(radians);
  const b = c * Math.sin(radians);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
  const epsilon = 0.0005;
  const inGamut = linear.every((v) => v >= -epsilon && v <= 1 + epsilon);
  const encode = (v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    return Math.round(255 * (clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055));
  };
  return { rgb: [encode(linear[0] ?? 0), encode(linear[1] ?? 0), encode(linear[2] ?? 0)], inGamut };
}
