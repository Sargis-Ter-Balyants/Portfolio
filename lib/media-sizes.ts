export const mediaWidths = [384, 640, 960, 1280] as const;
const wideCardSize = "(min-width: 1920px) clamp(310px, 14.5vw - 50px, 430px)";
export const cardSizes = `${wideCardSize}, (max-width: 480px) 92vw, (max-width: 899px) 46vw, (max-width: 1260px) 29vw, 378px`;
export const featuredSizes = `${wideCardSize}, (max-width: 480px) 92vw, (max-width: 1260px) 46vw, 570px`;
export const detailSizes =
  "(min-width: 1920px) 1280px, (max-width: 1260px) 92vw, 1140px";
