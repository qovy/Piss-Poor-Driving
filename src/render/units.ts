/** Pixels per metre in Phaser world space. The camera zoom handles screen size. */
export const PPM = 50;
export const px = (metres: number) => metres * PPM;

/** Pictures are twice world scale so they stay sharp on phones. */
export const ART_SCALE = 2;
