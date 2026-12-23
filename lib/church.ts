// Facts about the church that more than one component shows. Kept in one
// place so the info card and the map fallback can never disagree.

export const CHURCH_NAME = "G2M Church";

export const CHURCH_ADDRESS =
  "Kencana Utama III M8 No.32 C, RT.3/RW.7, South Kembangan, Kembangan, West Jakarta City, Jakarta 11610";

export const DIRECTIONS_URL =
  "https://www.google.com/maps/place/G2M+(Gospel+Generation+Ministry)/@-6.1901145,106.7519582,17z/data=!3m1!4b1!4m6!3m5!1s0x2e69f71c7d36d1c3:0x1af44b2b6903948a!8m2!3d-6.1901145!4d106.7519582!16s%2Fg%2F11b7v6vq31";

// Taken from the "Get directions" link above. MapLibre wants [longitude, latitude].
export const CHURCH_LNG_LAT: [number, number] = [106.7519582, -6.1901145];
