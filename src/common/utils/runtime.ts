/** Vercel mengisi VERCEL=1: tidak ada proses yang menyala terus dan tidak ada port TCP. */
export const isServerless = (): boolean => Boolean(process.env.VERCEL);
